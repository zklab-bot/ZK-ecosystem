import { z } from 'zod';

export const createWorkerSchema = z.object({
  name: z.string().min(2).max(100),
  type: z.enum(['DISCOVERY', 'ENRICHMENT', 'OUTREACH', 'CUSTOM']),
  description: z.string().max(500).optional(),
  config: z
    .object({
      query: z.string().optional(),
      location: z.string().optional(),
      radius: z.number().min(1).max(50000).optional(),
      maxResults: z.number().min(1).max(1000).optional(),
      filters: z.record(z.any()).optional(),
    })
    .optional(),
});

export const updateWorkerSchema = createWorkerSchema.partial();

export const executeWorkerSchema = z.object({
  workerId: z.string().uuid(),
  config: z
    .object({
      query: z.string().min(1),
      location: z.string().min(1),
      radius: z.number().min(1).max(50000).default(5000),
      maxResults: z.number().min(1).max(1000).default(100),
    })
    .optional(),
});

export type CreateWorkerInput = z.infer<typeof createWorkerSchema>;
export type UpdateWorkerInput = z.infer<typeof updateWorkerSchema>;
export type ExecuteWorkerInput = z.infer<typeof executeWorkerSchema>;
