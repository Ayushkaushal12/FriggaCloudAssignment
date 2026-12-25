import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import developerRoutes from './routes/developerRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { requireDatabaseConnection } from './middleware/databaseMiddleware.js';

const app = express();

// Allow requests from the React frontend during development and production
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Parse incoming JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Root welcome endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to TeamSync – Developer Workload & Collaboration Platform API',
    healthCheck: '/api/health',
  });
});

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', requireDatabaseConnection);
app.use('/api/developers', requireDatabaseConnection);
app.use('/api/tasks', requireDatabaseConnection);
app.use('/api/dashboard', requireDatabaseConnection);
app.use('/api/workload', requireDatabaseConnection);
app.use('/api/recommendations', requireDatabaseConnection);
app.use('/api/auth', authRoutes);
app.use('/api/developers', developerRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api', analyticsRoutes);

// Error handling middleware (must be registered last)
app.use(notFound);
app.use(errorHandler);

export default app;
