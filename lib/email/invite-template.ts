/**
 * Formal invite email (shared by the resend-invite fallback that sends
 * from the admin's own mailbox). HTML mirrors docs/EMAIL_TEMPLATES.md,
 * the template pasted into Supabase Auth: table layout, inline styles,
 * 邻客咨询 logo served from the app /api/logo route. The action link only
 * ever appears inside the email itself.
 */
export const INVITE_EMAIL_SUBJECT = "欢迎加入 Link-HR 工作台 V1.1";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function inviteEmailText(link: string): string {
  return [
    "未来，已送达。",
    "",
    "欢迎加入 Link-HR 工作台 V1.1。",
    "批量触达。AI 起草。您来发送。",
    "",
    "点击链接设置密码并开始使用：",
    link,
    "",
    "链接有时效。过期了，联系管理员重发。",
    "不是您？忽略就好。",
    "",
    "祝您工作顺利",
    "Josiah · Calloway",
    "",
    "Link-HR 工作台 · Recruit Mail",
  ].join("\n");
}

export function inviteEmailHtml(link: string, appUrl: string): string {
  const href = escapeHtml(link);
  const logoUrl = escapeHtml(appUrl.replace(/\/+$/, "") + "/api/logo");
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">未来，已送达。欢迎加入 Link-HR 工作台 V1.1。</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f3f7;margin:0;padding:0">
  <tr>
    <td align="center" style="padding:40px 16px">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#ffffff;border:1px solid #e6e8f0;border-radius:28px">
        <tr>
          <td style="padding:40px 40px 8px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <img src="${logoUrl}" alt="邻客咨询 Link-HR Recruitment" width="220" style="display:block;margin:0 auto;width:220px;max-width:80%;height:auto;border:0">
            <p style="margin:14px 0 0;font-size:12px;letter-spacing:0.14em;color:#8a8a92">RECRUIT MAIL · V1.1</p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 40px 0;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <h1 style="margin:0;font-size:25px;line-height:1.4;font-weight:600;color:#1d1d1f">未来，已送达。</h1>
            <p style="margin:14px 0 0;font-size:16px;line-height:1.7;color:#42424a">欢迎加入 Link-HR 工作台 V1.1。</p>
            <p style="margin:10px 0 0;font-size:15px;line-height:1.8;color:#6e6e73">批量触达。AI 起草。您来发送。</p>
            
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:28px 40px 4px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <a href="${href}" target="_blank" rel="noopener" style="display:inline-block;background-color:#1d1d1f;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:999px;font-size:15px;font-weight:600">开始使用</a>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 40px 0;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <p style="margin:0;font-size:12px;line-height:1.7;color:#8a8a92">按钮打不开？复制链接到浏览器打开：</p>
            <p style="margin:4px 0 0;font-size:12px;line-height:1.6;word-break:break-all"><a href="${href}" target="_blank" rel="noopener" style="color:#6e6e73;text-decoration:underline;word-break:break-all">${href}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px 0;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#6e6e73">链接有时效。过期了，联系管理员重发。</p>
            <p style="margin:6px 0 0;font-size:13px;line-height:1.7;color:#6e6e73">不是您？忽略就好。</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px 36px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td style="border-top:1px solid #eceef4;padding-top:22px;text-align:center">
                <p style="margin:0;font-size:15px;color:#1d1d1f">祝您工作顺利</p>
                <p style="margin:8px 0 0;font-size:14px;color:#42424a">Josiah · Calloway</p>
                <p style="margin:18px 0 0;font-size:12px;color:#a1a1aa">Link-HR 工作台 · Recruit Mail</p>
              </td></tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

export function buildInviteEmail(link: string, appUrl: string) {
  return {
    subject: INVITE_EMAIL_SUBJECT,
    text: inviteEmailText(link),
    html: inviteEmailHtml(link, appUrl),
  };
}
