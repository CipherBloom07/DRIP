export function notFound(req, res, next) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, next) {
  const status = err.status || (err.name === 'SequelizeUniqueConstraintError' ? 409 : 500);
  const message = status >= 500 ? 'Internal server error' : (err.message || 'Request failed');
  if (process.env.NODE_ENV === 'development') console.error(err);
  return res.status(status).json({ error: message });
}