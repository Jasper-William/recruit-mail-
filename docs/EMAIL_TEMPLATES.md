# Auth Email Templates（待用户在 Supabase 后台配置，未配置/未验证）

邀请邮件由 Supabase Auth 发送。默认模板是英文且发件人显示
`Supabase Auth <noreply@mail.app.supabase.io>`。要改成正式中文模板，
由项目所有者在 Supabase 后台操作，代码仓库无法代改：

Supabase Dashboard -> Authentication -> Email Templates -> **Invite user**

把 Subject 与 Message body 替换为下面内容后保存。`{{ .ConfirmationURL }}`
是 Supabase 的邀请链接占位符，必须原样保留，不要改成固定地址。

文案由产品所有者指定：欢迎加入 Link-HR 工作台 V1.1，落款
Josiah · Calloway。邮件 HTML 使用表格布局 + 全内联样式，不依赖外部
CSS / JS / 图片；品牌圆点用纯色背景兜底、渐变增强（不支持渐变的
客户端会自动退回纯色），保证主流邮箱客户端（Gmail / Outlook /
QQ 邮箱 / Apple Mail）兼容。

## Subject

```
欢迎加入 Link-HR 工作台 V1.1
```

## Message body (HTML)

```html
<div style="display:none;max-height:0;overflow:hidden;opacity:0">未来，已送达。欢迎加入 Link-HR 工作台 V1.1。</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f3f7;margin:0;padding:0">
  <tr>
    <td align="center" style="padding:40px 16px">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#ffffff;border:1px solid #e6e8f0;border-radius:28px">
        <tr>
          <td style="padding:40px 40px 8px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <img src="https://recruit-mail-git-feature-full-stack-v1-link-bd09.vercel.app/api/logo" alt="邻客咨询 Link-HR Recruitment" width="220" style="display:block;margin:0 auto;width:220px;max-width:80%;height:auto;border:0">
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
            <a href="{{ .ConfirmationURL }}" target="_blank" rel="noopener" style="display:inline-block;background-color:#1d1d1f;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:999px;font-size:15px;font-weight:600">开始使用</a>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 40px 0;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif">
            <p style="margin:0;font-size:12px;line-height:1.7;color:#8a8a92">按钮打不开？复制链接到浏览器打开：</p>
            <p style="margin:4px 0 0;font-size:12px;line-height:1.6;word-break:break-all"><a href="{{ .ConfirmationURL }}" target="_blank" rel="noopener" style="color:#6e6e73;text-decoration:underline;word-break:break-all">{{ .ConfirmationURL }}</a></p>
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
</table>
```

## 发件人名称

模板只改主题与正文；发件人显示为 Recruit Mail（或 Link-HR 工作台）
需要自定义 SMTP，见 `docs/DEPLOYMENT.md` 的 "Custom SMTP for auth
email" 待办。两者都配置完成前，邀请邮件仍是 Supabase 默认发件人，
不要对外声称已完成品牌化。状态：文案已准备（IMPLEMENTED），后台
配置与真实收信验证 NOT VERIFIED。
