import { Request, Response, NextFunction } from 'express';
import { prisma, ExecutionStatus } from '@zk/database';
import { logger } from '../core/logger';

export class ExecutionsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { page = '1', limit = '20', status, workerId } = req.query;

      const pageNum = Math.max(1, parseInt(page as string, 10));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10)));

      const where = {
        userId,
        ...(status && { status: status as ExecutionStatus }),
        ...(workerId && { workerId: workerId as string }),
      };

      const [executions, total] = await Promise.all([
        prisma.execution.findMany({
          where,
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
          include: {
            worker: { select: { id: true, name: true, type: true } },
          },
        }),
        prisma.execution.count({ where }),
      ]);

      res.json({
        executions,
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

      const execution = await prisma.execution.findFirst({
        where: { id, userId },
        include: {
          worker: { select: { id: true, name: true, type: true } },
        },
      });

      if (!execution) {
        res.status(404).json({ error: 'Execution not found' });
        return;
      }

      res.json({ execution });
    } catch (error) {
      next(error);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const execution = await prisma.execution.findFirst({
        where: { id, userId },
      });

      if (!execution) {
        res.status(404).json({ error: 'Execution not found' });
        return;
      }

      if (execution.status === 'COMPLETED' || execution.status === 'FAILED') {
        res.status(400).json({ error: 'Execution already finished' });
        return;
      }

      await prisma.execution.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });

      logger.info('Execution cancelled', { executionId: id, userId });

      res.json({ message: 'Execution cancelled', executionId: id });
    } catch (error) {
      next(error);
    }
  }

  async getResults(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const execution = await prisma.execution.findFirst({
        where: { id, userId },
        select: {
          id: true,
          status: true,
          result: true,
          error: true,
          completedAt: true,
        },
      });

      if (!execution) {
        res.status(404).json({ error: 'Execution not found' });
        return;
      }

      res.json({ execution });
    } catch (error) {
      next(error);
    }
  }
}
