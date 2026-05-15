import jwt from 'jsonwebtoken';
import { type Request, type Response, type NextFunction } from 'express';

export interface AuthRequest extends Request {
  userId?: number;
  username?: string;
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me-for-production';
const TOKEN_EXPIRY = '30d';

export interface JwtPayload {
  userId: number;
  username: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}

export function authMiddleware(req: AuthRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    req.userId = undefined;
    req.username = undefined;
    next();
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    req.userId = undefined;
    req.username = undefined;
    next();
    return;
  }

  const token = parts[1];
  const decoded = verifyToken(token);
  if (decoded) {
    req.userId = decoded.userId;
    req.username = decoded.username;
  }
  next();
}
