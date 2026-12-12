# Security & Privacy Policy

## 隐私原则

Family Nest 是一个 **Privacy-First（隐私优先）** 的自托管应用：

- **零遥测 / 零追踪**：应用本身不包含任何第三方分析统计脚本，不会向开发者或任何第三方上报你的资产、负债或收支数据。
- **数据完全归你所有**：
  - 在纯浏览器模式（含在线 Demo 站）下，数据仅保存在你当前设备的 `localStorage` 中，绝不上传服务端。
  - 在自托管模式（Vercel + Upstash / Docker / NAS）下，数据仅保存在你自己的数据库或宿主机文件中。
- **私有部署防收录**：未开启 `NEXT_PUBLIC_DEMO_MODE=1` 时，页面自动输出 `noindex, nofollow` 元标签。

## 自托管安全建议

1. 部署到公网时，务必配置强口令 `FAMILY_PASSCODE` 和不少于 16 位的随机 `SESSION_SECRET`（推荐 `openssl rand -hex 24`）。
2. 请始终通过 HTTPS 访问你的实例（Vercel 默认提供 HTTPS；Docker/NAS 公网暴露请配合反代证书或内网 VPN/Tailscale）。
3. 建议定期使用「钱袋与设置 → 导出 JSON」留存本地冷备份。

## 漏洞反馈

如果你发现任何安全问题（例如会话鉴权、XSS、CSRF 等），请通过 GitHub Security Advisories 或联系维护者私下披露，不要在公开 Issue 中直接贴出利用方式。
