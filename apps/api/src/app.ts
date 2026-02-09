import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/error-handler.middleware';
import routes from './routes';
import { logger } from './core/logger';
import { workerManager } from './core/worker-manager';

const app = express();

// Security headers
app.use(helmet());

// CORS
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, _res, next) => {
  logger.debug(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  next();
});

// Health check
app.get('/health', async (_req, res) => {
  const pythonHealthy = await workerManager.checkPythonHealth();

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      api: true,
      python: pythonHealthy,
    },
  });
});

// Queue stats endpoint
app.get('/health/queues', async (_req, res) => {
  try {
    const stats = await workerManager.getQueueStats();
    res.json({ status: 'ok', queues: stats });
  } catch (error) {
    res.status(500).json({ status: 'error', error: 'Failed to get queue stats' });
  }
});

// API routes
app.use('/api', routes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler (must be last)
app.use(errorHandler);

export { app };
