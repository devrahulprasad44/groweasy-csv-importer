const express = require("express");
const multer = require("multer");
const { parseCsv } = require("../services/csvParser");
const { extractCrmRecords } = require("../services/aiExtractor");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB, matches frontend copy
  fileFilter: (req, file, cb) => {
    const isCsv =
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.originalname.toLowerCase().endsWith(".csv");
    if (!isCsv) return cb(new Error("Only .csv files are supported."));
    cb(null, true);
  },
});

// POST /api/import/preview — parse only, no AI. Frontend actually parses
// client-side for instant preview, but this endpoint exists so parsing
// logic can also be validated/reused server-side (e.g. non-JS clients).
router.post("/preview", upload.single("file"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded." });
    const { headers, rows } = parseCsv(req.file.buffer.toString("utf-8"));
    res.json({ headers, rowCount: rows.length, sample: rows.slice(0, 20) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/import/confirm — parse + AI extraction. This is the real import.
router.post("/confirm", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded." });
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({
        error: "Server misconfiguration: ANTHROPIC_API_KEY is not set.",
      });
    }

    const { headers, rows } = parseCsv(req.file.buffer.toString("utf-8"));

    if (rows.length > 2000) {
      return res.status(400).json({
        error: "File too large for a single import. Please split into files under 2000 rows.",
      });
    }

    const { imported, skipped, failedBatches } = await extractCrmRecords(rows);

    res.json({
      headers,
      totalRows: rows.length,
      totalImported: imported.length,
      totalSkipped: skipped.length,
      imported,
      skipped: skipped.map((s) => ({
        reason: s.reason,
        originalRow: s.originalRow,
      })),
      warnings:
        failedBatches.length > 0
          ? failedBatches.map(
              (f) => `Batch ${f.batchIndex} (${f.rows.length} rows) failed AI extraction: ${f.error}`
            )
          : [],
    });
  } catch (err) {
    console.error("Import confirm error:", err);
    res.status(500).json({ error: err.message || "Internal server error during import." });
  }
});

module.exports = router;
