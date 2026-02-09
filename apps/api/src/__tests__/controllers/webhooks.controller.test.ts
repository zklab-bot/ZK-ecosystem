/**
 * Unit tests for WebhooksController (workerStatus, leadEnrichment, heartbeat).
 */

import { prisma } from '@zk/database';
import { WebhooksController } from '../../controllers/webhooks.controller';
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

import { emitExecutionUpdate } from '../../core/websocket';

const controller = new WebhooksController();

// ── Sample data ─────────────────────────────────────────────────────────
const sampleExecution = {
  id: 'exec-1',
  workerId: 'worker-1',
  userId: 'user-1',
  status: 'RUNNING',
  config: {},
  progress: 0,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-02'),
};

// =====================================================================
// workerStatus
// =====================================================================
describe('WebhooksController.workerStatus', () => {
  it('should update execution status and return { received: true }', async () => {
    (prisma.execution.findUnique as jest.Mock).mockResolvedValue(sampleExecution);
    (prisma.execution.update as jest.Mock).mockResolvedValue({
      ...sampleExecution,
      status: 'RUNNING',
      progress: 50,
    });

    const req = mockRequest({
      body: {
        executionId: 'exec-1',
        status: 'running',
        progress: 50,
      },
      user: undefined, // webhooks are not auth-gated the same way
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(prisma.execution.findUnique).toHaveBeenCalledWith({
      where: { id: 'exec-1' },
    });
    expect(prisma.execution.update).toHaveBeenCalledWith({
      where: { id: 'exec-1' },
      data: expect.objectContaining({
        status: 'RUNNING',
        progress: 50,
      }),
    });
    expect(emitExecutionUpdate).toHaveBeenCalledWith(
      'exec-1',
      'execution:update',
      expect.objectContaining({ status: 'running', progress: 50 })
    );
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  it('should set completedAt when status is completed', async () => {
    (prisma.execution.findUnique as jest.Mock).mockResolvedValue(sampleExecution);
    (prisma.execution.update as jest.Mock).mockResolvedValue({
      ...sampleExecution,
      status: 'COMPLETED',
    });

    const req = mockRequest({
      body: {
        executionId: 'exec-1',
        status: 'completed',
        result: { totalLeads: 42 },
      },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(prisma.execution.update).toHaveBeenCalledWith({
      where: { id: 'exec-1' },
      data: expect.objectContaining({
        status: 'COMPLETED',
        completedAt: expect.any(Date),
        result: { totalLeads: 42 },
      }),
    });
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  it('should store error message when status is failed', async () => {
    (prisma.execution.findUnique as jest.Mock).mockResolvedValue(sampleExecution);
    (prisma.execution.update as jest.Mock).mockResolvedValue({
      ...sampleExecution,
      status: 'FAILED',
      error: 'Rate limit exceeded',
    });

    const req = mockRequest({
      body: {
        executionId: 'exec-1',
        status: 'failed',
        error: 'Rate limit exceeded',
      },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(prisma.execution.update).toHaveBeenCalledWith({
      where: { id: 'exec-1' },
      data: expect.objectContaining({
        status: 'FAILED',
        error: 'Rate limit exceeded',
      }),
    });
  });

  it('should bulk-create leads when payload includes leads array', async () => {
    (prisma.execution.findUnique as jest.Mock).mockResolvedValue(sampleExecution);
    (prisma.execution.update as jest.Mock).mockResolvedValue(sampleExecution);
    (prisma.lead.createMany as jest.Mock).mockResolvedValue({ count: 2 });

    const leads = [
      { name: 'Jane', businessName: 'Jane Co', email: 'jane@co.com', data: { rating: 4 } },
      { name: 'Bob', businessName: 'Bob LLC', phone: '555-0199' },
    ];

    const req = mockRequest({
      body: {
        executionId: 'exec-1',
        status: 'completed',
        leads,
      },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(prisma.lead.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          name: 'Jane',
          businessName: 'Jane Co',
          email: 'jane@co.com',
          userId: sampleExecution.userId,
          executionId: sampleExecution.id,
          status: 'NEW',
        }),
        expect.objectContaining({
          name: 'Bob',
          businessName: 'Bob LLC',
          userId: sampleExecution.userId,
          executionId: sampleExecution.id,
          status: 'NEW',
        }),
      ]),
      skipDuplicates: true,
    });
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  it('should return 400 when executionId is missing', async () => {
    const req = mockRequest({
      body: { status: 'running' },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing executionId or status' });
  });

  it('should return 400 when status is missing', async () => {
    const req = mockRequest({
      body: { executionId: 'exec-1' },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing executionId or status' });
  });

  it('should return 404 when execution is not found', async () => {
    (prisma.execution.findUnique as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({
      body: { executionId: 'nonexistent', status: 'running' },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Execution not found' });
  });

  it('should call next on unexpected error', async () => {
    const err = new Error('unexpected');
    (prisma.execution.findUnique as jest.Mock).mockRejectedValue(err);

    const req = mockRequest({
      body: { executionId: 'exec-1', status: 'running' },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.workerStatus(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// =====================================================================
// leadEnrichment
// =====================================================================
describe('WebhooksController.leadEnrichment', () => {
  const existingLead = {
    id: 'lead-1',
    userId: 'user-1',
    data: { existingField: 'keep' },
  };

  it('should merge enriched data into existing lead data', async () => {
    (prisma.lead.findUnique as jest.Mock).mockResolvedValue(existingLead);
    (prisma.lead.update as jest.Mock).mockResolvedValue({
      ...existingLead,
      data: { existingField: 'keep', enrichedField: 'new' },
    });

    const req = mockRequest({
      body: {
        leadId: 'lead-1',
        enrichedData: { enrichedField: 'new' },
      },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.leadEnrichment(req, res, next);

    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: {
        data: { existingField: 'keep', enrichedField: 'new' },
      },
    });
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  it('should return 400 when leadId is missing', async () => {
    const req = mockRequest({
      body: { enrichedData: { foo: 'bar' } },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.leadEnrichment(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing leadId or enrichedData' });
  });

  it('should return 400 when enrichedData is missing', async () => {
    const req = mockRequest({
      body: { leadId: 'lead-1' },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.leadEnrichment(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing leadId or enrichedData' });
  });

  it('should return 404 when lead is not found', async () => {
    (prisma.lead.findUnique as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({
      body: { leadId: 'ghost', enrichedData: { x: 1 } },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.leadEnrichment(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Lead not found' });
  });

  it('should call next on unexpected error', async () => {
    const err = new Error('connection reset');
    (prisma.lead.findUnique as jest.Mock).mockRejectedValue(err);

    const req = mockRequest({
      body: { leadId: 'lead-1', enrichedData: { x: 1 } },
      user: undefined,
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.leadEnrichment(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// =====================================================================
// heartbeat
// =====================================================================
describe('WebhooksController.heartbeat', () => {
  it('should acknowledge the heartbeat with server time', async () => {
    const req = mockRequest({
      body: { workerId: 'w-1', timestamp: '2024-01-01T00:00:00Z' },
      user: undefined,
    });
    const res = mockResponse();

    await controller.heartbeat(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ack: true,
        serverTime: expect.any(String),
      })
    );
  });

  it('should respond even when body fields are missing', async () => {
    const req = mockRequest({ body: {}, user: undefined });
    const res = mockResponse();

    await controller.heartbeat(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ ack: true })
    );
  });
});
