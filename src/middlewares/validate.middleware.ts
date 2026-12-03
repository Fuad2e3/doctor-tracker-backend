import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { AppError } from '../utils/AppError';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formatted: Record<string, string[]> = {};
        for (const issue of error.issues) {
          const path = issue.path.join('.') || 'general';
          if (!formatted[path]) formatted[path] = [];
          formatted[path].push(issue.message);
        }
        next(new AppError('Validation failed', 400, formatted));
        return;
      }
      next(error);
    }
  };
}
