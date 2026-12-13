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
未登录访问首页及业务页面会跳转 `/login`（P0-01 服务端页面保护）；未配置 Supabase 时业务 API 会返回 `CONFIG_MISSING`，不会伪造成功。V1.1.0 状态见 `docs/V1_1_FINAL_AUDIT.md`：Preview 已 READY，邀请/Gmail 单发/DeepSeek 已真实验证，批量队列真实发送待修复部署后复测，视觉 ACCEPTED 待负责人确认。

## 检查
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## 文档
见 `docs/`：PRD、ARCHITECTURE、DATABASE_SCHEMA、API_CONTRACT、SECURITY、TEST_PLAN、PROGRESS、RISKS、HANDOFF、DEPLOYMENT、OAUTH_SETUP、EMAIL_PROVIDER_SETUP、V1_1_FINAL_AUDIT、V1_1_TEST_REPORT、V1_1_VISUAL_ACCEPTANCE、V1_1_RELEASE_CHECKLIST。
