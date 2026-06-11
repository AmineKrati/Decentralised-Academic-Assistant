/** Centralised error handler: maps thrown errors to JSON responses. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const status = err.status ?? 500;
  // viem wraps revert reasons; surface a short message rather than the full stack.
  const message = err.shortMessage ?? err.message ?? "Internal server error";
  if (status >= 500) console.error("[error]", err);
  res.status(status).json({ error: message });
}

/** Wraps an async route handler so rejected promises reach the error handler. */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
