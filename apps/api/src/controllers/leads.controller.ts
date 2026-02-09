import { Request, Response, NextFunction } from 'express';
import { prisma, LeadStatus, Prisma } from '@zk/database';
import { z } from 'zod';
import { logger } from '../core/logger';

const leadQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  status: z.string().optional(),
  executionId: z.string().optional(),
  search: z.string().optional(),
});

const updateLeadSchema = z.object({
  status: z.enum(['NEW', 'DISCOVERED', 'DOSSIER_GENERATED', 'MATERIALS_READY', 'EMAIL_SENT', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'REJECTED', 'FAILED']).optional(),
  notes: z.string().max(2000).optional(),
  tags: z.array(z.string()).optional(),
});

export class LeadsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const query = leadQuerySchema.parse(req.query);

      const where: Prisma.LeadWhereInput = { userId };

      if (query.status) where.status = query.status as LeadStatus;
      if (query.executionId) where.executionId = query.executionId;
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { businessName: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const [leads, total] = await Promise.all([
        prisma.lead.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.lead.count({ where }),
      ]);

      res.json({
        leads,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          pages: Math.ceil(total / query.limit),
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

      const lead = await prisma.lead.findFirst({
        where: { id, userId },
      });

      if (!lead) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }

      res.json({ lead });
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      const data = updateLeadSchema.parse(req.body);

      const existing = await prisma.lead.findFirst({
        where: { id, userId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }

      const lead = await prisma.lead.update({
        where: { id },
        data,
      });

      logger.info('Lead updated', { leadId: id, userId });
      res.json({ lead });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const existing = await prisma.lead.findFirst({
        where: { id, userId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }

      await prisma.lead.delete({ where: { id } });

      logger.info('Lead deleted', { leadId: id, userId });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async exportCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { executionId } = req.query;

      const where: Prisma.LeadWhereInput = { userId };
      if (executionId) where.executionId = executionId as string;

      const leads = await prisma.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });

      const headers = ['Name', 'Email', 'Phone', 'Business Name', 'Status', 'Created At'];
      const rows = leads.map((lead) =>
        [
          lead.name || '',
          lead.email || '',
          lead.phone || '',
          lead.businessName || '',
          lead.status || '',
          lead.createdAt.toISOString(),
        ].join(',')
      );

      const csv = [headers.join(','), ...rows].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=leads.csv');
      res.send(csv);
    } catch (error) {
      next(error);
    }
  }
}
