import type { ExpenseRecord, IncomeRecord, WalletData } from './types';

export function fmtYuan(n: number): string {
  return '¥' + Math.round(n).toLocaleString('zh-CN');
}

export function fmtWan(n: number): string {
  const sign = n < 0 ? '-' : '';
  return sign + (Math.abs(n) / 10000).toFixed(1).replace(/\.0$/, '') + ' 万';
}

export function fmtYearsMonths(months: number): string {
  if (months >= 600) return '完全够花（新收入已覆盖开销）';
  const total = Math.max(0, Math.round(months));
  const y = Math.floor(total / 12);
  const m = total % 12;
  if (y === 0) return `${m} 个月`;
  if (m === 0) return `整整 ${y} 年`;
  return `${y} 年 ${m} 个月`;
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getStartDate(data: WalletData): string {
  if (data.startDate && /^\d{4}-\d{2}-\d{2}$/.test(data.startDate)) {
    return data.startDate;
  }
  return `${getCurrentYearMonth()}-01`;
}

export function getStartMonth(data: WalletData): string {
  return getStartDate(data).slice(0, 7);
}

export function shiftYearMonth(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatYearMonthCN(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y} 年 ${Number(m)} 月`;
}

export function getIncomeMonth(item: IncomeRecord): string {
  if (item.month && /^\d{4}-\d{2}$/.test(item.month)) return item.month;
  return item.date?.slice(0, 7) || getCurrentYearMonth();
}

export function buildDefaultFixedExpensesForMonth(data: WalletData, ym: string): ExpenseRecord[] {
  return data.fixedBills.map((b) => ({
    id: `fix_${ym}_${b.id}`,
    month: ym,
    date: `${ym}-01`,
    name: b.name,
    category: '固定账单',
    amount: Number(b.amount || 0),
    isFixed: true,
    note: '默认固定开支',
  }));
}

export function getEffectiveMonthExpenses(
  data: WalletData,
  ym: string
): {
  isBeforeStart: boolean;
  isRecorded: boolean;
  expenses: ExpenseRecord[];
  note: string;
  savedAt?: string;
  totalSpend: number;
} {
  const startMonth = getStartMonth(data);
  if (ym < startMonth) {
    return {
      isBeforeStart: true,
      isRecorded: false,
      expenses: [],
      note: '',
      totalSpend: 0,
    };
  }

  const ledger = data.monthlyLedgers?.[ym];
  if (ledger) {
    const totalSpend = ledger.expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    return {
      isBeforeStart: false,
      isRecorded: true,
      expenses: ledger.expenses,
      note: ledger.note || '',
      savedAt: ledger.savedAt,
      totalSpend: Math.max(0, totalSpend),
    };
  }

  const defaults = buildDefaultFixedExpensesForMonth(data, ym);
  const totalSpend = defaults.reduce((s, e) => s + e.amount, 0);
  return {
    isBeforeStart: false,
    isRecorded: false,
    expenses: defaults,
    note: '',
    totalSpend,
  };
}

export interface MonthSummaryRow {
  month: string;
  isRecorded: boolean;
  expenseCount: number;
  incomeCount: number;
  spend: number;
  earned: number;
  netUsed: number;
  note: string;
}

export interface WalletMetrics {
  startDate: string;
  startMonth: string;
  isBeforeStart: boolean;
  baseFixedTotal: number;
  baseMonthlySpend: number;
  activeMonthSpend: number;
  activeMonthRecorded: boolean;
  activeMonthExpenseCount: number;
  earnedInMonth: number;
  earnedAllTime: number;
  netUsedInMonth: number;
  extraDaysInMonth: number;
  equityAfterTax: number;
  cashTotal: number;
  cashForLiving: number;
  totalForLiving: number;
  grandTotal: number;
  debtBalance: number;
  netFinancialAssets: number;
  monthsWithEquity: number;
  monthsCashOnly: number;
  monthsAllLimit: number;
  endDateText: string;
  emergencySafe: boolean;
  remainDebtMonths: number;
  subsidyTotal: number;
  promiseEndText: string;
  promiseRemainMonths: number;
  remainAtPromiseEnd: number;
  postDebtMonthlySpend: number;
  recordedAvgSpend: number | null;
  recordedMonthCount: number;
  monthSummaries: MonthSummaryRow[];
}

export function calcWalletMetrics(data: WalletData, activeMonth: string): WalletMetrics {
  const startDate = getStartDate(data);
  const startMonth = getStartMonth(data);
  const isBeforeStart = activeMonth < startMonth;

  const baseFixedTotal = data.fixedBills.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const baseMonthlySpend = Math.max(1, baseFixedTotal + Number(data.dailyOtherSpend || 0));

  const activeExp = getEffectiveMonthExpenses(data, activeMonth);
  const activeMonthSpend = isBeforeStart
    ? 0
    : activeExp.isRecorded
      ? activeExp.totalSpend
      : baseMonthlySpend;

  const regularIncomes = data.incomes.filter(
    (i) => i.category !== '资产变现' && getIncomeMonth(i) >= startMonth
  );
  const earnedAllTime = regularIncomes.reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const earnedInMonth = isBeforeStart
    ? 0
    : regularIncomes
        .filter((i) => getIncomeMonth(i) === activeMonth)
        .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  const netUsedInMonth = isBeforeStart ? 0 : Math.max(0, activeMonthSpend - earnedInMonth);
  const extraDaysInMonth =
    isBeforeStart || activeMonthSpend <= 0
      ? 0
      : (earnedInMonth / Math.max(1, activeMonthSpend)) * 30;

  const equityAfterTax = data.equity.enabled
    ? Math.max(0, data.equity.preTax * data.equity.afterTaxRate)
    : 0;
  const emergency = Math.max(0, data.buckets.emergencyMoney);
  const cashForLiving = Math.max(0, data.buckets.livingMoney + data.buckets.spareCash);
  const cashTotal = emergency + cashForLiving;
  const totalForLiving = cashForLiving + equityAfterTax;
  const grandTotal = emergency + totalForLiving;
  const debtBalance = data.debt.enabled ? Math.max(0, Number(data.debt.balance || 0)) : 0;
  const netFinancialAssets = grandTotal - debtBalance;

  const monthsWithEquity = totalForLiving / baseMonthlySpend;
  const monthsCashOnly = cashForLiving / baseMonthlySpend;
  const monthsAllLimit = grandTotal / baseMonthlySpend;

  const [baseY, baseM] = (
    getCurrentYearMonth() >= startMonth ? getCurrentYearMonth() : startMonth
  )
    .split('-')
    .map(Number);
  const endDate = new Date(baseY, baseM - 1 + Math.floor(monthsWithEquity), 1);
  const endDateText = `${endDate.getFullYear()} 年 ${endDate.getMonth() + 1} 月`;

  const emergencySafe = data.buckets.emergencyMoney >= data.buckets.emergencyTarget;
  const remainDebtMonths = data.debt.enabled
    ? Math.max(0, data.debt.totalMonths - data.debt.paidMonths)
    : 0;

  const subsidyTotal = data.subsidy.enabled
    ? Math.max(0, data.subsidy.monthlyAmount * data.subsidy.months)
    : 0;

  const [startY, startM] = startMonth.split('-').map(Number);
  const promiseEndDate = new Date(
    startY,
    startM - 1 + Math.max(1, data.promise.totalMonths) - 1,
    1
  );
  const promiseEndText = `${promiseEndDate.getFullYear()} 年 ${promiseEndDate.getMonth() + 1} 月底`;
  const promiseRemainMonths = isBeforeStart
    ? Math.max(0, data.promise.totalMonths)
    : Math.max(0, data.promise.totalMonths - data.promise.currentMonth + 1);
  const remainAtPromiseEnd = Math.max(0, grandTotal - promiseRemainMonths * baseMonthlySpend);
  const postDebtMonthlySpend = data.debt.enabled
    ? Math.max(0, baseMonthlySpend - Number(data.debt.monthly || 0))
    : baseMonthlySpend;

  const monthSet = new Set<string>();
  Object.keys(data.monthlyLedgers || {}).forEach((m) => {
    if (m >= startMonth) monthSet.add(m);
  });
  regularIncomes.forEach((i) => {
    const ym = getIncomeMonth(i);
    if (ym >= startMonth) monthSet.add(ym);
  });

  const monthSummaries: MonthSummaryRow[] = Array.from(monthSet)
    .sort()
    .reverse()
    .map((ym) => {
      const exp = getEffectiveMonthExpenses(data, ym);
      const incList = regularIncomes.filter((i) => getIncomeMonth(i) === ym);
      const earned = incList.reduce((sum, i) => sum + Number(i.amount || 0), 0);
      const spend = exp.isRecorded ? exp.totalSpend : baseMonthlySpend;
      return {
        month: ym,
        isRecorded: exp.isRecorded,
        expenseCount: exp.expenses.length,
        incomeCount: incList.length,
        spend,
        earned,
        netUsed: Math.max(0, spend - earned),
        note: exp.note,
      };
    });

  const recordedOnly = monthSummaries.filter((r) => r.isRecorded);
  const recordedMonthCount = recordedOnly.length;
  const recordedAvgSpend =
    recordedMonthCount > 0
      ? recordedOnly.reduce((s, r) => s + r.spend, 0) / recordedMonthCount
      : null;

  return {
    startDate,
    startMonth,
    isBeforeStart,
    baseFixedTotal,
    baseMonthlySpend,
    activeMonthSpend,
    activeMonthRecorded: activeExp.isRecorded,
    activeMonthExpenseCount: activeExp.expenses.length,
    earnedInMonth,
    earnedAllTime,
    netUsedInMonth,
    extraDaysInMonth,
    equityAfterTax,
    cashTotal,
    cashForLiving,
    totalForLiving,
    grandTotal,
    debtBalance,
    netFinancialAssets,
    monthsWithEquity,
    monthsCashOnly,
    monthsAllLimit,
    endDateText,
    emergencySafe,
    remainDebtMonths,
    subsidyTotal,
    promiseEndText,
    promiseRemainMonths,
    remainAtPromiseEnd,
    postDebtMonthlySpend,
    recordedAvgSpend,
    recordedMonthCount,
    monthSummaries,
  };
}

export function makeSummaryBrief(data: WalletData, m: WalletMetrics, activeMonth: string): string {
  const monthLabel = formatYearMonthCN(activeMonth);
  const isFamily = data.mode === 'family';
  const subject = isFamily ? '家里' : '当前';

  const debtPart = data.debt.enabled
    ? `，${data.debt.label}负债 ${fmtWan(m.debtBalance)}，金融净资产 ${m.netFinancialAssets >= 0 ? '+' : ''}${fmtWan(m.netFinancialAssets)}`
    : '';

  const equityPart = data.equity.enabled
    ? `；就算先不算${data.equity.label}，手头现钱也够花 ${fmtYearsMonths(m.monthsCashOnly)}`
    : '';

  const spendLine = m.isBeforeStart
    ? `3. 记账起点：${m.startDate} 起正式开始记账，本月尚未到记账期（收支均为 ¥0）。`
    : `3. 本月进出账：本月${subject}花销 ${fmtWan(m.activeMonthSpend)}（${m.activeMonthRecorded ? `已记 ${m.activeMonthExpenseCount} 笔` : '按预算'}），新挣了 ${fmtYuan(m.earnedInMonth)}（多顶了 ${m.extraDaysInMonth.toFixed(1)} 天生活费），实际只从存款里花了 ${fmtWan(m.netUsedInMonth)}。`;

  const promiseLine = data.promise.enabled
    ? `\n4. ${data.promise.title || (isFamily ? '咱俩的约定' : '过渡期约定')}：现在走到第 ${data.promise.currentMonth} / ${data.promise.totalMonths} 个月（至 ${m.promiseEndText}），按最新家底就算一分不挣，到期也还剩约 ${fmtWan(m.remainAtPromiseEnd)}。`
    : '';

  return `${isFamily ? `同步一下 ${monthLabel} 家里的账，心里踏实点：` : `${monthLabel} 过渡期财务复盘：`}
1. 当前资产${data.debt.enabled ? '与负债' : ''}：可用金融资产共 ${fmtWan(m.grandTotal)}（其中 ${fmtWan(data.buckets.emergencyMoney)} 应急备用金单独存着不动用）${debtPart}。
2. 钱够花多久：不动应急备用金，按平时每月 ${fmtWan(m.baseMonthlySpend)} 能稳稳花 ${fmtYearsMonths(m.monthsWithEquity)}（够花到 ${m.endDateText}）${equityPart}。
${spendLine}${promiseLine}`;
}
