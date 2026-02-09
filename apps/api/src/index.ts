import dotenv from 'dotenv';
dotenv.config();

import { app } from './app';
import { logger } from './core/logger';
import { prisma } from '@zk/database';
import { initializeQueues, shutdownQueues } from './core/job-queue';
import { initializeWebSocket } from './core/websocket';
import { fileStorageService } from './services/storage/file-storage.service';

const PORT = parseInt(process.env.PORT || '3001', 10);

async function bootstrap(): Promise<void> {
  try {
    // Connect to database
    await prisma.$connect();
    logger.info('Database connected');

    // Initialize job queues
    await initializeQueues();
    logger.info('Job queues initialized');

    // Initialize file storage directories
    await fileStorageService.init();
    logger.info('File storage initialized');

    // Start HTTP server
    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`, {
        env: process.env.NODE_ENV || 'development',
      });
    });

    // Initialize WebSocket
    initializeWebSocket(server);
    logger.info('WebSocket initialized');

    // Graceful shutdown
    const shutdown = async (signal: string): Promise<void> => {
      logger.info(`${signal} received. Starting graceful shutdown...`);

      server.close(async () => {
        logger.info('HTTP server closed');

        await shutdownQueues();
        logger.info('Queues shut down');

        await prisma.$disconnect();
        logger.info('Database disconnected');

        process.exit(0);
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason: unknown) => {
      logger.error('Unhandled rejection', {
        error: reason instanceof Error ? reason.message : String(reason),
      });
    });

    process.on('uncaughtException', (error: Error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
}

bootstrap();
