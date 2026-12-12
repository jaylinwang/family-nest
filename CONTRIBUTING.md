# 参与贡献 · Contributing to Family Nest

欢迎提交 Issue 和 Pull Request！Family Nest 致力于用最通俗、零焦虑的方式，帮助处于离职转型、自由职业或独立开发过渡期的家庭与个人管好底气与收支。

## 欢迎的贡献方向

- **产品体验与交互优化**：更好的移动端 PWA 手感、无障碍体验、深色模式打磨。
- **多币种与国际化**：支持 USD / HKD / EUR 等币种与完整英文界面。
- **`transition-planner` Skill 增强**：更细致的过渡期财务核查项、更多城市社保/医保避坑通用提示。
- **部署模板**：更多 NAS / Docker / 自托管平台的部署说明。

## 本地开发流程

```bash
git clone https://github.com/jaylinwang/family-nest.git
cd family-nest
npm install
npm run dev
```

提交 PR 前请确认以下命令通过：

```bash
npm run typecheck
npm run build
```

## 文案与设计约定

1. **避免制造焦虑或金融黑话**：在面向家人/伴侣的界面文案中，使用日常通俗表述（如「应急备用金」「稳稳够花多久」「本月新挣」），避免使用「救命钱」「现金跑道」「净消耗」等词汇。
2. **保持隐私默认开启**：任何新增功能都不得向第三方发送用户财务数据或埋点统计。
3. **默认配置保持中性脱敏**：不要在仓库默认数据或示例中写入特定个人的真实敏感财务信息。
