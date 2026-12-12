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
未配置 Supabase 时首页可用于视觉验收（显示“未连接邮箱”），业务 API 会返回 `CONFIG_MISSING`，不会伪造成功。

## 检查
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## 文档
见 `docs/`：PRD、ARCHITECTURE、DATABASE_SCHEMA、API_CONTRACT、SECURITY、TEST_PLAN、PROGRESS、RISKS、HANDOFF、DEPLOYMENT、OAUTH_SETUP、EMAIL_PROVIDER_SETUP。
