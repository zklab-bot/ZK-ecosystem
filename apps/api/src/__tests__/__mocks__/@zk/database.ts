/**
 * Manual mock for @zk/database package.
 *
 * Every Prisma model delegate (user, worker, execution, lead) is stubbed
 * with jest.fn() so individual tests can configure return values via
 * mockResolvedValue / mockResolvedValueOnce.
 */

export const ExecutionStatus = {
  QUEUED: 'QUEUED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export const LeadStatus = {
  NEW: 'NEW',
  DISCOVERED: 'DISCOVERED',
  DOSSIER_GENERATED: 'DOSSIER_GENERATED',
  MATERIALS_READY: 'MATERIALS_READY',
  EMAIL_SENT: 'EMAIL_SENT',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  CONVERTED: 'CONVERTED',
  REJECTED: 'REJECTED',
  FAILED: 'FAILED',
} as const;

export const WorkerType = {
  DISCOVERY: 'DISCOVERY',
  ENRICHMENT: 'ENRICHMENT',
  OUTREACH: 'OUTREACH',
  CUSTOM: 'CUSTOM',
} as const;

export const MaterialType = {
  PROPOSAL: 'PROPOSAL',
  WEBSITE: 'WEBSITE',
  DOSSIER_PDF: 'DOSSIER_PDF',
} as const;

// Prisma namespace stub – provides InputJsonValue type compatibility
export const Prisma = {
  InputJsonValue: undefined,
};

export type InputJsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: InputJsonValue }
  | InputJsonValue[];

function createModelMock() {
  return {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    upsert: jest.fn(),
    deleteMany: jest.fn(),
    updateMany: jest.fn(),
    aggregate: jest.fn(),
    groupBy: jest.fn(),
  };
}

export const prisma = {
  user: createModelMock(),
  worker: createModelMock(),
  execution: createModelMock(),
  lead: createModelMock(),
  dossier: createModelMock(),
  material: createModelMock(),
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  $transaction: jest.fn(),
};

export class PrismaClient {}
