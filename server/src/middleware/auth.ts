import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { sendError } from '../utils/apiResponse';

export const ADMIN_COOKIE_NAME = 'admin_token';

export interface AdminTokenPayload {
  userId: string;
  email: string;
  role: 'admin';
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

function getJwtSecret(): string {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET is not configured in environment variables');
  }
  return env.jwtSecret;
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  if (!token) {
    sendError(res, 'Authentication required', 401);
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AdminTokenPayload;
    if (decoded.role !== 'admin') {
      sendError(res, 'Forbidden', 403);
      return;
    }
    req.admin = decoded;
    next();
  } catch {
    sendError(res, 'Invalid or expired session', 401);
  }
}
