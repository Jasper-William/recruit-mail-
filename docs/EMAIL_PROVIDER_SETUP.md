# Email Provider Setup

- Outlook/Gmail: see OAUTH_SETUP.md. Test with dedicated test accounts first; check revoke + re-auth.
- SMTP: use the provider's app password (not the main account password where app passwords exist). Common settings: 587 + STARTTLS (secure off), or 465 + SSL/TLS (secure on).
- Sending limits differ per provider/account; Recruit Mail queues per recipient and records ACCEPTED/FAILED/UNKNOWN distinctly. ACCEPTED is not delivery.
- Before any real-candidate send: owner-approved test mailbox, suppression list review, and provider limit confirmation.
