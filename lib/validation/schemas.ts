import { z } from "zod";
import { isValidEmail } from "./recipients";

export const emailSchema = z.string().trim().max(254).refine(isValidEmail, "邮箱格式不正确");
export const subjectSchema = z.string().trim().min(1, "标题必填").max(300).refine((s) => !/[\r\n]/.test(s), "标题不能包含换行");
export const bodySchema = z.string().trim().min(1, "正文必填").max(20000);

export const aiGenerateSchema = z.object({
  mode: z.enum(["JD", "RESUME", "JD_RESUME"]),
  jdText: z.string().max(30000).optional().default(""),
  resumeText: z.string().max(30000).optional().default(""),
  candidateName: z.string().max(100).optional().default(""),
  candidateEmail: z.string().max(254).optional().default(""),
  jobTitle: z.string().max(200).optional().default(""),
  language: z.enum(["zh-CN", "en"]).default("zh-CN"),
  tone: z.enum(["professional", "friendly", "concise"]).default("professional"),
  purpose: z.enum(["invite", "intro", "role"]).default("invite"),
  additionalInstructions: z.string().max(1000).optional().default(""),
}).superRefine((v, ctx) => {
  if ((v.mode === "JD" || v.mode === "JD_RESUME") && !v.jdText.trim())
    ctx.addIssue({ code: "custom", path: ["jdText"], message: "请填写 JD 内容" });
  if ((v.mode === "RESUME" || v.mode === "JD_RESUME") && !v.resumeText.trim())
    ctx.addIssue({ code: "custom", path: ["resumeText"], message: "请填写简历内容" });
  if (v.candidateEmail && !isValidEmail(v.candidateEmail))
    ctx.addIssue({ code: "custom", path: ["candidateEmail"], message: "候选人邮箱格式不正确" });
});

export const sendEmailSchema = z.object({
  emailAccountId: z.string().uuid(),
  recipientEmail: emailSchema,
  subject: subjectSchema,
  body: bodySchema,
  source: z.enum(["MANUAL", "AI_ASSISTED"]).default("MANUAL"),
  idempotencyKey: z.string().min(8).max(128),
});

export const campaignCreateSchema = z.object({
  emailAccountId: z.string().uuid(),
  subject: subjectSchema,
  body: bodySchema,
  recipients: z.array(z.string().max(254)).min(1).max(5000),
  idempotencyKey: z.string().min(8).max(128),
});

export const smtpAccountSchema = z.object({
  emailAddress: emailSchema,
  host: z.string().trim().min(3).max(253),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean().default(false),
  username: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(512),
});

export const adminCreateUserSchema = z.object({
  email: emailSchema,
  role: z.enum(["ADMIN", "USER"]).default("USER"),
});
