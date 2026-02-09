import { Request, Response, NextFunction } from 'express';
import { prisma, Prisma } from '@zk/database';
import { logger } from '../core/logger';
import { emitExecutionUpdate } from '../core/websocket';

interface WebhookPayload {
  executionId: string;
  status: 'running' | 'completed' | 'failed';
  progress?: number;
  result?: Record<string, unknown>;
  error?: string;
  step?: string;
  leads?: Array<{
    name?: string;
    email?: string;
    phone?: string;
    businessName?: string;
    address?: string;
    city?: string;
    category?: string;
    website?: string;
    rating?: number;
    placeId?: string;
    data?: Record<string, unknown>;
  }>;
}

/** Normalize webhook status (lowercase from Python) to Prisma enum (UPPERCASE). */
function normalizeStatus(status: string): string {
  return status.toUpperCase();
}

export class WebhooksController {
  /**
   * Receives status updates from Python workers
   * POST /api/webhooks/worker-status
   */
  async workerStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as WebhookPayload;

      if (!payload.executionId || !payload.status) {
        res.status(400).json({ error: 'Missing executionId or status' });
        return;
      }

      logger.info('Webhook received: worker-status', {
        executionId: payload.executionId,
        status: payload.status,
        progress: payload.progress,
      });

      // Update execution status
      const execution = await prisma.execution.findUnique({
        where: { id: payload.executionId },
      });

      if (!execution) {
        res.status(404).json({ error: 'Execution not found' });
        return;
      }

      const dbStatus = normalizeStatus(payload.status);

      const updateData: Record<string, unknown> = {
        status: dbStatus,
        ...(payload.progress !== undefined && { progress: payload.progress }),
        ...(payload.error && { error: payload.error }),
        ...(dbStatus === 'COMPLETED' && { completedAt: new Date() }),
        ...(payload.result && { result: payload.result }),
      };

      await prisma.execution.update({
        where: { id: payload.executionId },
        data: updateData,
      });

      // If leads are included, bulk create them
      if (payload.leads && payload.leads.length > 0) {
        const leadsData = payload.leads.map((lead) => ({
          ...lead,
          userId: execution.userId,
          executionId: execution.id,
          status: 'NEW' as const,
          data: (lead.data ?? {}) as Prisma.InputJsonValue,
        }));

        const created = await prisma.lead.createMany({
          data: leadsData,
          skipDuplicates: true,
        });

        logger.info('Leads created from webhook', {
          executionId: payload.executionId,
          count: created.count,
        });
      }

      // Emit real-time update via WebSocket
      emitExecutionUpdate(payload.executionId, 'execution:update', {
        status: payload.status,
        progress: payload.progress,
        leadsCount: payload.leads?.length ?? 0,
      });

      res.json({ received: true });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Receives lead enrichment data from Python
   * POST /api/webhooks/lead-enrichment
   */
  async leadEnrichment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leadId, enrichedData } = req.body;

      if (!leadId || !enrichedData) {
        res.status(400).json({ error: 'Missing leadId or enrichedData' });
        return;
      }

      const lead = await prisma.lead.findUnique({ where: { id: leadId } });
      if (!lead) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }

      await prisma.lead.update({
        where: { id: leadId },
        data: {
          data: { ...(lead.data as Record<string, unknown> ?? {}), ...enrichedData } as Prisma.InputJsonValue,
        },
      });

      logger.info('Lead enriched via webhook', { leadId });
      res.json({ received: true });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Health check for Python workers
   * POST /api/webhooks/heartbeat
   */
  async heartbeat(req: Request, res: Response): Promise<void> {
    const { workerId, timestamp } = req.body;
    logger.debug('Worker heartbeat', { workerId, timestamp });
    res.json({ ack: true, serverTime: new Date().toISOString() });
  }
}
