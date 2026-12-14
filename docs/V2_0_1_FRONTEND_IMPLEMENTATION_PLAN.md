# Link-HR V2.0.1 — Frontend Implementation Plan

| Field | Value |
|---|---|
| Product | Link-HR |
| Version | V2.0.1 |
| Document | Frontend implementation plan |
| Status | Proposed implementation sequence |
| Existing baseline | Recruit Mail V1.1.0 |
| Framework | Next.js 16 / React 19 / TypeScript |
| Auth and data | Supabase Auth + PostgreSQL + Storage |
| Deployment | Vercel |

## 1. Implementation Guardrails

1. V1.1.0 remains the stable baseline. Do not silently change the current V1 email-login and invitation behavior.
2. Implement V2.0.1 behind a dedicated branch and Preview environment.
3. Reuse the existing Next.js, Supabase SSR and server-side authorization patterns where appropriate.
4. All authorization decisions are made server-side. Never trust client-supplied user IDs, roles or organization IDs.
5. Service-role credentials remain server-only.
6. Do not expose internal Supabase Auth aliases or initial passwords in logs, analytics or client-side diagnostics.
7. Do not run destructive production migrations as part of frontend development.
8. The frontend must consume real backend state. Do not fabricate counts, progress percentages or job status.

## 2. Target Architecture

### 2.1 Frontend layers

- App Shell: top navigation, workspace switcher, user menu and responsive layout.
- Authentication UI: username login and mandatory first-login password change.
- Dashboard: greeting and two primary action cards.
- Profile UI: avatar, display name, login username and password settings.
- Organization Administration UI: member list, account creation, reset and disable actions.
- Shared UI system: glass surfaces, dialogs, drawers, forms, toasts, skeletons and empty states.
- Localization: centralized Simplified Chinese message resources.
- Theme: CSS variables and system appearance detection.

### 2.2 Authentication adaptation for Supabase

Supabase Auth's password sign-in uses an email or phone identifier; it does not provide a native username/password sign-in field.

Recommended V2.0.1 adapter:

1. The user enters a username and password in the Link-HR login page.
2. A server-side route validates and normalizes the username.
3. The route looks up the user's internal Auth alias using a service-role database client.
4. The route calls Supabase Auth password sign-in with that internal alias and the supplied password, using the existing Supabase SSR cookie/session pattern.
5. The browser receives only the normal authenticated session cookies. The internal alias is never returned to the browser.
6. The server loads the profile and organization memberships, then enforces account status and must_change_password.

The internal Auth alias is a non-deliverable synthetic identifier generated from the user ID, not the user's real email address. A reserved non-deliverable domain may be used only after a development proof-of-concept confirms that Supabase Auth accepts it. No email invitation, confirmation or password-reset message is sent to this alias.

Do not implement a custom password hashing system or store passwords in Link-HR tables. Supabase Auth remains responsible for password hashing and session issuance.

### 2.3 Username identity model

Recommended profile fields:

| Field | Type | Purpose |
|---|---|---|
| login_username | TEXT | User's login identifier |
| auth_login_alias | TEXT | Internal Supabase Auth alias; server-only |
| display_name | TEXT | Editable name shown in the UI and greeting |
| avatar_path | TEXT | Private Storage object path |
| must_change_password | BOOLEAN | Forces first-login password change |
| password_changed_at | TIMESTAMPTZ | Password-change audit timestamp |

The existing profiles.display_name field should be reused if present. The existing profiles.email field must not be presented as the login username. Decide whether it remains an optional contact email for legacy compatibility; new username-only accounts must not be forced to provide a real email address.

Username normalization:
- Trim leading and trailing whitespace.
- Normalize to lowercase for uniqueness checks.
- Recommended allowed characters: letters, digits, period, underscore and hyphen.
- Recommended length: 3–32 characters.
- Enforce uniqueness with a database unique constraint on the normalized value.
- Keep login_username separate from display_name.
- Username changes do not change the internal Auth alias.

The current product decision does not yet specify whether usernames are globally unique or organization-scoped. Default recommendation: global uniqueness because the login form has no workspace identifier and a user may belong to multiple organizations. If usernames should be organization-scoped, add a workspace code to login before implementation.

### 2.4 Organization authorization

- Account creation requires an active OWNER or ORG_ADMIN membership in the target organization.
- RECRUITER cannot create accounts or reset other users' passwords unless a separate permission is approved.
- The existing global profiles.role field is not a substitute for organization_memberships.role.
- The first platform owner must be provisioned through a controlled server-side bootstrap process.
- A user may belong to multiple organizations; the active workspace is selected after authentication.

## 3. Backend Contracts Required by the Frontend

### 3.1 Login

POST /api/auth/username-login

Request:
- username
- password

Behavior:
- Normalize username.
- Resolve the internal Auth alias server-side.
- Verify password through Supabase Auth.
- Set SSR session cookies.
- Return a generic authentication error for unknown usernames, incorrect passwords or disabled accounts.
- Apply rate limits by IP and normalized username.

### 3.2 Create account

POST /api/orgs/{organizationId}/members

Request:
- loginUsername
- displayName
- organizationRole

Response:
- userId
- loginUsername
- initialPassword (one-time response only)
- mustChangePassword: true

Behavior:
- Require active OWNER / ORG_ADMIN membership.
- Validate username uniqueness.
- Generate the password using a cryptographically secure random generator on the server.
- Create the Supabase Auth user and profile.
- Create the organization membership.
- Set must_change_password=true.
- Write an audit event without including the plaintext password.
- Return the plaintext initial password only in this response.

### 3.3 First-login password change

POST /api/auth/first-login/change-password

Request:
- newPassword

Behavior:
- Require a valid authenticated session.
- Require must_change_password=true.
- Update the password through Supabase Auth.
- Set must_change_password=false only after the Auth password update succeeds.
- Record password_changed_at.
- Invalidate or refresh relevant sessions according to the selected Supabase session strategy.

### 3.4 Reset password

POST /api/orgs/{organizationId}/members/{userId}/reset-password

Behavior:
- Require OWNER / ORG_ADMIN membership.
- Generate a new random password.
- Update the Auth password.
- Set must_change_password=true.
- Return the new password once.
- Never log the password.

### 3.5 Profile

PATCH /api/profile

Allowed fields:
- displayName

Avatar upload:
- Use a private profile avatar bucket.
- Validate image content, MIME and file size.
- Store the object path, not a permanent public URL.
- Generate authorized URLs for display.

PATCH /api/profile/login-username

Request:
- currentPassword or an equivalent recent re-authentication proof
- newUsername

Behavior:
- Validate current session and re-authentication.
- Normalize and validate the new username.
- Enforce uniqueness.
- Update the username atomically.
- Record an audit event.

### 3.6 Account status

PATCH /api/orgs/{organizationId}/members/{userId}/status

Allowed status:
- ACTIVE
- DISABLED

A disabled user must be denied by server-side guards even if an older browser session still exists.

## 4. Database and Storage Work

Create additive migrations only.

Required changes:
- Add login_username.
- Add auth_login_alias.
- Add avatar_path.
- Add must_change_password.
- Add password_changed_at.
- Add a normalized unique username index.
- Add or extend organization membership records and role checks.
- Add audit actions for account creation, username change, password reset, disable and re-enable.
- Configure a private avatar Storage bucket and its authorization rules.

Compatibility:
- Preserve existing profiles and email-account records.
- Do not reinterpret existing email_accounts as login identities.
- Do not expose synthetic Auth aliases as user contact addresses.
- Preserve existing V1 email login and invitation flows until the V2 release cutover.
- Backfill legacy users explicitly; do not assign every existing user to a company automatically.

## 5. Frontend Component Breakdown

### Phase 0 — Baseline and design tokens
- Confirm current V1.1.0 routes and components.
- Create V2 branch and Preview deployment.
- Add semantic color, spacing, radius, typography and motion tokens.
- Add light/dark system theme.
- Add Simplified Chinese message resources.
- Add reduced-motion support.

### Phase 1 — Authentication and account administration
- Replace the V2 login form with username/password fields.
- Implement username-login API integration.
- Implement generic login errors and rate-limit feedback.
- Build first-login password-change page.
- Build member-management page.
- Build create-account dialog.
- Build one-time initial-password reveal dialog with copy action.
- Build reset-password dialog.
- Build enable/disable controls.
- Build role selector using organization roles.
- Add route guards for must_change_password and disabled accounts.

### Phase 2 — Personal profile
- Build profile settings page.
- Build avatar uploader with preview, crop and validation.
- Build display-name editor.
- Build login-username editor with re-authentication.
- Build password-change form.
- Update the top navigation avatar and user menu.
- Update Dashboard greeting from the latest display_name.

### Phase 3 — Dashboard and application shell
- Build top navigation, not a left sidebar.
- Add workspace switcher where applicable.
- Add the “Hello, {display_name}” greeting.
- Add exactly two primary action cards in the initial Dashboard.
- Keep the homepage free of KPI grids, analytics charts and large activity feeds.
- Implement responsive behavior for desktop, tablet and mobile.
- Ensure the page remains minimal in both light and dark modes.

### Phase 4 — Chinese localization and interaction polish
- Move all first-party copy into centralized Simplified Chinese resources.
- Review validation, empty, loading, error and success messages.
- Standardize dialogs, drawers, Toasts and confirmation flows.
- Add keyboard navigation and focus states.
- Add reduced-motion behavior.
- Verify contrast on translucent surfaces.

### Phase 5 — Integration and regression
- Integrate with organization and candidate APIs.
- Verify account permissions on the server.
- Verify profile changes are reflected without a full re-login.
- Verify disabled accounts lose access.
- Run V1 email regression tests.
- Run production build and Preview smoke tests.

## 6. Security Requirements

- Use a cryptographically secure random generator for initial and reset passwords.
- Initial password should have at least 128 bits of entropy; target 24 random bytes encoded as base64url.
- Show the plaintext password once only.
- Never persist plaintext passwords.
- Never log passwords, internal Auth aliases or session tokens.
- Use generic login errors to reduce username enumeration.
- Rate-limit login attempts by IP and normalized username.
- Do not permanently lock an account solely from unauthenticated attempts; use bounded throttling to avoid denial-of-service abuse.
- Validate organization membership and role on every protected server operation.
- Keep service-role keys server-only.
- Do not trust client-supplied userId, role or organizationId.
- Keep avatar storage private and validate uploaded file contents.
- Do not send email to synthetic Auth aliases.

## 7. Test Plan

### Authentication
- Valid username/password login.
- Invalid password.
- Unknown username.
- Disabled account.
- Rate-limited login.
- First-login password-change enforcement.
- Session refresh after password change.
- Admin password reset.
- Username change and collision handling.

### Account administration
- OWNER can create organization member.
- ORG_ADMIN can create organization member.
- RECRUITER cannot create accounts.
- Admin cannot manage another organization's members.
- Initial password appears once and is absent from logs.
- Disabled account cannot call protected APIs.

### Profile
- Display name updates Dashboard greeting.
- Avatar upload accepts supported images.
- Invalid image MIME and oversized file are rejected.
- User cannot change another user's avatar or display name.
- Username changes require re-authentication.
- Username uniqueness is case-insensitive.

### Design and localization
- System light theme.
- System dark theme.
- Theme changes while the app is open.
- Simplified Chinese on all first-party screens.
- “Hello, {display_name}” uses the saved display name.
- Two primary Dashboard actions only.
- No KPI cards or charts on the first-release homepage.
- Keyboard navigation and focus visibility.
- Reduced-motion preference.

### Regression
- Existing V1.1.0 email connection remains functional.
- Existing email account credentials remain isolated from login identity.
- Existing email queue and send behavior are unchanged.
- Run lint, typecheck, unit tests, E2E tests and production build.

## 8. Release Sequence

1. Complete design and API contract review.
2. Implement schema changes in development.
3. Prove the username-to-Supabase-Auth adapter in a non-production Supabase project.
4. Implement admin account creation and first-login password change.
5. Implement profile and avatar editing.
6. Implement Dashboard shell and Chinese localization.
7. Integrate organization permissions.
8. Run security and regression tests.
9. Deploy to Vercel Preview.
10. Obtain product-owner acceptance.
11. Plan production migration and V2.0.1 cutover separately.

## 9. Release Blockers

Do not ship until:
- Supabase accepts the selected non-deliverable Auth alias strategy in the target project.
- Username uniqueness scope is confirmed.
- Initial-password one-time reveal and no-logging behavior is tested.
- First-login password-change enforcement is tested on both pages and APIs.
- Organization role checks are enforced server-side.
- V1.1.0 email regression tests pass.
- The Chinese-language and system-theme acceptance checks pass.
