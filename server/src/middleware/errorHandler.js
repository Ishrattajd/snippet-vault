const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Route not found: ${req.originalUrl}`));
};

const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message;

  // Mongoose validation errors (missing field, bad enum, too long...)
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  }

  // Invalid MongoDB id, e.g. /api/snippets/abc
  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid id";
  }

  res.status(statusCode).json({ message });
};

module.exports = { notFound, errorHandler };