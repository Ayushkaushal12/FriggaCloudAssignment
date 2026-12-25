import { DATABASE_UNAVAILABLE_MESSAGE } from './databaseMiddleware.js';

export const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || (res.statusCode !== 200 ? res.statusCode : 500);
  let message = err.message || 'Internal Server Error';

  if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with that unique value already exists';
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    statusCode = 400;
  } else if (
    err.name === 'MongooseServerSelectionError' ||
    err.name === 'MongoServerSelectionError' ||
    /buffering timed out/i.test(err.message || '')
  ) {
    statusCode = 503;
    message = DATABASE_UNAVAILABLE_MESSAGE;
  }

  res.status(statusCode).json({
    message: statusCode >= 500 && process.env.NODE_ENV === 'production' ? 'Internal Server Error' : message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
};
