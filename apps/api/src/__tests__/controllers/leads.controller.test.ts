/**
 * Unit tests for LeadsController (list, getById, update, delete, exportCsv).
 */

import { prisma } from '@zk/database';
import { LeadsController } from '../../controllers/leads.controller';
import { mockRequest, mockResponse, mockNext } from '../setup';

// ── Mock infrastructure ─────────────────────────────────────────────────
jest.mock('../../core/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../core/websocket', () => ({
  emitExecutionUpdate: jest.fn(), emitUserNotification: jest.fn(),
  initializeWebSocket: jest.fn(), getIO: jest.fn(),
}));
jest.mock('../../core/job-queue', () => ({
  workerQueue: { add: jest.fn().mockResolvedValue({ id: 'mock-job' }), close: jest.fn() },
  aiWorkerQueue: { add: jest.fn(), close: jest.fn() },
  emailQueue: { add: jest.fn(), close: jest.fn() },
  initializeQueues: jest.fn(), shutdownQueues: jest.fn(),
}));

const controller = new LeadsController();

const USER_ID = 'user-1';

// ── Sample data ─────────────────────────────────────────────────────────
const sampleLead = {
  id: 'lead-1',
  userId: USER_ID,
  executionId: 'exec-1',
  name: 'John Doe',
  businessName: 'Doe Plumbing',
  email: 'john@doe.com',
  phone: '555-0100',
  address: '123 Main St',
  city: 'Springfield',
  category: 'plumber',
  website: 'https://doe-plumbing.com',
  status: 'NEW',
  notes: null,
  tags: [],
  data: {},
  createdAt: new Date('2024-03-01'),
  updatedAt: new Date('2024-03-02'),
};

// =====================================================================
// list
// =====================================================================
describe('LeadsController.list', () => {
  it('should return paginated leads for the user', async () => {
    const leads = [sampleLead];
    (prisma.lead.findMany as jest.Mock).mockResolvedValue(leads);
    (prisma.lead.count as jest.Mock).mockResolvedValue(1);

    const req = mockRequest({ query: { page: '1', limit: '10' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID },
        skip: 0,
        take: 10,
        orderBy: { createdAt: 'desc' },
      })
    );
    expect(res.json).toHaveBeenCalledWith({
      leads,
      pagination: { page: 1, limit: 10, total: 1, pages: 1 },
    });
  });

  it('should apply status filter when provided', async () => {
    (prisma.lead.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lead.count as jest.Mock).mockResolvedValue(0);

    const req = mockRequest({ query: { status: 'QUALIFIED' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: USER_ID, status: 'QUALIFIED' }),
      })
    );
  });

  it('should apply search filter across name, email, businessName', async () => {
    (prisma.lead.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lead.count as jest.Mock).mockResolvedValue(0);

    const req = mockRequest({ query: { search: 'doe' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: USER_ID,
          OR: [
            { name: { contains: 'doe', mode: 'insensitive' } },
            { email: { contains: 'doe', mode: 'insensitive' } },
            { businessName: { contains: 'doe', mode: 'insensitive' } },
          ],
        }),
      })
    );
  });

  it('should filter by executionId when provided', async () => {
    (prisma.lead.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lead.count as jest.Mock).mockResolvedValue(0);

    const req = mockRequest({ query: { executionId: 'exec-42' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: USER_ID, executionId: 'exec-42' }),
      })
    );
  });

  it('should call next on error', async () => {
    const err = new Error('db down');
    (prisma.lead.findMany as jest.Mock).mockRejectedValue(err);

    const req = mockRequest({ query: {} });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// =====================================================================
// getById
// =====================================================================
describe('LeadsController.getById', () => {
  it('should return the lead when found', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(sampleLead);

    const req = mockRequest({ params: { id: 'lead-1' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.getById(req, res, next);

    expect(prisma.lead.findFirst).toHaveBeenCalledWith({
      where: { id: 'lead-1', userId: USER_ID },
    });
    expect(res.json).toHaveBeenCalledWith({ lead: sampleLead });
  });

  it('should return 404 when lead is not found', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ params: { id: 'ghost' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.getById(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Lead not found' });
  });
});

// =====================================================================
// update
// =====================================================================
describe('LeadsController.update', () => {
  it('should update lead status and return the updated record', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(sampleLead);
    const updated = { ...sampleLead, status: 'QUALIFIED' };
    (prisma.lead.update as jest.Mock).mockResolvedValue(updated);

    const req = mockRequest({
      params: { id: 'lead-1' },
      body: { status: 'QUALIFIED' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { status: 'QUALIFIED' },
    });
    expect(res.json).toHaveBeenCalledWith({ lead: updated });
  });

  it('should update lead notes', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(sampleLead);
    const updated = { ...sampleLead, notes: 'Follow up tomorrow' };
    (prisma.lead.update as jest.Mock).mockResolvedValue(updated);

    const req = mockRequest({
      params: { id: 'lead-1' },
      body: { notes: 'Follow up tomorrow' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { notes: 'Follow up tomorrow' },
    });
    expect(res.json).toHaveBeenCalledWith({ lead: updated });
  });

  it('should update lead tags', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(sampleLead);
    const updated = { ...sampleLead, tags: ['vip', 'urgent'] };
    (prisma.lead.update as jest.Mock).mockResolvedValue(updated);

    const req = mockRequest({
      params: { id: 'lead-1' },
      body: { tags: ['vip', 'urgent'] },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { tags: ['vip', 'urgent'] },
    });
  });

  it('should return 404 when updating non-existent lead', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({
      params: { id: 'nope' },
      body: { status: 'QUALIFIED' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Lead not found' });
    expect(prisma.lead.update).not.toHaveBeenCalled();
  });

  it('should call next with ZodError on invalid status value', async () => {
    const req = mockRequest({
      params: { id: 'lead-1' },
      body: { status: 'NOT_A_REAL_STATUS' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(next).toHaveBeenCalled();
    const error = next.mock.calls[0][0];
    expect(error.name).toBe('ZodError');
  });
});

// =====================================================================
// delete
// =====================================================================
describe('LeadsController.delete', () => {
  it('should delete the lead and return 204', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(sampleLead);
    (prisma.lead.delete as jest.Mock).mockResolvedValue(sampleLead);

    const req = mockRequest({ params: { id: 'lead-1' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.delete(req, res, next);

    expect(prisma.lead.delete).toHaveBeenCalledWith({ where: { id: 'lead-1' } });
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });

  it('should return 404 when deleting non-existent lead', async () => {
    (prisma.lead.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ params: { id: 'ghost' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.delete(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(prisma.lead.delete).not.toHaveBeenCalled();
  });
});

// =====================================================================
// exportCsv
// =====================================================================
describe('LeadsController.exportCsv', () => {
  it('should return a CSV string with correct headers and data', async () => {
    const leads = [sampleLead];
    (prisma.lead.findMany as jest.Mock).mockResolvedValue(leads);

    const req = mockRequest({ query: {} });
    const res = mockResponse();
    const next = mockNext();

    await controller.exportCsv(req, res, next);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename=leads.csv'
    );

    const csvOutput: string = res.send.mock.calls[0][0];
    const lines = csvOutput.split('\n');
    expect(lines[0]).toBe('Name,Email,Phone,Business Name,Status,Created At');
    expect(lines[1]).toContain('John Doe');
    expect(lines[1]).toContain('john@doe.com');
    expect(lines[1]).toContain('Doe Plumbing');
    expect(lines[1]).toContain('NEW');
  });

  it('should filter by executionId when provided', async () => {
    (prisma.lead.findMany as jest.Mock).mockResolvedValue([]);

    const req = mockRequest({ query: { executionId: 'exec-99' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.exportCsv(req, res, next);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, executionId: 'exec-99' },
      })
    );
  });

  it('should return only headers when there are no leads', async () => {
    (prisma.lead.findMany as jest.Mock).mockResolvedValue([]);

    const req = mockRequest({ query: {} });
    const res = mockResponse();
    const next = mockNext();

    await controller.exportCsv(req, res, next);

    const csvOutput: string = res.send.mock.calls[0][0];
    const lines = csvOutput.split('\n');
    expect(lines).toHaveLength(1); // header only
    expect(lines[0]).toBe('Name,Email,Phone,Business Name,Status,Created At');
  });
});
