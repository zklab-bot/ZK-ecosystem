/**
 * Unit tests for WorkersController (list, getById, create, update, delete, execute).
 */

import { prisma } from '@zk/database';
import { WorkersController } from '../../controllers/workers.controller';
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

// ── Mock crypto utilities ───────────────────────────────────────────────
jest.mock('../../utils/crypto', () => ({
  hashPassword: jest.fn(),
  comparePassword: jest.fn(),
  generateApiKey: jest.fn(),
  generateExecutionId: jest.fn().mockReturnValue('exec_test_001'),
}));

const controller = new WorkersController();

const USER_ID = 'user-1';

// ── Sample data ─────────────────────────────────────────────────────────
const sampleWorker = {
  id: 'worker-1',
  userId: USER_ID,
  name: 'Discovery Bot',
  type: 'DISCOVERY',
  description: 'Finds leads',
  config: { query: 'plumber', location: 'NYC' },
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-02'),
};

// =====================================================================
// list
// =====================================================================
describe('WorkersController.list', () => {
  it('should return paginated workers for the authenticated user', async () => {
    const workers = [sampleWorker];
    (prisma.worker.findMany as jest.Mock).mockResolvedValue(workers);
    (prisma.worker.count as jest.Mock).mockResolvedValue(1);

    const req = mockRequest({ query: { page: '1', limit: '10' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.worker.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID },
        skip: 0,
        take: 10,
        orderBy: { createdAt: 'desc' },
      })
    );
    expect(res.json).toHaveBeenCalledWith({
      workers,
      pagination: { page: 1, limit: 10, total: 1, pages: 1 },
    });
  });

  it('should filter by worker type when provided', async () => {
    (prisma.worker.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.worker.count as jest.Mock).mockResolvedValue(0);

    const req = mockRequest({ query: { type: 'ENRICHMENT' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.worker.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, type: 'ENRICHMENT' },
      })
    );
  });

  it('should default to page 1 and limit 20', async () => {
    (prisma.worker.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.worker.count as jest.Mock).mockResolvedValue(0);

    const req = mockRequest({ query: {} });
    const res = mockResponse();
    const next = mockNext();

    await controller.list(req, res, next);

    expect(prisma.worker.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
      })
    );
  });

  it('should call next on error', async () => {
    const err = new Error('db fail');
    (prisma.worker.findMany as jest.Mock).mockRejectedValue(err);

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
describe('WorkersController.getById', () => {
  it('should return the worker with recent executions', async () => {
    const workerWithExecs = { ...sampleWorker, executions: [] };
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(workerWithExecs);

    const req = mockRequest({ params: { id: 'worker-1' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.getById(req, res, next);

    expect(prisma.worker.findFirst).toHaveBeenCalledWith({
      where: { id: 'worker-1', userId: USER_ID },
      include: {
        executions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    expect(res.json).toHaveBeenCalledWith({ worker: workerWithExecs });
  });

  it('should return 404 when worker is not found', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ params: { id: 'nonexistent' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.getById(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Worker not found' });
  });
});

// =====================================================================
// create
// =====================================================================
describe('WorkersController.create', () => {
  const createBody = {
    name: 'New Worker',
    type: 'DISCOVERY',
    description: 'Test worker',
    config: { query: 'dentist', location: 'LA' },
  };

  it('should create a worker and return 201', async () => {
    const created = { id: 'worker-new', userId: USER_ID, ...createBody, createdAt: new Date(), updatedAt: new Date() };
    (prisma.worker.create as jest.Mock).mockResolvedValue(created);

    const req = mockRequest({ body: createBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.create(req, res, next);

    expect(prisma.worker.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: createBody.name,
        type: createBody.type,
        description: createBody.description,
        userId: USER_ID,
      }),
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ worker: created });
  });

  it('should call next with ZodError on invalid body', async () => {
    // name too short (min 2)
    const req = mockRequest({ body: { name: 'A', type: 'INVALID_TYPE' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.create(req, res, next);

    expect(next).toHaveBeenCalled();
    const error = next.mock.calls[0][0];
    expect(error.name).toBe('ZodError');
  });
});

// =====================================================================
// update
// =====================================================================
describe('WorkersController.update', () => {
  it('should update the worker and return the updated record', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(sampleWorker);
    const updated = { ...sampleWorker, name: 'Renamed Worker' };
    (prisma.worker.update as jest.Mock).mockResolvedValue(updated);

    const req = mockRequest({
      params: { id: 'worker-1' },
      body: { name: 'Renamed Worker' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(prisma.worker.findFirst).toHaveBeenCalledWith({
      where: { id: 'worker-1', userId: USER_ID },
    });
    expect(prisma.worker.update).toHaveBeenCalledWith({
      where: { id: 'worker-1' },
      data: expect.objectContaining({ name: 'Renamed Worker' }),
    });
    expect(res.json).toHaveBeenCalledWith({ worker: updated });
  });

  it('should return 404 when trying to update non-existent worker', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({
      params: { id: 'nope' },
      body: { name: 'Whatever' },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.update(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Worker not found' });
    expect(prisma.worker.update).not.toHaveBeenCalled();
  });
});

// =====================================================================
// delete
// =====================================================================
describe('WorkersController.delete', () => {
  it('should delete the worker and return 204', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(sampleWorker);
    (prisma.worker.delete as jest.Mock).mockResolvedValue(sampleWorker);

    const req = mockRequest({ params: { id: 'worker-1' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.delete(req, res, next);

    expect(prisma.worker.delete).toHaveBeenCalledWith({ where: { id: 'worker-1' } });
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });

  it('should return 404 when worker does not exist', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ params: { id: 'ghost' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.delete(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(prisma.worker.delete).not.toHaveBeenCalled();
  });

  it('should call next on database error', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(sampleWorker);
    const err = new Error('FK constraint');
    (prisma.worker.delete as jest.Mock).mockRejectedValue(err);

    const req = mockRequest({ params: { id: 'worker-1' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.delete(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// =====================================================================
// execute
// =====================================================================
describe('WorkersController.execute', () => {
  const executeBody = {
    workerId: '550e8400-e29b-41d4-a716-446655440000',
    config: { query: 'plumber', location: 'Chicago', radius: 5000, maxResults: 50 },
  };

  it('should create an execution and enqueue a job, returning 202', async () => {
    const worker = { ...sampleWorker, id: executeBody.workerId };
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(worker);

    const execution = {
      id: 'exec_test_001',
      workerId: worker.id,
      userId: USER_ID,
      status: 'QUEUED',
      config: executeBody.config,
      createdAt: new Date(),
    };
    (prisma.execution.create as jest.Mock).mockResolvedValue(execution);

    const { workerQueue } = require('../../core/job-queue');

    const req = mockRequest({ body: executeBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.execute(req, res, next);

    expect(prisma.worker.findFirst).toHaveBeenCalledWith({
      where: { id: executeBody.workerId, userId: USER_ID },
    });
    expect(prisma.execution.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: 'exec_test_001',
        workerId: executeBody.workerId,
        userId: USER_ID,
        status: 'QUEUED',
      }),
    });
    expect(workerQueue.add).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        execution,
        message: 'Worker execution queued',
      })
    );
  });

  it('should return 404 when the worker does not exist', async () => {
    (prisma.worker.findFirst as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ body: executeBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.execute(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Worker not found' });
    expect(prisma.execution.create).not.toHaveBeenCalled();
  });

  it('should call next with ZodError on missing workerId', async () => {
    const req = mockRequest({ body: {} });
    const res = mockResponse();
    const next = mockNext();

    await controller.execute(req, res, next);

    expect(next).toHaveBeenCalled();
    const error = next.mock.calls[0][0];
    expect(error.name).toBe('ZodError');
  });
});
