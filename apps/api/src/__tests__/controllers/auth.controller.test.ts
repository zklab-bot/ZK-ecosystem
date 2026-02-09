/**
 * Unit tests for AuthController (register, login, me).
 *
 * Strategy:
 *   - The Prisma client is auto-resolved to the manual mock via moduleNameMapper.
 *   - bcryptjs and jsonwebtoken utilities are mocked so we control hashing / signing.
 *   - Each test creates its own req/res/next triples through the helpers in setup.ts.
 */

import { prisma } from '@zk/database';
import { AuthController } from '../../controllers/auth.controller';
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

// ── Mock the crypto utilities ───────────────────────────────────────────
jest.mock('../../utils/crypto', () => ({
  hashPassword: jest.fn().mockResolvedValue('hashed-password-123'),
  comparePassword: jest.fn(),
  generateApiKey: jest.fn().mockReturnValue('zk_mock-api-key'),
  generateExecutionId: jest.fn().mockReturnValue('exec_mock_123'),
}));

// ── Mock the JWT utilities ──────────────────────────────────────────────
jest.mock('../../utils/jwt', () => ({
  signToken: jest.fn().mockReturnValue('mock-jwt-token'),
  verifyToken: jest.fn(),
  decodeToken: jest.fn(),
}));

const { comparePassword } = require('../../utils/crypto') as {
  comparePassword: jest.Mock;
};

const controller = new AuthController();

// =====================================================================
// register
// =====================================================================
describe('AuthController.register', () => {
  const validBody = {
    email: 'new@example.com',
    password: 'securePass123',
    name: 'New User',
  };

  it('should register a new user and return 201 with user + token', async () => {
    const createdUser = {
      id: 'user-new',
      email: validBody.email,
      name: validBody.name,
      createdAt: new Date(),
    };

    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue(createdUser);

    const req = mockRequest({ body: validBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.register(req, res, next);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: validBody.email },
    });
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: validBody.email,
          passwordHash: 'hashed-password-123',
          name: validBody.name,
        }),
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      user: createdUser,
      token: 'mock-jwt-token',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 400 when email is already registered', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'existing-user',
      email: validBody.email,
    });

    const req = mockRequest({ body: validBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.register(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Email already registered' });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('should call next(error) when an unexpected error occurs', async () => {
    const dbError = new Error('DB connection lost');
    (prisma.user.findUnique as jest.Mock).mockRejectedValue(dbError);

    const req = mockRequest({ body: validBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.register(req, res, next);

    expect(next).toHaveBeenCalledWith(dbError);
  });

  it('should call next with ZodError for invalid body (bad email)', async () => {
    const req = mockRequest({ body: { email: 'not-an-email', password: 'securePass123' } });
    const res = mockResponse();
    const next = mockNext();

    await controller.register(req, res, next);

    // Zod validation throws, which gets caught and forwarded to next()
    expect(next).toHaveBeenCalled();
    const error = next.mock.calls[0][0];
    expect(error.name).toBe('ZodError');
  });
});

// =====================================================================
// login
// =====================================================================
describe('AuthController.login', () => {
  const loginBody = {
    email: 'user@example.com',
    password: 'correctPassword',
  };

  const dbUser = {
    id: 'user-1',
    email: 'user@example.com',
    passwordHash: 'hashed-pw',
    name: 'Test User',
  };

  it('should return user and token on valid credentials', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(dbUser);
    comparePassword.mockResolvedValue(true);

    const req = mockRequest({ body: loginBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.login(req, res, next);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: loginBody.email },
    });
    expect(comparePassword).toHaveBeenCalledWith(loginBody.password, dbUser.passwordHash);
    expect(res.json).toHaveBeenCalledWith({
      user: { id: dbUser.id, email: dbUser.email, name: dbUser.name },
      token: 'mock-jwt-token',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 401 when user is not found', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    const req = mockRequest({ body: loginBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.login(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid credentials' });
  });

  it('should return 401 when password is incorrect', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(dbUser);
    comparePassword.mockResolvedValue(false);

    const req = mockRequest({ body: loginBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.login(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid credentials' });
  });

  it('should call next(error) on unexpected failure', async () => {
    const err = new Error('timeout');
    (prisma.user.findUnique as jest.Mock).mockRejectedValue(err);

    const req = mockRequest({ body: loginBody });
    const res = mockResponse();
    const next = mockNext();

    await controller.login(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// =====================================================================
// me
// =====================================================================
describe('AuthController.me', () => {
  it('should return the current user profile', async () => {
    const profile = {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    (prisma.user.findUnique as jest.Mock).mockResolvedValue(profile);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await controller.me(req, res, next);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    expect(res.json).toHaveBeenCalledWith({ user: profile });
  });

  it('should return 404 when user no longer exists', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await controller.me(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'User not found' });
  });

  it('should call next(error) on database failure', async () => {
    const err = new Error('connection refused');
    (prisma.user.findUnique as jest.Mock).mockRejectedValue(err);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await controller.me(req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});
