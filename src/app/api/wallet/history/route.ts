import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { listWalletHistory, restoreWalletSnapshot } from '@/lib/storage';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  const history = await listWalletHistory();
  return NextResponse.json({
    history: history.map((h) => ({
      id: h.id,
      savedAt: h.savedAt,
      savedBy: h.savedBy,
      summary: h.summary,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (session.role !== 'admin') {
    return NextResponse.json({ error: '仅记账模式支持恢复历史版本' }, { status: 403 });
  }
  const body = (await request.json()) as { snapshotId?: string };
  if (!body.snapshotId) {
    return NextResponse.json({ error: '缺少 snapshotId' }, { status: 400 });
  }
  const restored = await restoreWalletSnapshot(body.snapshotId, session.role);
  if (!restored) {
    return NextResponse.json({ error: '未找到该历史版本' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: restored });
}
