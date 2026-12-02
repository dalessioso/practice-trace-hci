import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

type Schemas = { body?: ZodType; params?: ZodType; query?: ZodType };

/**
 * Validates request parts with zod. Parsed (coerced) values replace the originals:
 * `req.body` directly, and params/query on `req.valid` (Express 5 makes req.query read-only).
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (schemas.params) req.params = schemas.params.parse(req.params) as Request['params'];
    if (schemas.query) req.valid = { ...req.valid, query: schemas.query.parse(req.query) };
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    next();
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      valid?: { query?: unknown };
    }
  }
}
