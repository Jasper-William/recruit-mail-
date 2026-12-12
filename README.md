# Recruit Mail

招聘顾问的邮件工作台：固定话术批量发送（不调用 AI），以及基于 JD / 简历的 DeepSeek 个性化邮件生成（草稿审核后单封发送）。

## 技术栈
Next.js App Router · TypeScript · Tailwind CSS · Supabase (Auth/PostgreSQL/RLS) · DeepSeek API · Microsoft Graph · Gmail API · SMTP (Nodemailer) · PostgreSQL 队列 · Vercel

## 本地运行
```bash
npm install
cp .env.example .env.local   # 填入真实值，切勿提交
npm run dev
```
未登录访问首页及业务页面会跳转 `/login`（P0-01 服务端页面保护）；未配置 Supabase 时业务 API 会返回 `CONFIG_MISSING`，不会伪造成功。首页视觉验收仍为 BLOCKED：尚无真实浏览器截图对照 `docs/DESIGN_REFERENCE.png`。

## 检查
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## 文档
见 `docs/`：PRD、ARCHITECTURE、DATABASE_SCHEMA、API_CONTRACT、SECURITY、TEST_PLAN、PROGRESS、RISKS、HANDOFF、DEPLOYMENT、OAUTH_SETUP、EMAIL_PROVIDER_SETUP。
