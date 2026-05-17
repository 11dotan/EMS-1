import { Request, Response, NextFunction, RequestHandler } from 'express';

type AsyncFn<T extends Request = Request> = (
  req: T,
  res: Response,
  next: NextFunction
) => Promise<void>;

/**
 * Wraps an async route handler so thrown errors automatically reach
 * the global error middleware instead of crashing the process.
 *
 * Usage:
 *   export const getEmployees = asyncHandler<AuthRequest>(async (req, res) => {
 *     const data = await ...;
 *     res.json(data);
 *   });
 */
export const asyncHandler = <T extends Request = Request>(fn: AsyncFn<T>): RequestHandler =>
  (req, res, next) => {
    (fn as AsyncFn)(req, res, next).catch(next);
  };
