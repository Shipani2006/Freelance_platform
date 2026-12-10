/** Placeholder handler for endpoints that are planned but not built yet. */
export const notImplemented = (req, res) =>
  res.status(501).json({ message: `${req.method} ${req.originalUrl} is not implemented yet` });
