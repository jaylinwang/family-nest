import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  checkRateLimit,
  clearFailedAttempts,
  recordFailedAttempt,
  signSessionToken,
  verifyPasscode,
} from '@/lib/auth';
import type { UserRole } from '@/lib/types';

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `尝试次数过多，请 ${Math.ceil((rate.retryAfterSec || 60) / 60)} 分钟后再试` },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as { passcode?: string; role?: string };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const role: UserRole = body.role === 'admin' ? 'admin' : 'viewer';

    if (!verifyPasscode(passcode)) {
      recordFailedAttempt(ip);
      return NextResponse.json({ error: '口令不对，请再试一次' }, { status: 401 });
    }

    clearFailedAttempts(ip);
    const token = signSessionToken(role);
    const res = NextResponse.json({ ok: true, role });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '登录服务异常';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
