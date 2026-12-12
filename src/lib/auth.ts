import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { UserRole } from './types';

export const SESSION_COOKIE_NAME = 'family_nest_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 30; // 单次会话 30 分钟过期

interface SessionPayload {
  role: UserRole;
  exp: number;
}

/**
 * 是否开启口令保护：
 * - 配置了 FAMILY_PASSCODE -> 开启口令保护（适合部署到公网自用）
 * - 未配置 -> 免密模式（适合纯本地试用 / 在线 Demo）
 */
export function isAuthEnabled(): boolean {
  return Boolean(process.env.FAMILY_PASSCODE?.trim());
}

function getPasscode(): string {
  return process.env.FAMILY_PASSCODE?.trim() || '';
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  // 若用户仅配置了 FAMILY_PASSCODE 而漏配 SESSION_SECRET，用派生密钥兜底避免直接 500
  return crypto
    .createHash('sha256')
    .update(`family-nest-fallback:${getPasscode()}`)
    .digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPasscode(input: string): boolean {
  if (!isAuthEnabled()) return true;
  const trimmed = input.trim();
  if (!trimmed) return false;
  return safeEqual(trimmed, getPasscode());
}

export function signSessionToken(role: UserRole): string {
  const payload: SessionPayload = {
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    if (!safeEqual(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (payload.role !== 'admin' && payload.role !== 'viewer') return null;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  if (!isAuthEnabled()) {
    return { role: 'admin', exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS };
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

// 简单内存防爆破限流
const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const rec = failedAttempts.get(ip);
  if (!rec || rec.resetAt <= now) return { allowed: true };
  if (rec.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const rec = failedAttempts.get(ip);
  if (!rec || rec.resetAt <= now) {
    failedAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

export function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}
