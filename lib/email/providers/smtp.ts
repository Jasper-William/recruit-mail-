import nodemailer from "nodemailer";
import { assertPublicSmtpHost } from "@/lib/security/smtp-guard";
import { ProviderError, type EmailProvider } from "./types";

export interface SmtpConfig {
  host: string; port: number; secure: boolean; username: string; password: string;
}

export function createSmtpProvider(config: SmtpConfig): EmailProvider {
  const transport = () =>
    nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: { user: config.username, pass: config.password },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });
  return {
    async testConnection() {
      await assertPublicSmtpHost(config.host, config.port);
      try {
        await transport().verify();
        return { ok: true as const };
      } catch {
        throw new ProviderError("SMTP_CONNECT_FAILED", "无法连接邮箱服务器，请检查配置", false);
      }
    },
    async sendEmail(input) {
      await assertPublicSmtpHost(config.host, config.port);
      try {
        const info = await transport().sendMail({
          from: input.fromEmail,
          to: input.toEmail,
          subject: input.subject,
          text: input.body,
          ...(input.html ? { html: input.html } : {}),
          headers: { "X-Recruit-Mail-Idempotency": input.idempotencyKey },
        });
        return { status: "ACCEPTED", providerMessageId: info.messageId ?? null };
      } catch (error) {
        const code = (error as { code?: string })?.code ?? "";
        if (["EAUTH", "EENVELOPE"].includes(code))
          throw new ProviderError("SMTP_REJECTED", "邮箱服务商拒绝了本次发送", false);
        if (["ECONNECTION", "ETIMEDOUT", "ESOCKET"].includes(code))
          throw new ProviderError("SMTP_UNKNOWN", "暂时无法确认邮件是否提交成功", false, true);
        throw new ProviderError("SMTP_FAILED", "邮件发送失败，请稍后重试", true);
      }
    },
  };
}
