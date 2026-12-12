import type { FixedBillItem, LedgerMode, WalletData } from './types';

function getDefaultStartDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

/**
 * 中性演示账本数据（完全脱敏，仅用于首次打开预览或快速体验）
 */
export function createDefaultWalletData(mode: LedgerMode = 'family'): WalletData {
  const isFamily = mode === 'family';

  const fixedBills: FixedBillItem[] = isFamily
    ? [
        { id: 'f1', name: '房贷 / 房租', amount: 8000 },
        { id: 'f2', name: '灵活就业社保（双方）', amount: 2600 },
        { id: 'f3', name: '物业 / 水电 / 宽带话费', amount: 900 },
      ]
    : [
        { id: 'f1', name: '房租 / 房贷', amount: 3500 },
        { id: 'f2', name: '灵活就业社保', amount: 1300 },
        { id: 'f3', name: '水电 / 宽带 / 话费', amount: 400 },
      ];

  const dailyOtherSpend = isFamily ? 6500 : 3800;
  const baseTotal = fixedBills.reduce((s, b) => s + b.amount, 0) + dailyOtherSpend;

  return {
    schemaVersion: 2,
    mode,
    onboardingDone: false,
    familyName: isFamily ? '家里的钱袋子' : '我的过渡钱袋子',
    subtitle: isFamily ? '过渡期家庭财务安心账本' : '离职 / 自由职业过渡期账本',
    startDate: getDefaultStartDate(),
    buckets: isFamily
      ? {
          emergencyTarget: 200000,
          emergencyMoney: 200000,
          livingMoney: 300000,
          spareCash: 100000,
        }
      : {
          emergencyTarget: 100000,
          emergencyMoney: 100000,
          livingMoney: 180000,
          spareCash: 40000,
        },
    equity: {
      enabled: true,
      label: '待变现股票 / 基金',
      preTax: isFamily ? 200000 : 80000,
      afterTaxRate: 0.75,
    },
    debt: {
      enabled: isFamily,
      label: '房贷',
      balance: isFamily ? 800000 : 0,
      rate: 3.3,
      totalMonths: 120,
      paidMonths: 0,
      monthly: isFamily ? 8000 : 0,
    },
    subsidy: {
      enabled: true,
      label: '过渡期失业金 / 固定补贴',
      monthlyAmount: 2000,
      months: 12,
    },
    promise: {
      enabled: false,
      title: isFamily ? '咱俩的过渡期约定' : '给自己的过渡期约定',
      totalMonths: 12,
      currentMonth: 1,
      targetCoverMinPct: 30,
      targetCoverMaxPct: 50,
      note: isFamily
        ? '到期如果还没达到自给目标，就按约定回归稳定工作，绝不硬撑。'
        : '到期复盘收入与成长，未达预期就果断切换策略，稳扎稳打。',
    },
    fixedBills,
    dailyOtherSpend,
    monthlyLedgers: {},
    incomes: [],
    sim: {
      monthlyEarn: Math.round(baseTotal * 0.35),
      monthlySpend: baseTotal,
      includeEquity: true,
      includeSubsidy: true,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: 'admin',
  };
}

/**
 * 公开 Demo 站点专用预设：带近 2 个月脱敏样例收支，让访客一打开就能直观体验
 */
export function createDemoPreset(mode: LedgerMode = 'family'): WalletData {
  const base = createDefaultWalletData(mode);
  const now = new Date();
  const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYM = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const isFamily = mode === 'family';
  const curFixed = base.fixedBills.map((b) => ({
    id: `demo_fix_${curYM}_${b.id}`,
    month: curYM,
    date: `${curYM}-01`,
    name: b.name,
    category: '固定账单' as const,
    amount: b.amount,
    isFixed: true,
    note: '默认固定开支',
  }));
  const prevFixed = base.fixedBills.map((b) => ({
    id: `demo_fix_${prevYM}_${b.id}`,
    month: prevYM,
    date: `${prevYM}-01`,
    name: b.name,
    category: '固定账单' as const,
    amount: b.amount,
    isFixed: true,
    note: '默认固定开支',
  }));

  return {
    ...base,
    onboardingDone: true,
    startDate: `${prevYM}-01`,
    promise: {
      ...base.promise,
      enabled: isFamily,
      currentMonth: 2,
    },
    monthlyLedgers: {
      [curYM]: {
        month: curYM,
        savedAt: now.toISOString(),
        expenses: [
          {
            id: 'demo_exp_1',
            month: curYM,
            date: `${curYM}-08`,
            name: isFamily ? '超市采购与日常买菜' : '日常餐饮与买菜',
            category: '日常吃穿',
            amount: isFamily ? 3200 : 1800,
            isFixed: false,
          },
          {
            id: 'demo_exp_2',
            month: curYM,
            date: `${curYM}-05`,
            name: isFamily ? '家人体检与交通' : '交通通勤与聚餐',
            category: isFamily ? '保险医疗' : '交通出行',
            amount: isFamily ? 1200 : 650,
            isFixed: false,
          },
          ...curFixed,
        ],
      },
      [prevYM]: {
        month: prevYM,
        savedAt: now.toISOString(),
        expenses: [
          {
            id: 'demo_exp_3',
            month: prevYM,
            date: `${prevYM}-18`,
            name: '日常吃穿汇总',
            category: '日常吃穿',
            amount: isFamily ? 5600 : 3200,
            isFixed: false,
          },
          ...prevFixed,
        ],
      },
    },
    incomes: [
      {
        id: 'demo_inc_1',
        month: curYM,
        date: `${curYM}-10`,
        amount: isFamily ? 6800 : 4500,
        category: '接小活 / 自由职业',
        note: '独立技术咨询 / 外包交付尾款',
      },
      {
        id: 'demo_inc_2',
        month: curYM,
        date: `${curYM}-06`,
        amount: 2000,
        category: '补贴 / 失业金',
        note: '过渡期月度补贴到账',
      },
      {
        id: 'demo_inc_3',
        month: prevYM,
        date: `${prevYM}-22`,
        amount: isFamily ? 5200 : 3000,
        category: '做产品 / 咨询收入',
        note: '小产品首批付费订阅',
      },
    ],
  };
}

function safeNum(val: unknown, fallback: number, min = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, n);
}

/**
 * 规范化任意导入的 JSON（支持 AI Skill 生成的局部配置 & 历史版本数据）
 */
export function normalizeWalletData(raw: unknown, markOnboarded = false): WalletData {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode: LedgerMode = input.mode === 'solo' ? 'solo' : 'family';
  const base = createDefaultWalletData(mode);

  const bucketsIn = (input.buckets && typeof input.buckets === 'object'
    ? input.buckets
    : {}) as Record<string, unknown>;

  // 兼容旧版 stock -> equity
  const equityIn = (
    input.equity && typeof input.equity === 'object'
      ? input.equity
      : input.stock && typeof input.stock === 'object'
        ? input.stock
        : {}
  ) as Record<string, unknown>;

  // 兼容旧版 mortgage -> debt
  const debtIn = (
    input.debt && typeof input.debt === 'object'
      ? input.debt
      : input.mortgage && typeof input.mortgage === 'object'
        ? input.mortgage
        : {}
  ) as Record<string, unknown>;

  const subsidyIn = (input.subsidy && typeof input.subsidy === 'object'
    ? input.subsidy
    : {}) as Record<string, unknown>;

  const promiseIn = (input.promise && typeof input.promise === 'object'
    ? input.promise
    : {}) as Record<string, unknown>;

  const simIn = (input.sim && typeof input.sim === 'object'
    ? input.sim
    : {}) as Record<string, unknown>;

  const fixedBills: FixedBillItem[] = Array.isArray(input.fixedBills)
    ? input.fixedBills
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `f${idx + 1}`,
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `固定项 ${idx + 1}`,
          amount: safeNum(item.amount, 0),
        }))
    : base.fixedBills;

  const dailyOtherSpend = safeNum(input.dailyOtherSpend, base.dailyOtherSpend);
  const computedBaseSpend =
    fixedBills.reduce((s, b) => s + b.amount, 0) + dailyOtherSpend;

  const totalMonths = Math.max(1, Math.round(safeNum(promiseIn.totalMonths, base.promise.totalMonths, 1)));
  const currentMonth = Math.min(
    totalMonths,
    Math.max(1, Math.round(safeNum(promiseIn.currentMonth, base.promise.currentMonth, 1)))
  );

  const debtTotalMonths = Math.max(1, Math.round(safeNum(debtIn.totalMonths, base.debt.totalMonths, 1)));
  const debtPaidMonths = Math.min(
    debtTotalMonths,
    Math.round(safeNum(debtIn.paidMonths, base.debt.paidMonths, 0))
  );

  const startDate =
    typeof input.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
      ? input.startDate
      : base.startDate;

  const rawRate = safeNum(equityIn.afterTaxRate, base.equity.afterTaxRate, 0);
  const afterTaxRate = rawRate > 1 ? Math.min(1, rawRate / 100) : Math.min(1, rawRate);

  return {
    schemaVersion: 2,
    mode,
    onboardingDone: markOnboarded ? true : Boolean(input.onboardingDone),
    familyName:
      typeof input.familyName === 'string' && input.familyName.trim()
        ? input.familyName.trim()
        : base.familyName,
    subtitle:
      typeof input.subtitle === 'string' && input.subtitle.trim()
        ? input.subtitle.trim()
        : typeof input.cityLabel === 'string' && input.cityLabel.trim()
          ? input.cityLabel.trim()
          : base.subtitle,
    startDate,
    buckets: {
      emergencyTarget: safeNum(bucketsIn.emergencyTarget, base.buckets.emergencyTarget),
      emergencyMoney: safeNum(bucketsIn.emergencyMoney, base.buckets.emergencyMoney),
      livingMoney: safeNum(bucketsIn.livingMoney, base.buckets.livingMoney),
      spareCash: safeNum(bucketsIn.spareCash, base.buckets.spareCash),
    },
    equity: {
      enabled:
        typeof equityIn.enabled === 'boolean'
          ? equityIn.enabled
          : safeNum(equityIn.preTax, base.equity.preTax) > 0,
      label:
        typeof equityIn.label === 'string' && equityIn.label.trim()
          ? equityIn.label.trim()
          : base.equity.label,
      preTax: safeNum(equityIn.preTax, base.equity.preTax),
      afterTaxRate,
    },
    debt: {
      enabled:
        typeof debtIn.enabled === 'boolean'
          ? debtIn.enabled
          : safeNum(debtIn.balance, base.debt.balance) > 0,
      label:
        typeof debtIn.label === 'string' && debtIn.label.trim()
          ? debtIn.label.trim()
          : base.debt.label,
      balance: safeNum(debtIn.balance, base.debt.balance),
      rate: safeNum(debtIn.rate, base.debt.rate),
      totalMonths: debtTotalMonths,
      paidMonths: debtPaidMonths,
      monthly: safeNum(debtIn.monthly, base.debt.monthly),
    },
    subsidy: {
      enabled:
        typeof subsidyIn.enabled === 'boolean'
          ? subsidyIn.enabled
          : base.subsidy.enabled,
      label:
        typeof subsidyIn.label === 'string' && subsidyIn.label.trim()
          ? subsidyIn.label.trim()
          : base.subsidy.label,
      monthlyAmount: safeNum(subsidyIn.monthlyAmount, base.subsidy.monthlyAmount),
      months: Math.round(safeNum(subsidyIn.months, base.subsidy.months)),
    },
    promise: {
      enabled:
        typeof promiseIn.enabled === 'boolean'
          ? promiseIn.enabled
          : base.promise.enabled,
      title:
        typeof promiseIn.title === 'string' && promiseIn.title.trim()
          ? promiseIn.title.trim()
          : base.promise.title,
      totalMonths,
      currentMonth,
      targetCoverMinPct: Math.min(
        100,
        Math.round(safeNum(promiseIn.targetCoverMinPct, base.promise.targetCoverMinPct))
      ),
      targetCoverMaxPct: Math.min(
        100,
        Math.round(safeNum(promiseIn.targetCoverMaxPct, base.promise.targetCoverMaxPct))
      ),
      note:
        typeof promiseIn.note === 'string'
          ? promiseIn.note.trim()
          : base.promise.note,
    },
    fixedBills,
    dailyOtherSpend,
    monthlyLedgers:
      input.monthlyLedgers && typeof input.monthlyLedgers === 'object'
        ? (input.monthlyLedgers as WalletData['monthlyLedgers'])
        : {},
    incomes: Array.isArray(input.incomes) ? (input.incomes as WalletData['incomes']) : [],
    sim: {
      monthlyEarn: safeNum(simIn.monthlyEarn, Math.round(computedBaseSpend * 0.35)),
      monthlySpend: safeNum(simIn.monthlySpend, computedBaseSpend || base.sim.monthlySpend),
      includeEquity:
        typeof simIn.includeEquity === 'boolean'
          ? simIn.includeEquity
          : typeof simIn.includeStock === 'boolean'
            ? simIn.includeStock
            : true,
      includeSubsidy:
        typeof simIn.includeSubsidy === 'boolean'
          ? simIn.includeSubsidy
          : typeof simIn.includeUnemployment === 'boolean'
            ? simIn.includeUnemployment
            : true,
    },
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : new Date().toISOString(),
    updatedBy: input.updatedBy === 'viewer' ? 'viewer' : 'admin',
  };
}
