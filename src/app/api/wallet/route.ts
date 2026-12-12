import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { getStorageMode, loadWalletData, saveWalletData } from '@/lib/storage';
import type { WalletData } from '@/lib/types';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  const data = await loadWalletData();
  return NextResponse.json({
    data,
    role: session.role,
    storageMode: getStorageMode(),
  });
}

export async function PUT(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (session.role !== 'admin') {
    return NextResponse.json({ error: '当前为只读模式，请切换记账模式后编辑' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { data?: WalletData; summary?: string };
    if (!body.data || typeof body.data !== 'object') {
      return NextResponse.json({ error: '数据格式不正确' }, { status: 400 });
    }
    const saved = await saveWalletData(body.data, session.role, body.summary || '更新账本');
    return NextResponse.json({ ok: true, data: saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '保存失败';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
