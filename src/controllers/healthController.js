import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export const getHealthStatus = (req, res) => {
  const readyState = mongoose.connection.readyState;

  res.status(200).json({
    status: 'ok',
    service: 'TeamSync API',
    database: DB_STATES[readyState] || 'unknown',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
};
