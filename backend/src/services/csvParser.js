const { parse } = require("csv-parse/sync");

/**
 * Parses raw CSV text into an array of row objects, using the first row
 * as headers. Tolerant of BOM, stray whitespace, ragged rows, and quoted
 * multi-line cells (common in Facebook/Google Ads exports).
 */
function parseCsv(rawText) {
  // Strip UTF-8 BOM if present (common in Excel exports).
  const cleaned = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;

  let records;
  try {
    records = parse(cleaned, {
      columns: (header) => header.map((h) => (h || "").trim()),
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true, // tolerate ragged rows instead of throwing
      relax_quotes: true,
      bom: true,
    });
  } catch (err) {
    throw new Error(`Failed to parse CSV: ${err.message}`);
  }

  if (!records.length) {
    throw new Error("CSV file appears to be empty or has no data rows.");
  }

  // Drop fully-blank rows (common trailing blank lines in exports).
  const nonEmptyRows = records.filter((row) =>
    Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== "")
  );

  if (!nonEmptyRows.length) {
    throw new Error("CSV file has headers but no usable data rows.");
  }

  const headers = Object.keys(nonEmptyRows[0]);

  return { headers, rows: nonEmptyRows };
}

module.exports = { parseCsv };
