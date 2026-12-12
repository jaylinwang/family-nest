# `family-nest-init.json` 数据结构规范（schemaVersion: 2）

Family Nest 支持在首次向导或「钱袋 → 导入 JSON」中直接导入本格式文件。缺失字段会自动用默认值补全并校验边界。

```jsonc
{
  "schemaVersion": 2,
  "mode": "family",               // "family"（家庭双人版） | "solo"（个人独行版）
  "onboardingDone": true,
  "familyName": "家里的钱袋子",     // 顶部标题
  "subtitle": "过渡期家庭财务安心账本",
  "startDate": "2026-06-01",      // YYYY-MM-DD，开始记账日期（之前的月份自动计 ¥0）
  "buckets": {
    "emergencyTarget": 200000,    // 应急备用金目标（元）
    "emergencyMoney": 200000,     // 应急备用金实存（元，不动用）
    "livingMoney": 300000,        // 日常家用/过渡活钱（元）
    "spareCash": 100000           // 多余备用现钱（元）
  },
  "equity": {
    "enabled": true,              // 无股票/基金时设为 false，界面自动隐藏
    "label": "待变现股票 / 基金",
    "preTax": 200000,             // 税前估值（元）
    "afterTaxRate": 0.75          // 税后折算率（0.1 ~ 1）
  },
  "debt": {
    "enabled": true,              // 无房贷/大额负债时设为 false，界面自动隐藏
    "label": "房贷",
    "balance": 800000,            // 剩余本金（元）
    "rate": 3.3,                  // 年利率（%）
    "totalMonths": 120,           // 总剩余期数（月）
    "paidMonths": 0,              // 过渡后已还期数（月）
    "monthly": 8000               // 每月月供（元）
  },
  "subsidy": {
    "enabled": true,              // 是否有失业金或过渡期固定补贴
    "label": "过渡期失业金",
    "monthlyAmount": 2000,        // 每月金额（元）
    "months": 12                  // 可领月数
  },
  "promise": {
    "enabled": false,             // 可选定制模块，默认 false；开启后展示首页约定进度卡
    "title": "咱俩的过渡期约定",    // 自定义约定标题
    "totalMonths": 12,            // 约定探索总月数
    "currentMonth": 1,            // 当前第几月（从 1 开始）
    "targetCoverMinPct": 30,      // 目标自给下限（%），设为 0 表示不设收入门槛
    "targetCoverMaxPct": 50,      // 目标自给上限（%）
    "note": "到期如果还没达到自给目标，就按约定回归稳定工作，绝不硬撑。"
  },
  "fixedBills": [
    { "id": "f1", "name": "房贷 / 房租", "amount": 8000 },
    { "id": "f2", "name": "灵活就业社保", "amount": 2600 },
    { "id": "f3", "name": "物业 / 水电 / 话费", "amount": 900 }
  ],
  "dailyOtherSpend": 6500,        // 除固定账单外的平时月均日常预算（元）
  "monthlyLedgers": {},           // 按月保存的实记花销（初始留空对象）
  "incomes": [],                  // 收入记录数组（初始留空数组）
  "sim": {
    "monthlyEarn": 6000,          // 压力测试默认假设月收入（元）
    "monthlySpend": 18000,        // 压力测试默认假设月花销（元）
    "includeEquity": true,
    "includeSubsidy": true
  }
}
```

## 校验规则
- 所有金额单位均为**人民币元（整数或小数）**，不是万元。
- `startDate` 必须为 `YYYY-MM-DD`。
- `afterTaxRate` 为 0~1 小数（如 `0.7` 表示 70%）。
- 仅在用户有明确需求时才启用 `equity`、`debt`、`subsidy`，不需要的模块把 `enabled` 设为 `false`，界面会保持极致简洁。
