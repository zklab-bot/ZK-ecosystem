import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const data = req[target];
    const result = schema.safeParse(data);

    if (!result.success) {
      next(result.error);
      return;
    }

    // Replace with parsed (and potentially transformed) data
    if (target === 'body') {
      req.body = result.data;
    }

    next();
  };
}
