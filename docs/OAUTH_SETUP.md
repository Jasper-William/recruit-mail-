# OAuth Setup

## Microsoft (Outlook)
1. Microsoft Entra admin center → App registrations → New registration.
2. Redirect URI (Web): `{APP_URL}/api/email-accounts/oauth/microsoft/callback` for each environment.
3. API permissions → Microsoft Graph → Delegated → `Mail.Send` only (plus default openid/profile/email/offline_access at authorize time).
4. Create a client secret; set `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` (`common` for personal+work, or your tenant ID), `MICROSOFT_REDIRECT_URI` in Vercel env.

## Google (Gmail)
1. Google Cloud Console → enable Gmail API → OAuth consent screen.
2. Create OAuth Client (Web); redirect URI `{APP_URL}/api/email-accounts/oauth/google/callback`.
3. Scope: `https://www.googleapis.com/auth/gmail.send` (sensitive; test users until verification completes).
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` in Vercel env.

Never paste client secrets into chat, GitHub issues or commits; use Vercel Environment Variables.
