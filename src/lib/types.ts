export type UserRole = 'admin' | 'viewer';
export type LedgerMode = 'family' | 'solo';
export type StorageMode = 'upstash' | 'redis' | 'file' | 'browser';

export type IncomeCategory =
  | '接小活 / 自由职业'
  | '做产品 / 咨询收入'
  | '补贴 / 失业金'
  | '存款理财利息'
  | '伴侣 / 家人收入'
  | '资产变现';

export type ExpenseCategory =
  | '固定账单'
  | '日常吃穿'
  | '家人 / 育儿'
  | '交通出行'
  | '保险医疗'
  | '人情礼物'
  | '其他花销';

export interface FixedBillItem {
  id: string;
  name: string;
  amount: number;
}

export interface IncomeRecord {
  id: string;
  month?: string; // YYYY-MM
  date: string;   // YYYY-MM-DD
  amount: number;
  category: IncomeCategory;
  note: string;
}

export interface ExpenseRecord {
  id: string;
  month: string; // YYYY-MM
  date: string;  // YYYY-MM-DD
  name: string;
  category: ExpenseCategory;
  amount: number;
  isFixed?: boolean;
  note?: string;
}

export interface MonthlyLedgerRecord {
  month: string; // YYYY-MM
  expenses: ExpenseRecord[];
  note?: string;
  savedAt: string;
}

export interface WalletData {
  schemaVersion: 2;
  mode: LedgerMode;
  onboardingDone: boolean;
  familyName: string;
  subtitle: string;
  startDate: string; // YYYY-MM-DD
  buckets: {
    emergencyTarget: number;
    emergencyMoney: number;
    livingMoney: number;
    spareCash: number;
  };
  equity: {
    enabled: boolean;
    label: string;
    preTax: number;
    afterTaxRate: number; // 0 ~ 1
  };
  debt: {
    enabled: boolean;
    label: string;
    balance: number;
    rate: number; // 年利率 %
    totalMonths: number;
    paidMonths: number;
    monthly: number;
  };
  subsidy: {
    enabled: boolean;
    label: string;
    monthlyAmount: number;
    months: number;
  };
  promise: {
    enabled: boolean;
    title: string;
    totalMonths: number;
    currentMonth: number;
    targetCoverMinPct: number;
    targetCoverMaxPct: number;
    note: string;
  };
  fixedBills: FixedBillItem[];
  dailyOtherSpend: number;
  monthlyLedgers: Record<string, MonthlyLedgerRecord>;
  incomes: IncomeRecord[];
  sim: {
    monthlyEarn: number;
    monthlySpend: number;
    includeEquity: boolean;
    includeSubsidy: boolean;
  };
  updatedAt: string;
  updatedBy: UserRole;
}

export interface WalletSnapshot {
  id: string;
  savedAt: string;
  savedBy: UserRole;
  summary: string;
  data: WalletData;
}
