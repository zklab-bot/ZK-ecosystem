import { Request, Response, NextFunction } from 'express';
import { prisma, WorkerType, Prisma } from '@zk/database';
import { workerQueue } from '../core/job-queue';
import { logger } from '../core/logger';
import { generateExecutionId } from '../utils/crypto';
import {
  createWorkerSchema,
  updateWorkerSchema,
  executeWorkerSchema,
} from '../validators/worker.validator';

export class WorkersController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { page = '1', limit = '20', type } = req.query;

      const pageNum = Math.max(1, parseInt(page as string, 10));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10)));

      const where = {
        userId,
        ...(type && { type: type as WorkerType }),
      };

      const [workers, total] = await Promise.all([
        prisma.worker.findMany({
          where,
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.worker.count({ where }),
      ]);

      res.json({
        workers,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const worker = await prisma.worker.findFirst({
        where: { id, userId },
        include: {
          executions: {
            take: 10,
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!worker) {
        res.status(404).json({ error: 'Worker not found' });
        return;
      }

      res.json({ worker });
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createWorkerSchema.parse(req.body);
      const userId = req.user!.id;

      const worker = await prisma.worker.create({
        data: {
          name: data.name,
          type: data.type,
          description: data.description,
          config: (data.config ?? {}) as Prisma.InputJsonValue,
          userId,
        },
      });

      logger.info('Worker created', { workerId: worker.id, userId });
      res.status(201).json({ worker });
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      const data = updateWorkerSchema.parse(req.body);

      const existing = await prisma.worker.findFirst({
        where: { id, userId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Worker not found' });
        return;
      }

      const worker = await prisma.worker.update({
        where: { id },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.type && { type: data.type }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.config && { config: data.config as Prisma.InputJsonValue }),
        },
      });

      logger.info('Worker updated', { workerId: id, userId });
      res.json({ worker });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const existing = await prisma.worker.findFirst({
        where: { id, userId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Worker not found' });
        return;
      }

      await prisma.worker.delete({ where: { id } });

      logger.info('Worker deleted', { workerId: id, userId });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async execute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = executeWorkerSchema.parse(req.body);
      const userId = req.user!.id;

      const worker = await prisma.worker.findFirst({
        where: { id: data.workerId, userId },
      });

      if (!worker) {
        res.status(404).json({ error: 'Worker not found' });
        return;
      }

      const executionId = generateExecutionId();

      // Create execution record
      const execution = await prisma.execution.create({
        data: {
          id: executionId,
          workerId: worker.id,
          userId,
          status: 'QUEUED',
          config: (data.config ?? worker.config ?? {}) as Prisma.InputJsonValue,
        },
      });

      // Enqueue job
      const job = await workerQueue.add(
        `${worker.type}-${executionId}`,
        {
          executionId,
          workerId: worker.id,
          userId,
          type: worker.type,
          config: data.config ?? worker.config,
        },
        {
          jobId: executionId,
          priority: 1,
        }
      );

      logger.info('Worker execution queued', {
        executionId,
        workerId: worker.id,
        jobId: job.id,
      });

      res.status(202).json({
        execution,
        jobId: job.id,
        message: 'Worker execution queued',
      });
    } catch (error) {
      next(error);
    }
  }
}
