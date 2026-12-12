'use client';

import { useState } from 'react';
import { createDefaultWalletData } from '@/lib/default-data';
import { fmtWan } from '@/lib/calc';
import type { LedgerMode, WalletData } from '@/lib/types';

interface OnboardingModalProps {
  initialData: WalletData;
  onComplete: (next: WalletData) => void;
  onSkipWithDemo: () => void;
  onRequestImport: () => void;
}

export default function OnboardingModal({
  initialData,
  onComplete,
  onSkipWithDemo,
  onRequestImport,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<WalletData>(initialData);

  function switchMode(nextMode: LedgerMode) {
    const preset = createDefaultWalletData(nextMode);
    setDraft({
      ...preset,
      startDate: draft.startDate || preset.startDate,
    });
  }

  function finish() {
    const baseFixed = draft.fixedBills.reduce((s, b) => s + Number(b.amount || 0), 0);
    const totalSpend = Math.max(1000, baseFixed + Number(draft.dailyOtherSpend || 0));
    onComplete({
      ...draft,
      onboardingDone: true,
      buckets: {
        ...draft.buckets,
        emergencyTarget: draft.buckets.emergencyMoney,
      },
      sim: {
        ...draft.sim,
        monthlySpend: totalSpend,
        monthlyEarn: Math.round(totalSpend * 0.35),
        includeEquity: draft.equity.enabled,
        includeSubsidy: draft.subsidy.enabled,
      },
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="初始化你的钱袋子"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border-t sm:border border-[var(--border)] shadow-2xl max-h-[90dvh] flex flex-col animate-sheet">
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-[var(--border)]" />
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--border)] shrink-0">
          <div>
            <h2 className="text-base font-bold">欢迎使用 Family Nest</h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              3 步填好底数，算出家里的钱稳稳够花多久（第 {step} / 3 步）
            </p>
          </div>
          <button
            type="button"
            onClick={onSkipWithDemo}
            className="h-9 px-3 rounded-xl text-xs bg-[var(--secondary)] text-[var(--secondary-foreground)] shrink-0 cursor-pointer"
          >
            先逛逛示例
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {step === 1 && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--muted-foreground)]">
                  1. 选择使用场景
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchMode('family')}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      draft.mode === 'family'
                        ? 'border-[var(--primary)] bg-[var(--secondary)] ring-1 ring-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--background)]'
                    }`}
                  >
                    <div className="text-sm font-semibold">👨‍👩‍👧 家庭双人版</div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-1">
                      自带伴侣「一页安心视图」与家庭约定
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('solo')}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      draft.mode === 'solo'
                        ? 'border-[var(--primary)] bg-[var(--secondary)] ring-1 ring-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--background)]'
                    }`}
                  >
                    <div className="text-sm font-semibold">🧭 个人独行版</div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-1">
                      单身裸辞、独立开发或 Gap Year 专用
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <label className="text-[var(--muted-foreground)]">账本名称</label>
                  <input
                    type="text"
                    value={draft.familyName}
                    onChange={(e) => setDraft((p) => ({ ...p, familyName: e.target.value }))}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[var(--muted-foreground)]">开始记账日期（离职/过渡起点）</label>
                  <input
                    type="date"
                    value={draft.startDate}
                    onChange={(e) => setDraft((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-sm num"
                  />
                </div>
              </div>

              <div className="rounded-2xl p-3.5 bg-[var(--secondary)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                  已经用开源 <strong className="text-[var(--foreground)]">transition-planner Skill</strong> 聊完并生成了 JSON？可以直接一键导入。
                </div>
                <button
                  type="button"
                  onClick={onRequestImport}
                  className="h-9 px-3.5 rounded-xl text-xs font-semibold bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] shrink-0 cursor-pointer"
                >
                  导入 JSON 配置
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">🛡️ 应急备用金（平时不动用，单位：元）</span>
                    <span className="font-semibold text-[var(--primary)] num">
                      = {fmtWan(draft.buckets.emergencyMoney)}
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    step={10000}
                    value={draft.buckets.emergencyMoney}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        buckets: { ...p.buckets, emergencyMoney: Math.max(0, Number(e.target.value || 0)) },
                      }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">💳 可用于过渡期开销的活钱存款（元）</span>
                    <span className="font-semibold text-[var(--primary)] num">
                      = {fmtWan(draft.buckets.livingMoney + draft.buckets.spareCash)}
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    step={10000}
                    value={draft.buckets.livingMoney + draft.buckets.spareCash}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        buckets: {
                          ...p.buckets,
                          livingMoney: Math.max(0, Number(e.target.value || 0)),
                          spareCash: 0,
                        },
                      }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-[var(--foreground)]">📈 有待变现股票 / RSU / 基金</span>
                    <input
                      type="checkbox"
                      checked={draft.equity.enabled}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          equity: { ...p.equity, enabled: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                  </label>
                  {draft.equity.enabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step={10000}
                        value={draft.equity.preTax}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            equity: { ...p.equity, preTax: Math.max(0, Number(e.target.value || 0)) },
                          }))
                        }
                        placeholder="税前市值（元）"
                        className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num"
                      />
                      <div className="flex items-center gap-1.5 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                        <span className="text-[var(--muted-foreground)] shrink-0">税后折算</span>
                        <input
                          type="number"
                          min={10}
                          max={100}
                          value={Math.round(draft.equity.afterTaxRate * 100)}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              equity: {
                                ...p.equity,
                                afterTaxRate: Math.min(1, Math.max(0.1, Number(e.target.value || 70) / 100)),
                              },
                            }))
                          }
                          className="w-full h-10 bg-transparent text-right text-sm num font-semibold focus:outline-none"
                        />
                        <span className="text-[var(--muted-foreground)]">%</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-[var(--foreground)]">🏠 有房贷或其他大额分期负债</span>
                    <input
                      type="checkbox"
                      checked={draft.debt.enabled}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          debt: { ...p.debt, enabled: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                  </label>
                  {draft.debt.enabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step={10000}
                        value={draft.debt.balance}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            debt: { ...p.debt, balance: Math.max(0, Number(e.target.value || 0)) },
                          }))
                        }
                        placeholder="剩余本金（元）"
                        className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        step={500}
                        value={draft.debt.monthly}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            debt: { ...p.debt, monthly: Math.max(0, Number(e.target.value || 0)) },
                          }))
                        }
                        placeholder="每月月供（元）"
                        className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num"
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--foreground)]">每月必交固定账单</span>
                  <span className="text-[var(--muted-foreground)] num">
                    小计 {fmtWan(draft.fixedBills.reduce((s, b) => s + b.amount, 0))}
                  </span>
                </div>
                {draft.fixedBills.map((bill, idx) => (
                  <div key={bill.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={bill.name}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          fixedBills: p.fixedBills.map((b, i) =>
                            i === idx ? { ...b, name: e.target.value } : b
                          ),
                        }))
                      }
                      className="flex-1 h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      step={100}
                      value={bill.amount}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          fixedBills: p.fixedBills.map((b, i) =>
                            i === idx ? { ...b, amount: Math.max(0, Number(e.target.value || 0)) } : b
                          ),
                        }))
                      }
                      className="w-28 h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm text-right num font-medium"
                    />
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                <label className="text-[var(--muted-foreground)]">其他日常吃穿月预算（元）</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step={500}
                  value={draft.dailyOtherSpend}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      dailyOtherSpend: Math.max(0, Number(e.target.value || 0)),
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm num font-semibold"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">
                      🤝 定制过渡期约定（可选）
                    </div>
                    <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                      不是每个家庭都需要，有探索期限或止损约定时再开启
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.promise.enabled}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        promise: { ...p.promise, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[var(--primary)] shrink-0"
                  />
                </label>

                {draft.promise.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      value={draft.promise.title}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          promise: { ...p.promise, title: e.target.value },
                        }))
                      }
                      placeholder="约定标题（如 1 年自主探索约定）"
                      className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
                    />
                    <div className="flex items-center gap-1.5 px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                      <span className="text-[var(--muted-foreground)] shrink-0">约定期限</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={60}
                        value={draft.promise.totalMonths}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            promise: {
                              ...p.promise,
                              totalMonths: Math.max(1, Math.min(60, Number(e.target.value || 12))),
                            },
                          }))
                        }
                        className="w-full h-10 bg-transparent text-right text-sm num font-semibold focus:outline-none"
                      />
                      <span className="text-[var(--muted-foreground)]">个月</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[var(--border)] flex items-center justify-between gap-2 safe-sheet-bottom shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="h-11 px-4 rounded-2xl text-sm font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer"
            >
              上一步
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="h-11 px-6 rounded-2xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer"
            >
              下一步
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="h-11 px-6 rounded-2xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer"
            >
              生成我的钱袋子
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
