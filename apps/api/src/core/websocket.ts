import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger } from './logger';

let io: Server;

export function initializeWebSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
        userId: string;
      };
      socket.data.userId = decoded.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId;
    logger.info(`WebSocket connected: ${socket.id}`, { userId });

    // Join user-specific room
    socket.join(`user:${userId}`);

    // Listen for subscription to execution updates
    socket.on('subscribe:execution', (executionId: string) => {
      socket.join(`execution:${executionId}`);
      logger.debug(`Socket ${socket.id} subscribed to execution:${executionId}`);
    });

    socket.on('unsubscribe:execution', (executionId: string) => {
      socket.leave(`execution:${executionId}`);
    });

    socket.on('disconnect', (reason) => {
      logger.info(`WebSocket disconnected: ${socket.id}`, { reason, userId });
    });

    socket.on('error', (err) => {
      logger.error(`WebSocket error on ${socket.id}:`, { error: err.message });
    });
  });

  logger.info('WebSocket server initialized');
  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('WebSocket not initialized. Call initializeWebSocket first.');
  }
  return io;
}

// Emit execution progress to subscribed clients
export function emitExecutionUpdate(
  executionId: string,
  event: string,
  data: Record<string, unknown>
): void {
  if (!io) return;
  io.to(`execution:${executionId}`).emit(event, { executionId, ...data });
}

// Emit notification to a specific user
export function emitUserNotification(
  userId: string,
  event: string,
  data: Record<string, unknown>
): void {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, data);
}
