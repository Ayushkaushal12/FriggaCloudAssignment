import mongoose from 'mongoose';

export const DATABASE_UNAVAILABLE_MESSAGE =
  'Local MongoDB is unavailable. Start MongoDB Community Server at 127.0.0.1:27017 and try again.';

export const requireDatabaseConnection = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: DATABASE_UNAVAILABLE_MESSAGE });
  }

  return next();
};
