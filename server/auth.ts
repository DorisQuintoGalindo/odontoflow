import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { AuthUser, WorkspaceRole } from '../src/types/clinic';

// Clave de firma en memoria si JWT_SECRET no está definido en variables de entorno
const RUNTIME_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : RUNTIME_JWT_SECRET;
}

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, 10);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(plainText, hash);
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      dni: user.dni,
      nombre: user.nombre,
      rol: user.rol,
      especialidad: user.especialidad,
      correo: user.correo,
      telefono: user.telefono || null,
    },
    getJwtSecret(),
    { expiresIn: '8h' }
  );
}

export function verifyAuthToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
    if (!decoded || typeof decoded.sub !== 'number' || typeof decoded.dni !== 'string') {
      return null;
    }
    const rol = decoded.rol;
    if (rol !== 'paciente' && rol !== 'recepcionista' && rol !== 'odontologo') {
      return null;
    }
    return {
      id: decoded.sub,
      dni: decoded.dni,
      nombre: String(decoded.nombre || ''),
      rol,
      especialidad: typeof decoded.especialidad === 'string' ? decoded.especialidad : null,
      correo: String(decoded.correo || ''),
      telefono: typeof decoded.telefono === 'string' ? decoded.telefono : null,
    };
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión requerida. Inicia sesión con tu DNI y contraseña.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifyAuthToken(token);
  if (!user) {
    res.status(401).json({ error: 'Tu sesión expiró o es inválida. Inicia sesión nuevamente.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireRole(...allowedRoles: WorkspaceRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'No autenticado.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.rol)) {
      res.status(403).json({
        error: 'No tienes permisos para acceder a este módulo clínico.',
      });
      return;
    }
    next();
  };
}
