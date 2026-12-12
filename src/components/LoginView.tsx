'use client';

import { useState } from 'react';
import type { UserRole } from '@/lib/types';

export default function LoginView() {
  const [role, setRole] = useState<UserRole>('viewer');
  const [passcode, setPasscode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passcode.trim()) {
      setError('请输入访问口令');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim(), role }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || '口令不对，请再试一次');
        setLoading(false);
        return;
      }
      window.location.reload();
    } catch {
      setError('网络开小差了，请稍后再试');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center px-4 py-8 bg-[var(--background)]">
      <div className="w-full max-w-sm mx-auto rounded-3xl p-6 sm:p-8 bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[var(--secondary)] border border-[var(--border)] text-2xl">
            🏠
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)]">Family Nest</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            私密过渡期钱袋子 · 每次进入需输口令
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs text-[var(--muted-foreground)]">选择模式</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('viewer')}
                className={`min-h-[64px] p-3.5 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer ${
                  role === 'viewer'
                    ? 'border-[var(--primary)] bg-[var(--secondary)] ring-1 ring-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--background)] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="text-sm font-semibold text-[var(--foreground)]">我来看</div>
                <div className="text-xs text-[var(--muted-foreground)] mt-0.5">极简一页安心版</div>
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`min-h-[64px] p-3.5 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer ${
                  role === 'admin'
                    ? 'border-[var(--primary)] bg-[var(--secondary)] ring-1 ring-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--background)] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="text-sm font-semibold text-[var(--foreground)]">我来记账</div>
                <div className="text-xs text-[var(--muted-foreground)] mt-0.5">记收支与管理</div>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="passcode" className="block text-xs text-[var(--muted-foreground)]">
              访问口令
            </label>
            <div className="relative">
              <input
                id="passcode"
                type={showPwd ? 'text' : 'password'}
                autoComplete="off"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="输入设置的访问密码"
                className="w-full h-12 pl-4 pr-12 rounded-xl text-base bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? '隐藏密码' : '显示密码'}
                className="absolute right-1 top-1 h-10 w-10 flex items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                {showPwd ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              className="rounded-xl px-3.5 py-2.5 text-xs bg-[var(--secondary)] border border-[var(--border)]"
              style={{ color: 'var(--error)' }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
          >
            {loading ? '正在进入...' : '进入钱袋子'}
          </button>
        </form>
      </div>
    </div>
  );
}
