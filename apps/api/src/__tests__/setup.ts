/**
 * Global test setup for the ZK Ecosystem API test suite.
 *
 * Sets required environment variables so modules that read process.env at
 * import time (e.g. jwt.ts) do not throw.
 */

process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6379';

// ── Helper: build a mock Express Request ────────────────────────────
export function mockRequest(overrides: Record<string, unknown> = {}): any {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    user: { id: 'user-1', email: 'test@example.com', name: 'Test User' },
    ...overrides,
  };
}

// ── Helper: build a mock Express Response ───────────────────────────
export function mockResponse(): any {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn().mockReturnValue(res);
  return res;
}

// ── Helper: a simple mock next function ─────────────────────────────
export function mockNext(): jest.Mock {
  return jest.fn();
}
