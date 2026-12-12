'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDefaultFixedExpensesForMonth,
  calcWalletMetrics,
  fmtWan,
  fmtYearsMonths,
  fmtYuan,
  formatYearMonthCN,
  getCurrentYearMonth,
  getEffectiveMonthExpenses,
  getIncomeMonth,
  makeSummaryBrief,
  shiftYearMonth,
} from '@/lib/calc';
import { createDemoPreset, normalizeWalletData } from '@/lib/default-data';
import type {
  ExpenseCategory,
  ExpenseRecord,
  IncomeCategory,
  IncomeRecord,
  LedgerMode,
  StorageMode,
  UserRole,
  WalletData,
} from '@/lib/types';
import OnboardingModal from './OnboardingModal';

interface NestAppProps {
  initialData: WalletData;
  role: UserRole;
  storageMode: StorageMode;
  authEnabled: boolean;
  isDemoMode?: boolean;
}

interface HistoryItem {
  id: string;
  savedAt: string;
  savedBy: UserRole;
  summary: string;
  data?: WalletData;
}

const BROWSER_DATA_KEY = 'family-nest:wallet:current:v2';
const BROWSER_HISTORY_KEY = 'family-nest:wallet:history:v2';

const FAMILY_INCOME_CATEGORIES: IncomeCategory[] = [
  '接小活 / 自由职业',
  '做产品 / 咨询收入',
  '补贴 / 失业金',
  '存款理财利息',
  '伴侣 / 家人收入',
  '资产变现',
];

const SOLO_INCOME_CATEGORIES: IncomeCategory[] = [
  '接小活 / 自由职业',
  '做产品 / 咨询收入',
  '补贴 / 失业金',
  '存款理财利息',
  '资产变现',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  '日常吃穿',
  '家人 / 育儿',
  '交通出行',
  '保险医疗',
  '人情礼物',
  '固定账单',
  '其他花销',
];

const QUICK_EXPENSE_AMOUNTS = [100, 300, 500, 1000];
const QUICK_INCOME_AMOUNTS = [500, 2000, 5000, 10000];

export default function NestApp({
  initialData,
  role,
  storageMode,
  authEnabled,
  isDemoMode = false,
}: NestAppProps) {
  const [data, setData] = useState<WalletData>(initialData);
  const [hydrated, setHydrated] = useState(storageMode !== 'browser');
  const [tab, setTab] = useState<'home' | 'money' | 'wallet'>('home');
  const [moneySubTab, setMoneySubTab] = useState<'expense' | 'income' | 'months'>('expense');
  const [simpleMode, setSimpleMode] = useState(role === 'viewer');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [dismissBrowserTip, setDismissBrowserTip] = useState(false);

  const currentRealMonth = useMemo(() => getCurrentYearMonth(), []);
  const [activeMonth, setActiveMonth] = useState<string>(() => getCurrentYearMonth());

  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toast, setToast] = useState<string | null>(null);

  // 统一底部抽屉：记一笔（花销 / 收入）
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryKind, setEntryKind] = useState<'expense' | 'income'>('expense');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryName, setEntryName] = useState('');
  const [entryExpCat, setEntryExpCat] = useState<ExpenseCategory>('日常吃穿');
  const [entryIncCat, setEntryIncCat] = useState<IncomeCategory>('接小活 / 自由职业');
  const [entryNote, setEntryNote] = useState('');

  // 历史版本弹窗
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isBrowserMode = storageMode === 'browser';
  const isFamily = data.mode === 'family';
  const incomeCategories = isFamily ? FAMILY_INCOME_CATEGORIES : SOLO_INCOME_CATEGORIES;

  // 纯浏览器模式：首次加载从 LocalStorage 恢复
  useEffect(() => {
    if (!isBrowserMode) {
      if (role === 'admin' && !initialData.onboardingDone) {
        setShowOnboarding(true);
      }
      return;
    }
    try {
      const raw = window.localStorage.getItem(BROWSER_DATA_KEY);
      if (raw) {
        const parsed = normalizeWalletData(JSON.parse(raw));
        setData(parsed);
        if (!isDemoMode && role === 'admin' && !parsed.onboardingDone) {
          setShowOnboarding(true);
        }
      } else if (!isDemoMode && role === 'admin' && !initialData.onboardingDone) {
        setShowOnboarding(true);
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }
  }, [isBrowserMode, isDemoMode, initialData.onboardingDone, role]);

  const metrics = useMemo(() => calcWalletMetrics(data, activeMonth), [data, activeMonth]);
  const activeMonthExp = useMemo(
    () => getEffectiveMonthExpenses(data, activeMonth),
    [data, activeMonth]
  );
  const activeMonthIncomes = useMemo(
    () =>
      data.incomes
        .filter((i) => getIncomeMonth(i) === activeMonth)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [data.incomes, activeMonth]
  );

  const canGoNextMonth = activeMonth < currentRealMonth;
  const canGoPrevMonth = activeMonth > metrics.startMonth;

  useEffect(() => {
    if (activeMonth > currentRealMonth) {
      setActiveMonth(currentRealMonth);
    }
  }, [activeMonth, currentRealMonth]);

  useEffect(() => {
    if (entryModalOpen || historyOpen || showOnboarding) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [entryModalOpen, historyOpen, showOnboarding]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const persistNow = useCallback(
    async (next: WalletData, summary: string) => {
      if (role !== 'admin') return;
      if (isBrowserMode) {
        try {
          const prevRaw = window.localStorage.getItem(BROWSER_DATA_KEY);
          if (prevRaw) {
            const histRaw = window.localStorage.getItem(BROWSER_HISTORY_KEY);
            const hist: HistoryItem[] = histRaw ? (JSON.parse(histRaw) as HistoryItem[]) : [];
            const snap: HistoryItem = {
              id: 'snap_' + Date.now(),
              savedAt: new Date().toISOString(),
              savedBy: role,
              summary,
              data: normalizeWalletData(JSON.parse(prevRaw)),
            };
            window.localStorage.setItem(
              BROWSER_HISTORY_KEY,
              JSON.stringify([snap, ...hist].slice(0, 20))
            );
          }
          window.localStorage.setItem(BROWSER_DATA_KEY, JSON.stringify(next));
          setSyncState('saved');
          setTimeout(() => setSyncState((s) => (s === 'saved' ? 'idle' : s)), 1200);
        } catch {
          setSyncState('error');
          showToast('浏览器本地保存失败');
        }
        return;
      }

      setSyncState('saving');
      try {
        const res = await fetch('/api/wallet', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: next, summary }),
        });
        if (!res.ok) throw new Error('保存失败');
        setSyncState('saved');
        setTimeout(() => setSyncState((s) => (s === 'saved' ? 'idle' : s)), 1500);
      } catch {
        setSyncState('error');
        showToast('同步失败，请检查网络或重新登录');
      }
    },
    [isBrowserMode, role, showToast]
  );

  const updateData = useCallback(
    (updater: (prev: WalletData) => WalletData, summary: string, immediate = false) => {
      if (role !== 'admin') return;
      setData((prev) => {
        const next: WalletData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
          updatedBy: role,
        };
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        if (immediate) {
          void persistNow(next, summary);
        } else {
          setSyncState('saving');
          saveTimerRef.current = setTimeout(() => {
            void persistNow(next, summary);
          }, 500);
        }
        return next;
      });
    },
    [persistNow, role]
  );

  const switchTab = useCallback((nextTab: 'home' | 'money' | 'wallet') => {
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openEntryModal = useCallback(
    (kind: 'expense' | 'income', targetMonth?: string) => {
      const m = targetMonth || activeMonth;
      if (m < metrics.startMonth) {
        showToast(`账本从 ${metrics.startDate} 起记录`);
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const defaultDate = today.startsWith(m) ? today : `${m}-15`;
      setEntryKind(kind);
      setEntryAmount('');
      setEntryName('');
      setEntryNote('');
      setEntryDate(defaultDate);
      setEntryModalOpen(true);
    },
    [activeMonth, metrics.startDate, metrics.startMonth, showToast]
  );

  const mutateMonthExpenses = useCallback(
    (
      ym: string,
      mutator: (currentExpenses: ExpenseRecord[], currentNote: string) => {
        expenses: ExpenseRecord[];
        note?: string;
      },
      summary: string,
      immediate = false
    ) => {
      updateData(
        (prev) => {
          const existing = prev.monthlyLedgers?.[ym];
          const baseList = existing
            ? existing.expenses
            : buildDefaultFixedExpensesForMonth(prev, ym);
          const baseNote = existing?.note || '';
          const res = mutator(baseList, baseNote);
          return {
            ...prev,
            monthlyLedgers: {
              ...(prev.monthlyLedgers || {}),
              [ym]: {
                month: ym,
                expenses: res.expenses,
                note: res.note !== undefined ? res.note : baseNote,
                savedAt: new Date().toISOString(),
              },
            },
          };
        },
        summary,
        immediate
      );
    },
    [updateData]
  );

  function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(entryAmount);
    if (!amount || amount <= 0) {
      showToast('请输入正确的金额');
      return;
    }
    const targetMonth = entryDate.slice(0, 7) || activeMonth;
    if (targetMonth > currentRealMonth) {
      showToast('不能记到未来的月份');
      return;
    }
    if (targetMonth < metrics.startMonth) {
      showToast(`开始记录日期为 ${metrics.startDate}，之前的月份无需录入`);
      return;
    }

    if (entryKind === 'expense') {
      const name = entryName.trim() || entryExpCat;
      const newExp: ExpenseRecord = {
        id: 'exp_' + Date.now(),
        month: targetMonth,
        date: entryDate,
        name,
        category: entryExpCat,
        amount,
        isFixed: entryExpCat === '固定账单',
        note: entryNote.trim() || undefined,
      };
      mutateMonthExpenses(
        targetMonth,
        (list) => ({ expenses: [newExp, ...list] }),
        `记了一笔花销 ${fmtYuan(amount)}（${name}）`,
        true
      );
      setActiveMonth(targetMonth);
      setEntryModalOpen(false);
      showToast(`✓ 已记入 ${formatYearMonthCN(targetMonth)} 花销 ${fmtYuan(amount)}`);
    } else {
      const rec: IncomeRecord = {
        id: 'inc_' + Date.now(),
        month: targetMonth,
        date: entryDate,
        amount,
        category: entryIncCat,
        note: entryNote.trim(),
      };
      updateData(
        (prev) => ({
          ...prev,
          incomes: [rec, ...prev.incomes],
        }),
        `记了一笔收入 ${fmtYuan(amount)}（${entryIncCat}）`,
        true
      );
      setActiveMonth(targetMonth);
      setEntryModalOpen(false);
      showToast(`✓ 已记入 ${formatYearMonthCN(targetMonth)} 新收入 ${fmtYuan(amount)}`);
    }
  }

  function handleDeleteExpense(ym: string, exp: ExpenseRecord) {
    mutateMonthExpenses(
      ym,
      (list) => ({ expenses: list.filter((x) => x.id !== exp.id) }),
      `删除 ${ym} 花销：${exp.name}`,
      true
    );
    showToast('已删除该笔花销');
  }

  function handleEditExpenseAmount(ym: string, id: string, amount: number) {
    mutateMonthExpenses(
      ym,
      (list) => ({
        expenses: list.map((x) => (x.id === id ? { ...x, amount: Math.max(0, amount) } : x)),
      }),
      `调整 ${ym} 花销金额`,
      false
    );
  }

  function handleSaveCurrentMonthLedger() {
    mutateMonthExpenses(
      activeMonth,
      (list, note) => ({ expenses: list, note }),
      `确认保存 ${activeMonth} 账单`,
      true
    );
    showToast(`✓ 已保存 ${formatYearMonthCN(activeMonth)} 账单`);
  }

  function handleResetMonthToFixedDefaults() {
    mutateMonthExpenses(
      activeMonth,
      (_, note) => ({
        expenses: buildDefaultFixedExpensesForMonth(data, activeMonth),
        note,
      }),
      `重置 ${activeMonth} 为默认固定账单`,
      true
    );
    showToast(`已重置为默认固定账单（${data.fixedBills.length} 项）`);
  }

  function handleDeleteIncome(id: string) {
    updateData(
      (prev) => ({ ...prev, incomes: prev.incomes.filter((i) => i.id !== id) }),
      '删除一笔收入记录',
      true
    );
    showToast('已删除该笔收入');
  }

  function handleCopyBrief() {
    const text = makeSummaryBrief(data, metrics, activeMonth);
    navigator.clipboard
      ?.writeText(text)
      .then(() => showToast('✓ 已复制安心简报，可直接粘贴发送'))
      .catch(() => showToast('复制失败，请手动截图'));
  }

  async function openHistory() {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      if (isBrowserMode) {
        const raw = window.localStorage.getItem(BROWSER_HISTORY_KEY);
        setHistoryList(raw ? (JSON.parse(raw) as HistoryItem[]) : []);
      } else {
        const res = await fetch('/api/wallet/history');
        const json = (await res.json()) as { history?: HistoryItem[] };
        setHistoryList(json.history || []);
      }
    } catch {
      showToast('读取历史版本失败');
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleRestoreSnapshot(snap: HistoryItem) {
    try {
      if (isBrowserMode) {
        if (!snap.data) return;
        const normalized = normalizeWalletData(snap.data, true);
        setData(normalized);
        window.localStorage.setItem(BROWSER_DATA_KEY, JSON.stringify(normalized));
        setHistoryOpen(false);
        showToast('✓ 已恢复到该历史版本');
        return;
      }
      const res = await fetch('/api/wallet/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotId: snap.id }),
      });
      const json = (await res.json()) as { ok?: boolean; data?: WalletData; error?: string };
      if (!res.ok || !json.data) {
        showToast(json.error || '恢复失败');
        return;
      }
      setData(normalizeWalletData(json.data, true));
      setHistoryOpen(false);
      showToast('✓ 已恢复到该历史版本');
    } catch {
      showToast('恢复失败，请重试');
    }
  }

  function handleExportJSON() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `family-nest-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✓ 已下载 JSON 备份');
  }

  function handleImportJSON(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = normalizeWalletData(parsed, true);
        updateData(() => normalized, '导入 JSON 配置/备份', true);
        setShowOnboarding(false);
        showToast('✓ 已导入配置并生效');
      } catch {
        showToast('无法解析该 JSON 文件，请检查格式');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function applyDemoPreset(nextMode: LedgerMode) {
    const preset = createDemoPreset(nextMode);
    if (isBrowserMode) {
      window.localStorage.removeItem(BROWSER_HISTORY_KEY);
      window.localStorage.setItem(BROWSER_DATA_KEY, JSON.stringify(preset));
    }
    setData(preset);
    setActiveMonth(currentRealMonth);
    showToast(
      nextMode === 'family' ? '✓ 已载入「家庭有贷」演示账本' : '✓ 已载入「个人独行」演示账本'
    );
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  }

  const remainDebtY = Math.floor(metrics.remainDebtMonths / 12);
  const remainDebtM = metrics.remainDebtMonths % 12;

  const simEquityPool = data.equity.enabled && data.sim.includeEquity ? metrics.equityAfterTax : 0;
  const simSubsidyBonus =
    data.subsidy.enabled && data.sim.includeSubsidy ? metrics.subsidyTotal : 0;
  const simUsablePool = metrics.cashForLiving + simEquityPool + simSubsidyBonus;
  const simNetNeed = Math.max(0, data.sim.monthlySpend - data.sim.monthlyEarn);
  const simMonths = simNetNeed === 0 ? 999 : simUsablePool / simNetNeed;
  const simPromiseMonths = data.promise.enabled ? Math.max(1, data.promise.totalMonths) : 12;
  const simRemainAtPromise = Math.max(
    0,
    data.buckets.emergencyMoney + simUsablePool - simPromiseMonths * simNetNeed
  );
  const simCoverDebt = !data.debt.enabled || simMonths >= metrics.remainDebtMonths;

  const incomePreviewDays =
    entryKind === 'income' && Number(entryAmount || 0) > 0
      ? ((Number(entryAmount) / Math.max(1, metrics.activeMonthSpend)) * 30).toFixed(1)
      : null;

  const syncDotColor =
    syncState === 'saving'
      ? 'var(--warning)'
      : syncState === 'error'
        ? 'var(--error)'
        : 'var(--success)';

  const storageLabel =
    storageMode === 'upstash' || storageMode === 'redis'
      ? '云端同步'
      : storageMode === 'file'
        ? '服务端文件'
        : '浏览器本地';

  if (!hydrated) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--background)] text-xs text-[var(--muted-foreground)]">
        正在载入钱袋子...
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)]">
      {/* 56px 吸顶顶栏 */}
      <header className="sticky top-0 z-30 h-14 bg-[var(--card)]/90 backdrop-blur-md border-b border-[var(--border)]">
        <div className="max-w-3xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              {data.familyName}
            </h1>
            {role === 'admin' && (
              <span
                className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] shrink-0"
                title={storageLabel}
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ background: syncDotColor }}
                />
                <span className="hidden sm:inline">
                  {syncState === 'saving'
                    ? '保存中'
                    : syncState === 'error'
                      ? '同步异常'
                      : storageLabel}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!simpleMode && (
              <nav className="hidden sm:flex items-center gap-1 bg-[var(--secondary)] p-1 rounded-xl">
                {(
                  [
                    ['home', '首页'],
                    ['money', '花销与收入'],
                    ['wallet', '钱袋与设置'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => switchTab(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      tab === key
                        ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </nav>
            )}

            {role === 'admin' && !simpleMode && (
              <button
                type="button"
                onClick={() => openEntryModal('expense')}
                className="hidden sm:inline-flex items-center gap-1 h-9 px-3.5 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
              >
                + 记一笔
              </button>
            )}

            {role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setSimpleMode((v) => !v);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                className="h-9 px-3 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] cursor-pointer"
                title="切换极简一页视图与完整记账视图"
              >
                {simpleMode ? '切回记账' : isFamily ? '伴侣视角' : '极简视图'}
              </button>
            )}

            {authEnabled && (
              <button
                type="button"
                onClick={handleLogout}
                className="h-9 px-3 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] active:scale-95 transition-transform cursor-pointer"
              >
                切换账号
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        className={`max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5 ${
          !simpleMode ? 'pb-28 sm:pb-12' : 'pb-12'
        }`}
      >
        {/* 在线演示站 / 纯浏览器模式提示条 */}
        {(isDemoMode || (isBrowserMode && !dismissBrowserTip)) && !simpleMode && (
          <div className="rounded-2xl px-4 py-3 bg-[var(--card)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="text-[var(--muted-foreground)] leading-relaxed">
              {isDemoMode ? (
                <>
                  <strong className="text-[var(--foreground)]">在线演示站</strong> · 所有修改仅存在你自己的浏览器里，互不干扰。
                </>
              ) : (
                <>
                  当前为 <strong className="text-[var(--foreground)]">浏览器本地模式</strong>（数据仅存本机，可随时导出 JSON 或接入云端同步）。
                </>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-1.5 shrink-0">
              {isDemoMode && (
                <>
                  <button
                    type="button"
                    onClick={() => applyDemoPreset('family')}
                    className={`h-8 px-2.5 rounded-lg font-medium border cursor-pointer ${
                      data.mode === 'family'
                        ? 'border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)]'
                    }`}
                  >
                    家庭示例
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDemoPreset('solo')}
                    className={`h-8 px-2.5 rounded-lg font-medium border cursor-pointer ${
                      data.mode === 'solo'
                        ? 'border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)]'
                    }`}
                  >
                    个人示例
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDemoPreset(data.mode)}
                    className="h-8 px-2.5 rounded-lg font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
                  >
                    重置
                  </button>
                  <a
                    href="https://github.com/jaylinwang/family-nest"
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-2.5 rounded-lg font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] inline-flex items-center"
                  >
                    部署我的
                  </a>
                </>
              )}
              {!isDemoMode && (
                <button
                  type="button"
                  onClick={() => setDismissBrowserTip(true)}
                  className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] px-1.5 py-1 cursor-pointer"
                  aria-label="关闭提示"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== Tab 1: 首页（一页安心版） ==================== */}
        {(simpleMode || tab === 'home') && (
          <>
            {/* 卡片 1：当前底气 */}
            <section className="rounded-3xl p-5 sm:p-7 bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    不动 {fmtWan(data.buckets.emergencyMoney)} 应急备用金，{isFamily ? '家里的钱' : '手头的钱'}稳稳够花
                  </span>
                  <div
                    className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-2 num"
                    style={{ color: 'var(--success)' }}
                  >
                    {fmtYearsMonths(metrics.monthsWithEquity)}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-2 leading-relaxed">
                    按平时每月花 <strong className="text-[var(--foreground)] num">{fmtWan(metrics.baseMonthlySpend)}</strong> 算，就算一分不挣也能稳稳花到{' '}
                    <strong className="text-[var(--foreground)]">{metrics.endDateText}</strong>。
                  </p>
                </div>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
                  style={{
                    background: metrics.emergencySafe
                      ? 'rgba(22,163,74,0.12)'
                      : 'rgba(217,119,6,0.14)',
                    color: metrics.emergencySafe ? 'var(--success)' : 'var(--warning)',
                  }}
                >
                  {metrics.emergencySafe ? '✓ 安心充足' : '留意备用金'}
                </span>
              </div>

              {/* 资产 vs 负债汇总 */}
              <div
                className={`grid ${data.debt.enabled ? 'grid-cols-3' : 'grid-cols-2'} gap-2 sm:gap-3 p-3 sm:p-3.5 rounded-2xl bg-[var(--secondary)]`}
              >
                <div>
                  <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">当前可用资产</div>
                  <div className="text-base sm:text-lg font-bold num mt-0.5 text-[var(--foreground)]">
                    {fmtWan(metrics.grandTotal)}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)] mt-0.5">
                    {data.equity.enabled ? '现钱 + 税后资产' : '全部现金存款'}
                  </div>
                </div>

                {data.debt.enabled && (
                  <div className="border-l border-[var(--border)] pl-2.5 sm:pl-3">
                    <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">
                      {data.debt.label}负债
                    </div>
                    <div className="text-base sm:text-lg font-bold num mt-0.5" style={{ color: 'var(--warning)' }}>
                      {fmtWan(metrics.debtBalance)}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)] mt-0.5">
                      月供 {fmtWan(data.debt.monthly)}
                    </div>
                  </div>
                )}

                <div className="border-l border-[var(--border)] pl-2.5 sm:pl-3">
                  <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">
                    {data.debt.enabled ? '金融净资产' : '应急备用金'}
                  </div>
                  <div
                    className="text-base sm:text-lg font-bold num mt-0.5"
                    style={{
                      color: data.debt.enabled
                        ? metrics.netFinancialAssets >= 0
                          ? 'var(--success)'
                          : 'var(--error)'
                        : 'var(--success)',
                    }}
                  >
                    {data.debt.enabled
                      ? `${metrics.netFinancialAssets >= 0 ? '+' : ''}${fmtWan(metrics.netFinancialAssets)}`
                      : fmtWan(data.buckets.emergencyMoney)}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)] mt-0.5">
                    {data.debt.enabled ? '不含不动产' : '专款留底不动'}
                  </div>
                </div>
              </div>

              {/* 3 个核心资产桶 */}
              <div
                className={`grid grid-cols-1 ${data.equity.enabled ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}
              >
                <div className="rounded-2xl p-3.5 bg-[var(--background)] border border-[var(--border)] flex sm:block items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[var(--muted-foreground)]">🛡️ 应急备用金</div>
                    <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">专款留底，绝不动用</div>
                  </div>
                  <div className="text-lg sm:text-xl font-bold num sm:mt-1.5" style={{ color: 'var(--success)' }}>
                    {fmtWan(data.buckets.emergencyMoney)}
                  </div>
                </div>

                <div className="rounded-2xl p-3.5 bg-[var(--background)] border border-[var(--border)] flex sm:block items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[var(--muted-foreground)]">💳 日常可花现钱</div>
                    <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                      单靠现钱够花 {fmtYearsMonths(metrics.monthsCashOnly)}
                    </div>
                  </div>
                  <div className="text-lg sm:text-xl font-bold num sm:mt-1.5">
                    {fmtWan(metrics.cashForLiving)}
                  </div>
                </div>

                {data.equity.enabled && (
                  <div className="rounded-2xl p-3.5 bg-[var(--background)] border border-[var(--border)] flex sm:block items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-[var(--muted-foreground)]">📈 {data.equity.label}</div>
                      <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                        税前 {fmtWan(data.equity.preTax)}（按 {Math.round(data.equity.afterTaxRate * 100)}% 算）
                      </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold num sm:mt-1.5">
                      {fmtWan(metrics.equityAfterTax)}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 卡片 2：本月花销与新挣进度 */}
            <section className="rounded-3xl p-5 sm:p-6 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold">
                    {formatYearMonthCN(activeMonth)} · 进出账
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    {metrics.isBeforeStart
                      ? `记账起点：${metrics.startDate}（本月尚未开始记账）`
                      : metrics.activeMonthRecorded
                        ? `已记录 ${metrics.activeMonthExpenseCount} 笔花销 · ${activeMonthIncomes.length} 笔新收入`
                        : '暂按默认月预算估算'}
                  </p>
                </div>
                {!simpleMode && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!canGoPrevMonth}
                      onClick={() => setActiveMonth((m) => shiftYearMonth(m, -1))}
                      className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      aria-label="上个月"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      disabled={!canGoNextMonth}
                      onClick={() => setActiveMonth((m) => shiftYearMonth(m, 1))}
                      className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      aria-label="下个月"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl p-3 sm:p-4 bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">本月花销</div>
                  <div className="text-base sm:text-xl font-bold num mt-1">
                    {metrics.activeMonthSpend === 0 ? '¥0' : fmtWan(metrics.activeMonthSpend)}
                  </div>
                </div>
                <div className="rounded-2xl p-3 sm:p-4 bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">本月新挣</div>
                  <div className="text-base sm:text-xl font-bold num mt-1" style={{ color: 'var(--success)' }}>
                    +{fmtYuan(metrics.earnedInMonth)}
                  </div>
                </div>
                <div className="rounded-2xl p-3 sm:p-4 bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] sm:text-xs text-[var(--muted-foreground)]">动用存款</div>
                  <div className="text-base sm:text-xl font-bold num mt-1">
                    {metrics.netUsedInMonth === 0 ? '¥0' : fmtWan(metrics.netUsedInMonth)}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl p-3.5 bg-[var(--secondary)] text-xs text-[var(--secondary-foreground)] leading-relaxed">
                {metrics.isBeforeStart ? (
                  <>
                    正式记账从 <strong className="num">{metrics.startDate}</strong> 开始，之前的月份默认不计入花销和收入。
                  </>
                ) : metrics.earnedInMonth > 0 ? (
                  <>
                    🎉 本月新挣的钱多顶了 <strong className="num">{metrics.extraDaysInMonth.toFixed(1)} 天</strong> 生活费，累计已挣回{' '}
                    <strong className="num">{fmtYuan(metrics.earnedAllTime)}</strong>。
                  </>
                ) : (
                  <>
                    本月暂未录入新收入，累计已挣回 <strong className="num">{fmtYuan(metrics.earnedAllTime)}</strong>。每一笔新收入都会让手里的钱多撑几天。
                  </>
                )}
              </div>

              {!simpleMode && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {role === 'admin' && !metrics.isBeforeStart ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEntryModal('expense')}
                        className="h-11 rounded-2xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        + 记一笔花销
                      </button>
                      <button
                        type="button"
                        onClick={() => openEntryModal('income')}
                        className="h-11 rounded-2xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        + 记一笔收入
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchTab('money')}
                      className="col-span-2 h-11 rounded-2xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
                    >
                      查看明细账本 →
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* 卡片 3：可选定制模块（过渡期约定 / 负债进度） */}
            {data.promise.enabled || data.debt.enabled ? (
              <section className="rounded-3xl p-5 sm:p-6 bg-[var(--card)] border border-[var(--border)] space-y-4">
                <h2 className="text-base font-semibold">
                  {data.promise.enabled && data.debt.enabled
                    ? `${data.promise.title || (isFamily ? '咱俩的约定' : '过渡期约定')}与${data.debt.label}`
                    : data.promise.enabled
                      ? data.promise.title || (isFamily ? '咱俩的过渡期约定' : '给自己的过渡期约定')
                      : `${data.debt.label}进度`}
                </h2>

                {data.promise.enabled && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {data.promise.title || `${data.promise.totalMonths} 个月过渡期约定`}
                      </span>
                      <span className="num text-[var(--muted-foreground)]">
                        第 {data.promise.currentMonth} / {data.promise.totalMonths} 个月
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[var(--secondary)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (data.promise.currentMonth / Math.max(1, data.promise.totalMonths)) * 100)}%`,
                          background: 'var(--primary)',
                        }}
                      />
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                      到 <strong className="text-[var(--foreground)]">{metrics.promiseEndText}</strong>
                      {data.promise.targetCoverMaxPct > 0 ? (
                        <>
                          ，目标覆盖日常开销的 {data.promise.targetCoverMinPct}%～{data.promise.targetCoverMaxPct}%（约{' '}
                          <strong className="text-[var(--foreground)] num">
                            {fmtWan((metrics.baseMonthlySpend * data.promise.targetCoverMinPct) / 100)}～
                            {fmtWan((metrics.baseMonthlySpend * data.promise.targetCoverMaxPct) / 100)}/月
                          </strong>
                          ）。
                        </>
                      ) : (
                        '。'
                      )}
                      按最新家底算，就算接下来{' '}
                      <strong className="text-[var(--foreground)] num">{metrics.promiseRemainMonths} 个月</strong>
                      一分不挣，到期手里依然还剩约{' '}
                      <strong className="text-[var(--foreground)] num">
                        {fmtWan(metrics.remainAtPromiseEnd)}
                      </strong>
                      {metrics.remainAtPromiseEnd >= data.buckets.emergencyMoney
                        ? `（仍完整保住 ${fmtWan(data.buckets.emergencyMoney)} 应急备用金）。`
                        : `（会触及部分应急备用金，需提前控费或增收）。`}
                      {data.promise.note ? ` ${data.promise.note}` : ''}
                    </p>
                  </div>
                )}

                {data.debt.enabled && (
                  <div
                    className={`space-y-2 ${data.promise.enabled ? 'pt-3 border-t border-[var(--border)]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium">
                        {data.debt.label}（剩余本金 {fmtWan(metrics.debtBalance)} · 月供 {fmtWan(data.debt.monthly)} · 利率 {data.debt.rate}%）
                      </span>
                      <span className="num text-[var(--muted-foreground)] shrink-0">
                        剩 {remainDebtY} 年 {remainDebtM} 个月
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[var(--secondary)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (data.debt.paidMonths / Math.max(1, data.debt.totalMonths)) * 100)}%`,
                          background: 'var(--success)',
                        }}
                      />
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                      过渡期现金为王，不盲目提前还贷；{data.debt.label}还清后，每月基准开销将从{' '}
                      <strong className="text-[var(--foreground)] num">{fmtWan(metrics.baseMonthlySpend)}</strong>{' '}
                      直接降到{' '}
                      <strong className="text-[var(--foreground)] num">{fmtWan(metrics.postDebtMonthlySpend)}</strong>。
                    </p>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleCopyBrief}
                    className="w-full sm:w-auto h-11 px-5 rounded-2xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    一键复制本月安心简报
                  </button>
                </div>
              </section>
            ) : (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="w-full sm:w-auto h-11 px-5 rounded-2xl text-xs font-semibold bg-[var(--card)] text-[var(--secondary-foreground)] border border-[var(--border)] active:scale-[0.98] transition-transform cursor-pointer"
                >
                  一键复制本月安心简报
                </button>
              </div>
            )}
          </>
        )}

        {/* ==================== Tab 2: 花销与收入 ==================== */}
        {!simpleMode && tab === 'money' && (
          <>
            <div className="sticky top-[56px] z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2.5 bg-[var(--background)]/95 backdrop-blur-md space-y-2.5">
              <div className="flex items-center justify-between gap-2 bg-[var(--card)] border border-[var(--border)] rounded-2xl p-1.5">
                <button
                  type="button"
                  disabled={!canGoPrevMonth}
                  onClick={() => setActiveMonth((m) => shiftYearMonth(m, -1))}
                  className="h-10 px-3 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  ‹ 上月
                </button>
                <div className="text-center">
                  <div className="text-sm font-bold num">{formatYearMonthCN(activeMonth)}</div>
                  <div className="text-[11px] text-[var(--muted-foreground)]">
                    {metrics.isBeforeStart
                      ? '未到记账起点'
                      : activeMonthExp.isRecorded
                        ? '已保存实记账单'
                        : '未保存（含默认固定项）'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canGoNextMonth}
                  onClick={() => setActiveMonth((m) => shiftYearMonth(m, 1))}
                  className="h-10 px-3 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  下月 ›
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--secondary)]">
                {(
                  [
                    ['expense', `花销 (${activeMonthExp.expenses.length})`],
                    ['income', `新挣 (${activeMonthIncomes.length})`],
                    ['months', `各月 (${metrics.monthSummaries.length})`],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMoneySubTab(k)}
                    className={`h-9 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      moneySubTab === k
                        ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                        : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {metrics.isBeforeStart && moneySubTab !== 'months' ? (
              <section className="rounded-3xl p-8 bg-[var(--card)] border border-[var(--border)] text-center space-y-3">
                <div className="text-3xl">🗓️</div>
                <h3 className="text-base font-semibold">尚未到正式记账日期</h3>
                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                  当前设置的开始记账日期为 <strong className="num text-[var(--foreground)]">{metrics.startDate}</strong>，之前的月份收支均记为 ¥0。
                </p>
                <button
                  type="button"
                  onClick={() => switchTab('wallet')}
                  className="h-10 px-4 rounded-xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
                >
                  去「钱袋」修改开始日期
                </button>
              </section>
            ) : (
              <>
                {moneySubTab === 'expense' && (
                  <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-[var(--muted-foreground)]">本月合计花销</div>
                        <div className="text-2xl font-extrabold num mt-0.5">
                          {fmtYuan(activeMonthExp.totalSpend)}
                        </div>
                      </div>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => openEntryModal('expense')}
                          className="h-10 px-4 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] active:scale-95 transition-transform cursor-pointer"
                        >
                          + 记一笔花销
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {activeMonthExp.expenses.map((exp) => (
                        <div
                          key={exp.id}
                          className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-medium">{exp.name}</span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] bg-[var(--secondary)] text-[var(--muted-foreground)]">
                                {exp.category}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 num">
                              {exp.date}
                              {exp.note ? ` · ${exp.note}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {role === 'admin' ? (
                              <input
                                type="number"
                                inputMode="decimal"
                                value={exp.amount}
                                onChange={(e) =>
                                  handleEditExpenseAmount(activeMonth, exp.id, Number(e.target.value || 0))
                                }
                                className="w-24 h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-right text-sm font-semibold num focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                              />
                            ) : (
                              <span className="text-sm font-semibold num">{fmtYuan(exp.amount)}</span>
                            )}
                            {role === 'admin' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteExpense(activeMonth, exp)}
                                aria-label="删除"
                                className="w-9 h-9 flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-[var(--error)] hover:bg-[var(--secondary)] cursor-pointer"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {role === 'admin' && (
                      <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleResetMonthToFixedDefaults}
                          className="h-9 px-3 rounded-xl text-xs bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
                        >
                          重置为默认固定账单
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveCurrentMonthLedger}
                          className="h-10 px-4 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer"
                        >
                          {activeMonthExp.isRecorded ? '✓ 已保存本月账单' : '确认保存本月账单'}
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {moneySubTab === 'income' && (
                  <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-[var(--muted-foreground)]">本月新挣合计</div>
                        <div className="text-2xl font-extrabold num mt-0.5" style={{ color: 'var(--success)' }}>
                          +{fmtYuan(metrics.earnedInMonth)}
                        </div>
                      </div>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => openEntryModal('income')}
                          className="h-10 px-4 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] active:scale-95 transition-transform cursor-pointer"
                        >
                          + 记一笔收入
                        </button>
                      )}
                    </div>

                    {activeMonthIncomes.length === 0 ? (
                      <div className="rounded-2xl p-6 bg-[var(--background)] border border-dashed border-[var(--border)] text-center text-xs text-[var(--muted-foreground)]">
                        {formatYearMonthCN(activeMonth)} 还没有录入收入，接了小活、收到补贴或利息都可以随手记下来。
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {activeMonthIncomes.map((inc) => (
                          <div
                            key={inc.id}
                            className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-medium">{inc.category}</span>
                                <span className="text-[11px] text-[var(--muted-foreground)] num">{inc.date}</span>
                              </div>
                              {inc.note && (
                                <div className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                                  {inc.note}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-sm font-bold num" style={{ color: 'var(--success)' }}>
                                +{fmtYuan(inc.amount)}
                              </span>
                              {role === 'admin' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteIncome(inc.id)}
                                  aria-label="删除"
                                  className="w-9 h-9 flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-[var(--error)] hover:bg-[var(--secondary)] cursor-pointer"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {moneySubTab === 'months' && (
                  <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">各月收支总览</h3>
                      {metrics.recordedAvgSpend !== null && (
                        <span className="text-xs text-[var(--muted-foreground)] num">
                          实记月均花销 {fmtWan(metrics.recordedAvgSpend)}
                        </span>
                      )}
                    </div>
                    {metrics.monthSummaries.length === 0 ? (
                      <div className="rounded-2xl p-6 bg-[var(--background)] border border-dashed border-[var(--border)] text-center text-xs text-[var(--muted-foreground)]">
                        还没有已保存的月度记录，记一笔花销或收入后会自动按月归档。
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {metrics.monthSummaries.map((row) => (
                          <button
                            key={row.month}
                            type="button"
                            onClick={() => {
                              setActiveMonth(row.month);
                              setMoneySubTab('expense');
                            }}
                            className="w-full p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex items-center justify-between gap-2 text-left hover:border-[var(--primary)] transition-colors cursor-pointer"
                          >
                            <div>
                              <div className="text-sm font-semibold num">{formatYearMonthCN(row.month)}</div>
                              <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                                {row.expenseCount} 笔花销 · {row.incomeCount} 笔收入
                              </div>
                            </div>
                            <div className="text-right text-xs num space-y-0.5">
                              <div>花 {fmtWan(row.spend)}</div>
                              <div style={{ color: 'var(--success)' }}>挣 +{fmtYuan(row.earned)}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* ==================== Tab 3: 钱袋与设置 ==================== */}
        {!simpleMode && tab === 'wallet' && (
          <>
            {/* 心里算算模拟器 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div>
                <h2 className="text-base font-semibold">心里算算（压力测试）</h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  拉动滑块试算不同收入和花销下，手里的钱能撑多久（不影响真实账本）
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-foreground)]">假设以后每月能新挣</span>
                    <strong className="num text-sm" style={{ color: 'var(--success)' }}>
                      {fmtYuan(data.sim.monthlyEarn)} / 月
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(50000, Math.round(metrics.baseMonthlySpend * 2))}
                    step={500}
                    value={data.sim.monthlyEarn}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, sim: { ...prev.sim, monthlyEarn: Number(e.target.value) } }),
                        '调整试算月收入'
                      )
                    }
                    className="native-range"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-foreground)]">假设以后每月总花销</span>
                    <strong className="num text-sm">{fmtYuan(data.sim.monthlySpend)} / 月</strong>
                  </div>
                  <input
                    type="range"
                    min={2000}
                    max={Math.max(60000, Math.round(metrics.baseMonthlySpend * 2))}
                    step={500}
                    value={data.sim.monthlySpend}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, sim: { ...prev.sim, monthlySpend: Number(e.target.value) } }),
                        '调整试算月花销'
                      )
                    }
                    className="native-range"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  {data.equity.enabled && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.sim.includeEquity}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({ ...prev, sim: { ...prev.sim, includeEquity: e.target.checked } }),
                            '切换试算资产包含开关'
                          )
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <span>算上{data.equity.label}（税后 {fmtWan(metrics.equityAfterTax)}）</span>
                    </label>
                  )}
                  {data.subsidy.enabled && metrics.subsidyTotal > 0 && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.sim.includeSubsidy}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({ ...prev, sim: { ...prev.sim, includeSubsidy: e.target.checked } }),
                            '切换试算补贴开关'
                          )
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <span>
                        算上{data.subsidy.label}（共 {fmtWan(metrics.subsidyTotal)}）
                      </span>
                    </label>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border)]">
                <div className="p-3.5 rounded-2xl bg-[var(--secondary)]">
                  <div className="text-xs text-[var(--muted-foreground)]">不动应急备用金够花</div>
                  <div className="text-lg font-bold num mt-1" style={{ color: 'var(--success)' }}>
                    {fmtYearsMonths(simMonths)}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[var(--secondary)]">
                  <div className="text-xs text-[var(--muted-foreground)]">
                    {data.promise.enabled ? `约定 ${simPromiseMonths} 个月后还剩` : '1 年后手里还剩'}
                  </div>
                  <div className="text-lg font-bold num mt-1">{fmtWan(simRemainAtPromise)}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[var(--secondary)]">
                  <div className="text-xs text-[var(--muted-foreground)]">
                    {data.debt.enabled ? `能否扛到${data.debt.label}还清` : '现金流健康度'}
                  </div>
                  <div
                    className="text-sm font-bold mt-1.5"
                    style={{
                      color:
                        simNetNeed === 0 || simCoverDebt ? 'var(--success)' : 'var(--warning)',
                    }}
                  >
                    {simNetNeed === 0
                      ? '已实现收支打平 ✓'
                      : data.debt.enabled
                        ? simCoverDebt
                          ? '可以稳稳扛到还清 ✓'
                          : '还差一点，需继续增收'
                        : simMonths >= simPromiseMonths
                          ? '覆盖整个过渡期 ✓'
                          : '建议补充收入或控费'}
                  </div>
                </div>
              </div>
            </section>

            {/* 当前可用资产 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">当前可用资产</h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    月底按真实账户余额校准一次，不含不动产
                  </p>
                </div>
                <span className="text-base font-bold num text-[var(--primary)] shrink-0">
                  共 {fmtWan(metrics.grandTotal)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {(
                  [
                    ['emergencyMoney', '🛡️ 第 1 份：应急备用金（不动用）', data.buckets.emergencyMoney, '校准应急备用金'],
                    ['livingMoney', '💳 第 2 份：日常家用钱', data.buckets.livingMoney, '校准日常家用钱'],
                    ['spareCash', '💰 第 3 份：多余备用现钱', data.buckets.spareCash, '校准多余备用现钱'],
                  ] as const
                ).map(([key, label, val, sum]) => (
                  <div
                    key={key}
                    className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[var(--muted-foreground)]">{label}</label>
                      <span className="font-semibold text-[var(--primary)] num shrink-0">
                        = {fmtWan(val)}
                      </span>
                    </div>
                    <input
                      type="number"
                      inputMode="decimal"
                      step={10000}
                      value={val}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value || 0));
                        updateData(
                          (prev) => ({
                            ...prev,
                            buckets: {
                              ...prev.buckets,
                              [key]: v,
                              ...(key === 'emergencyMoney' ? { emergencyTarget: v } : {}),
                            },
                          }),
                          sum
                        );
                      }}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                    />
                  </div>
                ))}

                {/* 可选：待变现股票/基金 */}
                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--muted-foreground)]">
                      <input
                        type="checkbox"
                        checked={data.equity.enabled}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({ ...prev, equity: { ...prev.equity, enabled: e.target.checked } }),
                            '切换待变现资产开关'
                          )
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <span>
                        📈 {data.equity.label}（按 {Math.round(data.equity.afterTaxRate * 100)}%）
                      </span>
                    </label>
                    {data.equity.enabled && (
                      <span className="font-semibold text-[var(--primary)] num shrink-0">
                        税后 ≈ {fmtWan(metrics.equityAfterTax)}
                      </span>
                    )}
                  </div>
                  {data.equity.enabled && (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step={10000}
                        value={data.equity.preTax}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({
                              ...prev,
                              equity: { ...prev.equity, preTax: Math.max(0, Number(e.target.value || 0)) },
                            }),
                            '校准待变现资产'
                          )
                        }
                        className="col-span-2 h-11 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                      />
                      <div className="flex items-center px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                        <input
                          type="number"
                          min={10}
                          max={100}
                          value={Math.round(data.equity.afterTaxRate * 100)}
                          onChange={(e) =>
                            updateData(
                              (prev) => ({
                                ...prev,
                                equity: {
                                  ...prev.equity,
                                  afterTaxRate: Math.min(1, Math.max(0.1, Number(e.target.value || 70) / 100)),
                                },
                              }),
                              '调整税后折算率'
                            )
                          }
                          className="w-full h-11 bg-transparent text-right text-sm num font-semibold focus:outline-none"
                        />
                        <span className="text-[var(--muted-foreground)] ml-0.5">%</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 可选：负债与补贴 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.debt.enabled}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, debt: { ...prev.debt, enabled: e.target.checked } }),
                        '切换负债模块开关'
                      )
                    }
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span className="text-base font-semibold">大额负债（如房贷 / 车贷）</span>
                </label>
                {data.debt.enabled && (
                  <span className="text-base font-bold num" style={{ color: 'var(--warning)' }}>
                    {fmtWan(metrics.debtBalance)}
                  </span>
                )}
              </div>

              {data.debt.enabled && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                    <span className="text-[var(--muted-foreground)]">剩余本金（元）</span>
                    <input
                      type="number"
                      step={10000}
                      value={data.debt.balance}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({ ...prev, debt: { ...prev.debt, balance: Math.max(0, Number(e.target.value || 0)) } }),
                          '更新负债本金'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                    />
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                    <span className="text-[var(--muted-foreground)]">每月月供（元）</span>
                    <input
                      type="number"
                      step={500}
                      value={data.debt.monthly}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({ ...prev, debt: { ...prev.debt, monthly: Math.max(0, Number(e.target.value || 0)) } }),
                          '更新负债月供'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                    />
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                    <span className="text-[var(--muted-foreground)]">年利率（%）</span>
                    <input
                      type="number"
                      step={0.1}
                      value={data.debt.rate}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({ ...prev, debt: { ...prev.debt, rate: Math.max(0, Number(e.target.value || 0)) } }),
                          '更新负债利率'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                    />
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                    <span className="text-[var(--muted-foreground)]">总剩余期数（月）</span>
                    <input
                      type="number"
                      min={1}
                      value={data.debt.totalMonths}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({
                            ...prev,
                            debt: { ...prev.debt, totalMonths: Math.max(1, Number(e.target.value || 1)) },
                          }),
                          '更新负债期数'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--border)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.subsidy.enabled}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({ ...prev, subsidy: { ...prev.subsidy, enabled: e.target.checked } }),
                          '切换补贴模块开关'
                        )
                      }
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                    <span className="text-sm font-semibold">过渡期补贴 / 失业金（用于试算）</span>
                  </label>
                  {data.subsidy.enabled && (
                    <span className="text-xs font-semibold num" style={{ color: 'var(--success)' }}>
                      共 {fmtWan(metrics.subsidyTotal)}
                    </span>
                  )}
                </div>

                {data.subsidy.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={data.subsidy.label}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({ ...prev, subsidy: { ...prev.subsidy, label: e.target.value } }),
                          '修改补贴名称'
                        )
                      }
                      placeholder="名称（如失业金）"
                      className="h-10 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                    />
                    <div className="flex items-center gap-1.5 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                      <span className="text-[var(--muted-foreground)] shrink-0">每月</span>
                      <input
                        type="number"
                        step={100}
                        value={data.subsidy.monthlyAmount}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({
                              ...prev,
                              subsidy: { ...prev.subsidy, monthlyAmount: Math.max(0, Number(e.target.value || 0)) },
                            }),
                            '调整补贴月额'
                          )
                        }
                        className="w-full h-10 bg-transparent text-right text-sm num font-semibold focus:outline-none"
                      />
                      <span className="text-[var(--muted-foreground)] shrink-0">元</span>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                      <span className="text-[var(--muted-foreground)] shrink-0">可领</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={data.subsidy.months}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({
                              ...prev,
                              subsidy: { ...prev.subsidy, months: Math.max(0, Number(e.target.value || 0)) },
                            }),
                            '调整补贴月数'
                          )
                        }
                        className="w-full min-w-0 h-10 bg-transparent text-right text-sm num font-semibold focus:outline-none"
                      />
                      <span className="text-[var(--muted-foreground)] shrink-0 whitespace-nowrap">个月</span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 可选定制：过渡期约定 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.promise.enabled}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, promise: { ...prev.promise, enabled: e.target.checked } }),
                        e.target.checked ? '开启过渡期约定模块' : '关闭过渡期约定模块',
                        true
                      )
                    }
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <div>
                    <div className="text-base font-semibold">过渡期约定（可选定制）</div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-0.5">
                      并非每个家庭都需要，开启后会在首页展示期限进度与底线预测
                    </div>
                  </div>
                </label>
                {data.promise.enabled && (
                  <span className="text-xs font-semibold num text-[var(--primary)] shrink-0">
                    {data.promise.currentMonth}/{data.promise.totalMonths} 月
                  </span>
                )}
              </div>

              {data.promise.enabled && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                      <span className="text-[var(--muted-foreground)]">约定标题</span>
                      <input
                        type="text"
                        value={data.promise.title}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({ ...prev, promise: { ...prev.promise, title: e.target.value } }),
                            '修改约定标题'
                          )
                        }
                        placeholder="例如：1 年自主探索约定"
                        className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-medium"
                      />
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                      <span className="text-[var(--muted-foreground)]">约定进度（当前 / 总月数）</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={data.promise.totalMonths}
                          value={data.promise.currentMonth}
                          onChange={(e) =>
                            updateData(
                              (prev) => ({
                                ...prev,
                                promise: {
                                  ...prev.promise,
                                  currentMonth: Math.min(
                                    prev.promise.totalMonths,
                                    Math.max(1, Number(e.target.value || 1))
                                  ),
                                },
                              }),
                              '更新约定当前月数'
                            )
                          }
                          className="w-full h-9 text-center rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-semibold num"
                        />
                        <span className="text-[var(--muted-foreground)]">/</span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={data.promise.totalMonths}
                          onChange={(e) =>
                            updateData(
                              (prev) => ({
                                ...prev,
                                promise: {
                                  ...prev.promise,
                                  totalMonths: Math.max(1, Math.min(60, Number(e.target.value || 12))),
                                },
                              }),
                              '更新约定总月数'
                            )
                          }
                          className="w-full h-9 text-center rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-semibold num"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                      <span className="text-[var(--muted-foreground)]">自给目标比例（%，填 0 不设收入门槛）</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={data.promise.targetCoverMinPct}
                          onChange={(e) =>
                            updateData(
                              (prev) => ({
                                ...prev,
                                promise: {
                                  ...prev.promise,
                                  targetCoverMinPct: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                                },
                              }),
                              '更新约定自给下限'
                            )
                          }
                          className="w-full h-9 text-center rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-semibold num"
                        />
                        <span className="text-[var(--muted-foreground)] shrink-0">～</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={data.promise.targetCoverMaxPct}
                          onChange={(e) =>
                            updateData(
                              (prev) => ({
                                ...prev,
                                promise: {
                                  ...prev.promise,
                                  targetCoverMaxPct: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                                },
                              }),
                              '更新约定自给上限'
                            )
                          }
                          className="w-full h-9 text-center rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-semibold num"
                        />
                        <span className="text-[var(--muted-foreground)] shrink-0">%</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                      <span className="text-[var(--muted-foreground)]">约定备注（显示在首页卡片末尾）</span>
                      <textarea
                        rows={2}
                        value={data.promise.note}
                        onChange={(e) =>
                          updateData(
                            (prev) => ({ ...prev, promise: { ...prev.promise, note: e.target.value } }),
                            '修改约定备注'
                          )
                        }
                        placeholder="留空则只展示到期剩余预测"
                        className="w-full p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm leading-relaxed resize-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 默认固定账单模板 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">默认固定月账单</h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    每个新月份自动带入这些固定项
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateData(
                      (prev) => ({
                        ...prev,
                        fixedBills: [
                          ...prev.fixedBills,
                          { id: 'f_' + Date.now(), name: '新固定开支', amount: 500 },
                        ],
                      }),
                      '新增固定账单项'
                    )
                  }
                  className="h-9 px-3 rounded-xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
                >
                  + 加一项
                </button>
              </div>
              <div className="space-y-2">
                {data.fixedBills.map((bill, idx) => (
                  <div key={bill.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={bill.name}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({
                            ...prev,
                            fixedBills: prev.fixedBills.map((b, i) =>
                              i === idx ? { ...b, name: e.target.value } : b
                            ),
                          }),
                          '修改固定账单名称'
                        )
                      }
                      className="flex-1 h-10 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                    />
                    <input
                      type="number"
                      step={100}
                      value={bill.amount}
                      onChange={(e) =>
                        updateData(
                          (prev) => ({
                            ...prev,
                            fixedBills: prev.fixedBills.map((b, i) =>
                              i === idx ? { ...b, amount: Math.max(0, Number(e.target.value || 0)) } : b
                            ),
                          }),
                          '修改固定账单金额'
                        )
                      }
                      className="w-24 h-10 px-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm text-right num font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateData(
                          (prev) => ({
                            ...prev,
                            fixedBills: prev.fixedBills.filter((_, i) => i !== idx),
                          }),
                          '删除固定账单项'
                        )
                      }
                      className="w-9 h-9 flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-[var(--error)] cursor-pointer"
                      aria-label="删除"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 账本设置、模式切换与备份 */}
            <section className="rounded-3xl p-5 bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">账本设置与数据备份</h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    支持随时切换家庭/个人模式、导入 AI Skill 配置或导出 JSON
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOnboarding(true)}
                  className="h-9 px-3 rounded-xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] shrink-0 cursor-pointer"
                >
                  向导配置
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[var(--background)] border border-[var(--border)]">
                  <span className="text-[var(--muted-foreground)]">使用模式</span>
                  <div className="flex gap-1 bg-[var(--secondary)] p-0.5 rounded-xl">
                    {(
                      [
                        ['family', '家庭版'],
                        ['solo', '个人版'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          updateData(
                            (prev) => ({ ...prev, mode: m as LedgerMode }),
                            `切换为${label}`,
                            true
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                          data.mode === m
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                            : 'text-[var(--muted-foreground)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[var(--background)] border border-[var(--border)]">
                  <span className="text-[var(--muted-foreground)] shrink-0">开始记录日期</span>
                  <input
                    type="date"
                    value={metrics.startDate}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      updateData(
                        (prev) => ({ ...prev, startDate: e.target.value }),
                        `设置开始记录日期为 ${e.target.value}`,
                        true
                      );
                    }}
                    className="h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-medium num"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[var(--background)] border border-[var(--border)]">
                  <span className="text-[var(--muted-foreground)]">平时日常月预算</span>
                  <input
                    type="number"
                    step={500}
                    value={data.dailyOtherSpend}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, dailyOtherSpend: Math.max(0, Number(e.target.value || 0)) }),
                        '调整日常月预算'
                      )
                    }
                    className="w-24 h-9 text-right px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-medium num"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[var(--background)] border border-[var(--border)]">
                  <span className="text-[var(--muted-foreground)] shrink-0">账本名称</span>
                  <input
                    type="text"
                    value={data.familyName}
                    onChange={(e) =>
                      updateData(
                        (prev) => ({ ...prev, familyName: e.target.value }),
                        '修改账本名称'
                      )
                    }
                    className="w-36 h-9 text-right px-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-xs">
                <button
                  type="button"
                  onClick={handleExportJSON}
                  className="h-10 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] font-medium cursor-pointer"
                >
                  导出 JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] font-medium cursor-pointer"
                >
                  导入 JSON
                </button>
                <button
                  type="button"
                  onClick={openHistory}
                  className="h-10 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] font-medium cursor-pointer"
                >
                  历史版本
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportJSON}
      />

      {/* 移动端底部原生 Tab 栏 */}
      {!simpleMode && (
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--card)]/95 backdrop-blur-md border-t border-[var(--border)] safe-bottom">
          <div className="max-w-3xl mx-auto px-2 pt-1.5 pb-1 grid grid-cols-4 items-center">
            <button
              type="button"
              onClick={() => switchTab('home')}
              className={`flex flex-col items-center justify-center py-1 gap-0.5 cursor-pointer ${
                tab === 'home' ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              </svg>
              <span className="text-[11px] font-medium">首页</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('money')}
              className={`flex flex-col items-center justify-center py-1 gap-0.5 cursor-pointer ${
                tab === 'money' ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <line x1="7" y1="9" x2="17" y2="9" />
                <line x1="7" y1="14" x2="13" y2="14" />
              </svg>
              <span className="text-[11px] font-medium">收支</span>
            </button>

            <button
              type="button"
              onClick={() => openEntryModal('expense')}
              className="flex flex-col items-center justify-center py-1 gap-0.5 text-[var(--primary)] cursor-pointer"
            >
              <span className="w-9 h-7 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-lg font-bold shadow-sm">
                +
              </span>
              <span className="text-[11px] font-semibold">记一笔</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('wallet')}
              className={`flex flex-col items-center justify-center py-1 gap-0.5 cursor-pointer ${
                tab === 'wallet' ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
                <path d="M21 12h-5a2 2 0 0 0 0 4h5v-4z" />
              </svg>
              <span className="text-[11px] font-medium">钱袋</span>
            </button>
          </div>
        </nav>
      )}

      {/* 统一记一笔底部抽屉 */}
      {entryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 animate-backdrop"
          onClick={() => setEntryModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="记一笔"
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border-t sm:border border-[var(--border)] shadow-2xl max-h-[90dvh] flex flex-col animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--border)]" />
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)] shrink-0">
              <div className="flex p-1 rounded-xl bg-[var(--secondary)]">
                <button
                  type="button"
                  onClick={() => setEntryKind('expense')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    entryKind === 'expense'
                      ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                      : 'text-[var(--muted-foreground)]'
                  }`}
                >
                  记花销
                </button>
                <button
                  type="button"
                  onClick={() => setEntryKind('income')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    entryKind === 'income'
                      ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                      : 'text-[var(--muted-foreground)]'
                  }`}
                >
                  记收入
                </button>
              </div>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
                aria-label="关闭"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="p-5 overflow-y-auto space-y-4 safe-sheet-bottom">
              <div className="space-y-2">
                <label className="text-xs text-[var(--muted-foreground)]">金额（元）</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min={1}
                  step="any"
                  value={entryAmount}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  placeholder="0"
                  className="w-full h-14 px-4 rounded-2xl bg-[var(--background)] border border-[var(--border)] text-2xl font-bold num focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <div className="grid grid-cols-4 gap-2">
                  {(entryKind === 'expense' ? QUICK_EXPENSE_AMOUNTS : QUICK_INCOME_AMOUNTS).map(
                    (amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setEntryAmount(String(amt))}
                        className="h-9 rounded-xl text-xs font-semibold num bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
                      >
                        ¥{amt}
                      </button>
                    )
                  )}
                </div>
                {incomePreviewDays && (
                  <p className="text-xs font-medium" style={{ color: 'var(--success)' }}>
                    ✨ 这笔收入能多顶约 {incomePreviewDays} 天生活费
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="space-y-1.5">
                  <label className="text-[var(--muted-foreground)]">分类</label>
                  {entryKind === 'expense' ? (
                    <select
                      value={entryExpCat}
                      onChange={(e) => setEntryExpCat(e.target.value as ExpenseCategory)}
                      className="w-full h-11 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={entryIncCat}
                      onChange={(e) => setEntryIncCat(e.target.value as IncomeCategory)}
                      className="w-full h-11 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                    >
                      {incomeCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[var(--muted-foreground)]">日期</label>
                  <input
                    type="date"
                    value={entryDate}
                    min={metrics.startDate}
                    max={`${currentRealMonth}-31`}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm num"
                  />
                </div>
              </div>

              {entryKind === 'expense' && (
                <div className="space-y-1.5 text-xs">
                  <label className="text-[var(--muted-foreground)]">项目名称（可选）</label>
                  <input
                    type="text"
                    value={entryName}
                    onChange={(e) => setEntryName(e.target.value)}
                    placeholder="例如：买菜、体检、加油..."
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <label className="text-[var(--muted-foreground)]">备注（可选）</label>
                <input
                  type="text"
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  placeholder="随手记一句方便以后翻看"
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full h-12 rounded-2xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] active:scale-[0.99] transition-transform cursor-pointer"
              >
                {entryKind === 'expense' ? '保存这笔花销' : '保存这笔收入'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 历史版本弹窗 */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 animate-backdrop"
          onClick={() => setHistoryOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="历史版本"
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border-t sm:border border-[var(--border)] shadow-2xl max-h-[82dvh] flex flex-col animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] shrink-0">
              <h3 className="text-base font-semibold">历史快照（最近 20 次）</h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2 safe-sheet-bottom">
              {historyLoading ? (
                <div className="py-8 text-center text-xs text-[var(--muted-foreground)]">加载中...</div>
              ) : historyList.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                  还没有历史版本，修改账本后会自动留存快照。
                </div>
              ) : (
                historyList.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.summary}</div>
                      <div className="text-[11px] text-[var(--muted-foreground)] num mt-0.5">
                        {item.savedAt.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreSnapshot(item)}
                      className="h-8 px-3 rounded-xl text-xs font-semibold bg-[var(--secondary)] text-[var(--secondary-foreground)] shrink-0 cursor-pointer"
                    >
                      恢复
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 首次初始化向导 */}
      {showOnboarding && (
        <OnboardingModal
          initialData={data}
          onComplete={(next) => {
            updateData(() => next, '完成初始化向导配置', true);
            setShowOnboarding(false);
            showToast('✓ 已生成你的专属钱袋子');
          }}
          onSkipWithDemo={() => {
            updateData((prev) => ({ ...prev, onboardingDone: true }), '跳过向导使用示例账本', true);
            setShowOnboarding(false);
          }}
          onRequestImport={() => fileInputRef.current?.click()}
        />
      )}

      {/* 轻提示 Toast */}
      {toast && (
        <div className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-2xl bg-[var(--foreground)] text-[var(--background)] text-xs font-medium shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
