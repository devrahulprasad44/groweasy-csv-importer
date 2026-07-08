// Centralized error handler. Multer errors (file too large, wrong type)
// and any uncaught route errors are normalized to a consistent JSON shape.
function errorHandler(err, req, res, next) {
  if (err) {
    const status = err.status || (err.name === "MulterError" ? 400 : 500);
    console.error("Unhandled error:", err);
    return res.status(status).json({ error: err.message || "Unexpected server error." });
  }
  next();
}

module.exports = errorHandler;
