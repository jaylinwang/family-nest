# Family Nest · 过渡期钱袋子

[![CI](https://github.com/jaylinwang/family-nest/actions/workflows/ci.yml/badge.svg)](https://github.com/jaylinwang/family-nest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-16a34a)](https://family-nest-nu.vercel.app)

> 面向**离职转型、自由职业、独立开发与 Gap Year** 的开源家庭/个人财务安全感账本 + AI 规划 Skill。
>
> **在线演示站**：https://family-nest-nu.vercel.app （纯浏览器本地隔离，免登录直接体验家庭版/个人版示例）
> **English README**: [README.en.md](./README.en.md)

大多数记账软件都在教你怎么分类每一杯奶茶，但在你决定辞职、转自由职业或开始做自己项目的那个节点，真正让你和家人睡不着觉的只有三个问题：

1. **不动应急备用金，家里的钱到底稳稳够花多久？**
2. **这个月新挣的小活/副业，帮家里多顶了几天生活费？**
3. **如果探索期到期还没跑出来，退路在哪、手里还剩多少钱？**

**Family Nest** 就是为了回答这三个问题而生：没有金融黑话，支持手机 PWA 当原生 App 用，自带给伴侣看的「一页安心视图」，并且**数据 100% 掌握在你自己手里**。

---

## 核心特性

- **通俗人话，拒绝焦虑**：没有「现金跑道」「净消耗」「沙盘」等黑话；默认将**应急备用金**单独锁定不动，直观展示「稳稳够花几年几个月」和「够花到哪年哪月」。
- **双模式自适应**：
  - **家庭双人版**：自带「我来看（极简一页安心版）」和「我来记账」双角色入口，一键复制安心简报发微信给伴侣。
  - **个人独行版**：单身裸辞 / 独立开发 / Gap Year 极简视图，自动隐藏伴侣相关文案。
- **模块化开关，不强绑任何场景**：股票/RSU、房贷/大额负债、失业金/过渡期补贴、过渡期约定全部支持自由开关与自定义参数。
- **按月记账 + 实时压力测试**：新月份自动带入固定账单，支持随手记花销与新收入；拉动滑块随时试算不同月收入/花销下的底线。
- **自带开源 AI Agent Skill（`transition-planner`）**：安装后让 AI 陪你用 5 分钟盘清家底、核查本地灵活就业社保与失业金、写出给伴侣看的规划文档，并**一键导出 `family-nest-init.json` 导入账本**。
- **零门槛到私有云的 4 种存储方式**：
  1. **纯浏览器本地模式**（零后端，打开即用，支持 JSON 导入/导出）
  2. **Vercel + Upstash Redis 免费持久化**（多端同步 + 自定义域名 + 口令保护）
  3. **Docker / NAS 本地 JSON 持久化**（适合群晖、飞牛等家庭 NAS）
  4. **标准 Redis TCP**（适合已有自建 Redis 的服务器）

---

## 快速开始

### 方式一：本地直接运行（1 分钟体验）

```bash
git clone https://github.com/jaylinwang/family-nest.git
cd family-nest
npm install
npm run dev
```

打开 `http://localhost:3000`，默认自动弹出 3 步初始化向导，也可跳过直接用示例账本逛逛。

### 方式二：Vercel 一键私有部署（推荐给手机/多端使用）

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjaylinwang%2Ffamily-nest&env=FAMILY_PASSCODE,SESSION_SECRET&envDescription=%E9%85%8D%E7%BD%AE%E5%AE%B6%E5%BA%AD%E8%AE%BF%E9%97%AE%E5%8F%A3%E4%BB%A4%E4%B8%8E%E4%BC%9A%E8%AF%9D%E5%AF%86%E9%92%A5%EF%BC%88%E7%95%99%E7%A9%BA%E5%88%99%E4%BB%A5%E7%BA%AF%E6%B5%8F%E8%A7%88%E5%99%A8%E6%9C%AC%E5%9C%B0%E6%A8%A1%E5%BC%8F%E8%BF%90%E8%A1%8C%EF%BC%89)

1. 点击上方按钮克隆并部署到你自己的 Vercel 账号；
2. 在环境变量中填入：
   - `FAMILY_PASSCODE`：你和家人共用的登录口令；
   - `SESSION_SECRET`：任意 16 位以上随机字符串（可用 `openssl rand -hex 24` 生成）；
3. 在 Vercel 项目的 **Storage / Marketplace** 中免费添加一个 **Upstash Redis** 并绑定到项目（自动注入 `KV_REST_API_URL` / `KV_REST_API_TOKEN`），重新部署即开启永久云端持久化与 20 次历史快照回滚。
4. 手机 Safari / Chrome 打开部署域名 → 「添加到主屏幕」，即可作为独立 PWA App 使用。

> **零数据库模式提示**：如果你在 Vercel 上不绑定任何数据库且不设口令，Family Nest 会自动以**纯浏览器 LocalStorage 模式**运行，适合快速搭建公开 Demo 或单机试用。

### 方式三：Docker / NAS 自托管（群晖 / 飞牛 / VPS）

```bash
git clone https://github.com/jaylinwang/family-nest.git
cd family-nest
FAMILY_PASSCODE=your-secret-passcode SESSION_SECRET=$(openssl rand -hex 24) docker compose up -d
```

数据会持久化保存在宿主机 `./data/family-nest.json`，安全留在自家设备里。

---

## 使用内置开源 AI Skill：`transition-planner`

仓库内置了标准化的 Agent Skill：[skills/transition-planner/SKILL.md](./skills/transition-planner/SKILL.md)，兼容 **Antigravity、Claude Code、Cursor、Codex** 等主流 AI 编程工具。

### 安装方式

将 `skills/transition-planner` 目录复制到你常用工具的全局或项目 `skills/` 目录即可，例如：

```bash
# 示例：复制到个人 Agent 技能目录
cp -r skills/transition-planner ~/.agents/skills/transition-planner
```

### 使用流程

对你的 AI 助手说：

> 「用 transition-planner 帮我做一次离职过渡期的家庭财务规划」

AI 会用 5 个轻量步骤陪你完成：
1. 确认家庭版/个人版、所在城市与计划起点；
2. 拆解应急备用金、可花活钱、股票/基金与房贷负债；
3. 按你的城市核查灵活就业社保与失业金避坑清单；
4. 输出 0 收入 / 半自给压力测试与给伴侣看的通俗规划文档；
5. **生成 `family-nest-init.json`** —— 打开 Family Nest → 点击「导入 JSON 配置」即可 1 秒开用。

---

## 环境变量说明

完整模板见 [.env.example](./.env.example)：

| 变量名 | 是否必填 | 说明 |
| --- | --- | --- |
| `FAMILY_PASSCODE` | 选填 | 访问口令。填写后开启登录保护；留空则免密进入 |
| `SESSION_SECRET` | 选填 | 会话 HMAC 签名密钥（建议 ≥16 位随机串） |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | 选填 | Upstash Redis REST 凭证（Vercel Marketplace 自动注入） |
| `REDIS_URL` | 选填 | 标准 Redis TCP 连接串 |
| `DATA_FILE_PATH` | 选填 | 服务端 JSON 文件存储路径（Docker/NAS 默认 `/app/data/family-nest.json`） |
| `NEXT_PUBLIC_DEMO_MODE` | 选填 | 设为 `1` 时启用公开在线演示站模式（免密、纯浏览器隔离、预载双场景样例并开放 SEO） |

---

## 技术栈与架构

- **框架**：Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS
- **纯计算内核**：[src/lib/calc.ts](./src/lib/calc.ts) 无任何 UI / 框架耦合，方便二次开发或接入其他客户端
- **多后端存储层**：[src/lib/storage.ts](./src/lib/storage.ts) 自动探测 Upstash / Redis / File / Browser 四种模式，自带最近 20 次操作快照与一键回滚
- **安全机制**：HttpOnly Session Cookie + 30 分钟服务端 Token 过期 + 内存防爆破限流 + `noindex` 防搜索引擎收录

---

## Roadmap

- [x] 家庭双人版 / 个人独行版双模式自适应
- [x] 首次打开 3 步初始化向导 & JSON 导入导出
- [x] Vercel / Upstash / Docker NAS / 纯浏览器 4 种运行模式
- [x] 开源 `transition-planner` Agent Skill
- [ ] 多币种支持（CNY / USD / HKD）
- [ ] 月度收支趋势图与年度复盘报告
- [ ] 托管云服务版本（无需自部署，开箱即用，视社区反馈评估）

---

## License

[MIT](./LICENSE) © 2026 Family Nest Contributors
