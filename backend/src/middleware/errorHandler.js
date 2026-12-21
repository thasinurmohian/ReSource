/**
 * Handle requests that do not match any defined route.
 */
function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Centralized Express error handler.
 * Avoids leaking stack traces outside development or exposing secrets.
 */
function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const message = statusCode >= 500 && process.env.NODE_ENV !== 'development'
    ? 'Internal server error'
    : err.message || 'Internal server error';

  console.error(`[${statusCode}] ${err.message}`);

  const payload = { error: message };
  if (process.env.NODE_ENV === 'development' && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
