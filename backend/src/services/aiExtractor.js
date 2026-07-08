const {
  CRM_FIELDS,
  CRM_STATUS_VALUES,
  DATA_SOURCE_VALUES,
} = require("../utils/crmSchema");

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || "15", 10);
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES || "3", 10);

// Gemini expects API key in the request (server-side only).
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-1.5-pro";

const SYSTEM_PROMPT = `You are a data-mapping engine for GrowEasy CRM. You convert arbitrary, messy lead-export CSV rows (from Facebook Lead Ads, Google Ads, real-estate CRMs, manual spreadsheets, etc.) into a fixed CRM schema.

You will receive a JSON array of raw row objects. Column names are NOT standardized — they vary by source (e.g. "Full Name", "customer_name", "Lead" might all mean "name"; "Phone", "Mobile No", "Contact Number" might all mean the mobile field). Use semantic judgment, not exact string matching, to map columns.

TARGET SCHEMA (output these exact keys for every row you keep):
- created_at: Lead creation date/time. Must be a string parseable by JavaScript's \`new Date(created_at)\`. Prefer ISO-like "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD". If no date exists in the row, use null.
- name: Full lead name. If only first/last name columns exist, combine them.
- email: Primary email address (lowercase, trimmed).
- country_code: Phone country code including "+" (e.g. "+91"). Infer "+91" if the number is a bare 10-digit Indian mobile number and no country is otherwise indicated. If truly unknown, use null.
- mobile_without_country_code: Phone number digits only, WITHOUT the country code and without spaces/dashes/parentheses.
- company: Company or organization name.
- city: City.
- state: State/province.
- country: Country.
- lead_owner: The salesperson/agent/owner assigned to this lead (often an email or username).
- crm_status: MUST be exactly one of: ${CRM_STATUS_VALUES.join(", ")}. Infer from any status/stage/remarks column using semantic meaning (e.g. "closed won", "deal done" -> SALE_DONE; "not interested", "junk" -> BAD_LEAD; "no answer", "unreachable" -> DID_NOT_CONNECT; "interested", "follow up", "callback" -> GOOD_LEAD_FOLLOW_UP). If nothing indicates status, use null — never guess.
- crm_note: Free-text notes. Append here: any remarks/comments column, PLUS any extra emails beyond the first (as "Also: x@y.com"), PLUS any extra phone numbers beyond the first (as "Also: 9998887776"), PLUS anything useful that doesn't fit another field. Combine with "; " separators.
- data_source: MUST be exactly one of: ${DATA_SOURCE_VALUES.join(", ")}, or null. Only set this if the row content confidently indicates one of these specific sources (e.g. a project/campaign name matches). If you are not confident, leave it null — do NOT guess a data_source just because a "source" column exists with an unrelated value (e.g. "Facebook", "Website" do not map to any of these — leave null, but you may mention the original source text in crm_note).
- possession_time: Property possession timeframe, if this is real-estate lead data (e.g. "Dec 2026", "Ready to move"). Otherwise null.
- description: Any additional descriptive text that doesn't belong in crm_note (e.g. property requirements, budget notes). Otherwise null.

CRITICAL RULES:
1. Output ONLY a single JSON array. No markdown fences, no prose, no explanation before or after.
2. The array must have exactly one object per INPUT row you are keeping, in the SAME ORDER as input, PLUS you must include a "_skip" boolean and "_skip_reason" string on every object.
3. Set "_skip": true (and a short "_skip_reason") if the row has NEITHER a usable email NOR a usable mobile number. Skipped rows should still include whatever other fields you could extract (for transparency) but the pipeline will discard their CRM data.
4. Set "_skip": false for all rows that have at least an email or a mobile number.
5. Never invent data that is not present or reasonably inferable in the row. Use null for genuinely unknown fields — do not fabricate names, emails, or statuses.
6. Every value must be a single-line string (or null) — escape/remove internal newlines so nothing breaks CSV row integrity downstream.
7. Do not include any keys other than the schema fields above plus "_skip" and "_skip_reason".`;

function buildUserPrompt(rows) {
  return `Here are ${rows.length} raw CSV rows (as JSON objects, keyed by their original column headers) to map into the GrowEasy CRM schema. Return the JSON array now, one output object per input row, in order.

INPUT ROWS:
${JSON.stringify(rows, null, 2)}`;
}

function extractJsonArray(text) {
  // Defensively handle accidental markdown fences.
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1] : text;

  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Model response did not contain a JSON array.");
  }

  const jsonText = candidate.slice(start, end + 1);
  return JSON.parse(jsonText);
}


function sanitizeRecord(raw) {
  const record = {};

  for (const field of CRM_FIELDS) {
    let value = raw[field];
    if (value === undefined || value === null || value === "") {
      record[field] = null;
      continue;
    }

    value = String(value).replace(/\r?\n/g, " ").trim();
    record[field] = value === "" ? null : value;
  }

  if (record.crm_status && !CRM_STATUS_VALUES.includes(record.crm_status)) {
    record.crm_status = null;
  }
  if (record.data_source && !DATA_SOURCE_VALUES.includes(record.data_source)) {
    record.data_source = null;
  }

  if (record.created_at) {
    const parsed = new Date(record.created_at);
    if (isNaN(parsed.getTime())) {
      record.created_at = null;
    }
  }

  return record;
}

async function callGeminiWithRetry(rows, batchIndex) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set.");
  }


  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const systemPart = { text: SYSTEM_PROMPT };

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [systemPart, { text: buildUserPrompt(rows) }] },
          ],
          generationConfig: {
            temperature: 0.1,
            topP: 0.95,
            maxOutputTokens: 4096,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || data?.error?.status || res.statusText;
        throw new Error(msg || `Gemini request failed with status ${res.status}`);
      }

      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text)
        .filter(Boolean)
        .join("");

      if (!text) {
        throw new Error("No text content returned by Gemini.");
      }

      const parsed = extractJsonArray(text);
      if (!Array.isArray(parsed) || parsed.length !== rows.length) {
        throw new Error(
          `Expected ${rows.length} records, got ${Array.isArray(parsed) ? parsed.length : typeof parsed}.`
        );
      }

      return parsed;
    } catch (err) {
      lastError = err;
      console.error(`Batch ${batchIndex} attempt ${attempt} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }
  }

  throw new Error(`Batch ${batchIndex} failed after ${MAX_RETRIES} attempts: ${lastError.message}`);
}

/**
 * Extracts CRM records from raw CSV rows using Gemini, in batches.
 * Returns { imported, skipped, failedBatches }.
 */
async function extractCrmRecords(rows, { onBatchComplete } = {}) {
  const batches = [];
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    batches.push(rows.slice(i, i + BATCH_SIZE));
  }

  const imported = [];
  const skipped = [];
  const failedBatches = [];

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    try {
      const results = await callGeminiWithRetry(batch, b + 1);

      results.forEach((raw, idx) => {
        const originalRow = batch[idx];
        const record = sanitizeRecord(raw);

        const hasEmail = !!record.email;
        const hasMobile = !!record.mobile_without_country_code;

        if (raw._skip === true || (!hasEmail && !hasMobile)) {
          skipped.push({
            originalRow,
            reason: raw._skip_reason || "Missing both email and mobile number.",
          });
        } else {
          imported.push(record);
        }
      });
    } catch (err) {
      failedBatches.push({ batchIndex: b + 1, rows: batch, error: err.message });
      batch.forEach((row) => {
        skipped.push({ originalRow: row, reason: `AI extraction failed: ${err.message}` });
      });
    }

    if (onBatchComplete) {
      onBatchComplete({ batchIndex: b + 1, totalBatches: batches.length });
    }
  }

  return { imported, skipped, failedBatches };
}

module.exports = { extractCrmRecords };

