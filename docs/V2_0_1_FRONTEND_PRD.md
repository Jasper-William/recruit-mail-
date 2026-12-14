# Link-HR V2.0.1 — Frontend Product Requirements Document

| Field | Value |
|---|---|
| Product | Link-HR |
| Version | V2.0.1 |
| Document | Frontend PRD |
| Status | Product decisions confirmed; implementation not started |
| Baseline | Existing V1.1.0 remains unchanged |
| Primary language | Simplified Chinese |
| Visual direction | Apple-inspired iOS / Liquid Glass |
| Theme | Follow operating-system appearance |

## 1. Product Direction

Link-HR V2.0.1 is a focused recruitment workspace for professional recruiters. The frontend should feel calm, precise and effortless. It must not resemble a generic AI dashboard or a crowded ATS administration panel.

The design should follow Apple's product principles:

- Clarity: show only the information needed for the current task.
- Deference: the interface supports the recruiter's work rather than competing with it.
- Depth: use restrained translucency, blur and layering to communicate hierarchy.
- Consistency: use the same interaction patterns across all modules.
- Feedback: every important action has an immediate, understandable result.

The visual style is minimal, clean and iOS-inspired. Liquid Glass is a restrained material treatment, not a full-page visual effect.

## 2. Confirmed Product Decisions

### 2.1 Login and account provisioning

- Public self-registration is not available.
- Email-based administrator invitations are removed for V2.0.1.
- An authorized organization administrator creates user accounts directly.
- Users sign in with a custom username and password.
- The system generates a cryptographically random initial password.
- The initial password is shown to the administrator once after account creation or password reset.
- The system does not email the initial password.
- The user must change the initial password at first login.
- Administrators can reset passwords, disable accounts and manage organization roles.
- Users can change their own password after authentication.
- If a user forgets the password, an administrator performs a reset. Email-based recovery is not part of this release unless a verified recovery channel is separately approved.

### 2.2 Username and display name are separate

The product must distinguish two fields:

1. Login username: the unique account identifier used with the password.
2. Display name: the name shown in the application and in the Dashboard greeting.

Users may edit their display name and avatar. Users may also change their login username through a protected account-settings flow with uniqueness validation and re-authentication.

The Dashboard greeting uses display_name, never the login username.

Example:
- Login username: alex.h
- Display name: Alex
- Greeting: Hello, Alex

### 2.3 Dashboard

The Dashboard uses a top navigation bar and a focused content area.

The first screen contains:
- A personalized greeting: “Hello, {display_name}”.
- A short Simplified Chinese supporting sentence.
- Two primary action cards: “AI 人才寻访” and “添加候选人”.
- At most one restrained secondary text link to the candidate database, if usability testing shows it is needed.

The first-release Dashboard must not contain:
- KPI card grids.
- Analytics charts.
- Large activity feeds.
- Multiple competing colored cards.
- Decorative AI-generated gradients or illustrations.
- A left sidebar.

The navigation provides access to the remaining modules. The homepage is an entry point, not a report page.

### 2.4 Global language

All first-party user-facing interface copy must be in Simplified Chinese, including:
- Login and password-change pages.
- Navigation and menus.
- Dashboard labels and action cards.
- Forms, validation and helper text.
- Dialogs, confirmation messages and Toasts.
- Candidate, project and CV statuses.
- Notifications and empty states.
- Organization and member management.
- Personal profile and security settings.
- Error and recovery messages.

The personalized greeting intentionally retains the English word “Hello” as a brand/design choice. Names, company names, original CV contents and third-party source content remain in their original language.

### 2.5 Theme

- Follow the operating-system light/dark appearance by default.
- Use the system preference on first visit.
- Update when the operating-system preference changes.
- Respect prefers-reduced-motion.
- Do not introduce a third high-contrast visual theme in this release.

## 3. Information Architecture

Top navigation:

1. 工作台
2. 人才寻访
3. 候选人
4. 简历管理
5. 邮件触达

The right side contains:
- Global search.
- Notifications.
- Workspace switcher when the user belongs to multiple organizations.
- User avatar and profile menu.

Profile menu:
- 个人资料
- 修改登录用户名
- 修改密码
- 工作空间设置 (only when authorized)
- 退出登录

Organization administration:
- 团队成员
- 创建账号
- 重置初始密码
- 启用 / 停用账号
- 修改组织角色

## 4. Core User Journeys

### 4.1 Administrator creates a user

1. Administrator opens 工作空间设置 → 团队成员.
2. Administrator selects 创建账号.
3. Administrator enters login username, display name and organization role.
4. Backend validates the administrator's organization permissions and username uniqueness.
5. Backend creates the Supabase Auth identity and profile.
6. Backend generates a random initial password.
7. The UI shows the initial password once, with a copy action and a clear warning to share it through a secure channel.
8. The password is never shown again and is never written to logs.
9. The new user signs in and is forced to change the password before accessing business pages.

### 4.2 User signs in

1. User enters username and password.
2. The server resolves the username to the internal Supabase Auth identity.
3. Supabase Auth validates the password and establishes the session.
4. The application checks account status and organization membership.
5. If must_change_password is true, the user is routed only to the first-login password-change flow.
6. After a successful password change, the user enters the Dashboard.

Login errors must not reveal whether a username exists. Use a generic message such as “用户名或密码不正确，或账号已停用”.

### 4.3 User edits profile

1. User opens the avatar menu and selects 个人资料.
2. User edits display name and avatar.
3. User may separately change the login username after re-authentication.
4. Changes are validated and saved.
5. The top navigation avatar and Dashboard greeting update without requiring a new login.

### 4.4 Administrator resets a password

1. Administrator selects a member and chooses 重置密码.
2. Backend generates a new random password and sets must_change_password to true.
3. UI reveals the new password once.
4. The administrator copies it and shares it through a secure channel.
5. The user must change it after the next login.

## 5. Visual Design System

### 5.1 Materials and color

- Primary surfaces: system background and near-white / near-black materials.
- Glass surfaces: restrained translucent top navigation and primary action cards.
- Blur: subtle backdrop blur with sufficient text contrast.
- Borders: thin, low-contrast separators.
- Accent: one restrained system-blue accent for primary actions and focus.
- Avoid rainbow gradients, multiple saturated icon colors, strong shadows and decorative glow.
- Do not place glass over every content surface. Use it only where layering communicates meaning.

### 5.2 Typography and spacing

- Prefer the platform system font stack, with appropriate Chinese system fonts.
- Use a clear type scale and restrained weights.
- Use generous whitespace and consistent spacing tokens.
- Keep labels short and action-oriented.
- Avoid oversized headings that push the primary actions below the fold.

### 5.3 Shape and motion

- Rounded corners should be consistent, not excessively pill-shaped.
- Hover and press feedback must be subtle.
- Use short transitions for menus, dialogs and drawers.
- Avoid parallax, looping motion and unnecessary page transitions.
- Respect reduced-motion preferences.

## 6. Functional Requirements

### FR-AUTH-001 — Username/password login
The login page accepts username and password only. It must not ask for an email address.

### FR-AUTH-002 — Admin-created accounts
Only authorized organization administrators can create accounts for their organization. There is no public registration endpoint.

### FR-AUTH-003 — Random initial password
The backend generates the initial password using a cryptographically secure random generator. The plaintext is returned once to the authorized administrator and is not persisted or logged.

### FR-AUTH-004 — Mandatory first-login password change
A user with must_change_password=true cannot access business pages or business APIs until the password is changed successfully.

### FR-AUTH-005 — Password reset
An authorized administrator can generate a replacement random password. The replacement is shown once and forces a password change on next login.

### FR-AUTH-006 — Account disablement
Disabled users cannot access application pages, APIs or private files. Authorization is checked server-side on every protected operation.

### FR-PROFILE-001 — Editable display name
Users can edit display_name. The Dashboard greeting reads the latest saved display_name.

### FR-PROFILE-002 — Editable avatar
Users can upload, replace or remove their avatar. Only validated image formats are accepted. The storage path is not directly exposed as a permanent public URL.

### FR-PROFILE-003 — Editable login username
Users can change login_username through a protected flow requiring re-authentication, format validation and uniqueness validation.

### FR-DASH-001 — Focused Dashboard
The Dashboard displays the personalized greeting and two primary actions. No KPI grid or analytics charts are included in the first release.

### FR-I18N-001 — Simplified Chinese interface
All first-party user-facing interface copy is Simplified Chinese, except the intentional “Hello” greeting and proper nouns / external source content.

### FR-THEME-001 — System theme
The application follows the operating-system light/dark setting.

## 7. Page and Component Inventory

### Authentication
- LoginPage
- UsernameLoginForm
- FirstLoginPasswordChangePage
- PasswordChangeForm

### Application shell
- TopNavigation
- NavigationItem
- GlobalSearch
- NotificationButton
- WorkspaceSwitcher
- UserAvatarMenu

### Dashboard
- DashboardGreeting
- PrimaryActionCard
- DashboardEmptyState

### Account administration
- MemberManagementPage
- CreateAccountDialog
- InitialPasswordRevealDialog
- ResetPasswordDialog
- MemberStatusControl
- OrganizationRoleSelector

### Personal profile
- ProfileSettingsPage
- AvatarUploader
- DisplayNameField
- LoginUsernameField
- ChangePasswordForm

### Shared UI
- GlassSurface
- Dialog
- Drawer
- Toast
- FormField
- Skeleton
- EmptyState
- ErrorState

## 8. Acceptance Criteria

- [ ] Public registration is unavailable.
- [ ] Email invitation is not required to create or activate a V2.0.1 user.
- [ ] An authorized organization administrator can create a username/password account.
- [ ] Initial password is randomly generated and shown once.
- [ ] Initial password is not stored in plaintext or written to logs.
- [ ] First login forces password change.
- [ ] Disabled users cannot access protected pages or APIs.
- [ ] Username and display name are separate fields.
- [ ] User can edit display name and avatar.
- [ ] User can change login username through a protected flow.
- [ ] Dashboard greeting uses display_name.
- [ ] Dashboard contains only two primary action cards in the first release.
- [ ] No KPI grid, chart grid or large activity feed appears on the homepage.
- [ ] All first-party interface copy is Simplified Chinese, except the intentional greeting and proper nouns.
- [ ] Light/dark theme follows the operating system.
- [ ] The top navigation is responsive and keyboard accessible.
- [ ] V1.1.0 behavior remains unchanged until the V2.0.1 release is approved.

## 9. Out of Scope

- Public self-registration.
- Email-based invitation or password recovery.
- User self-assignment to organizations.
- Dashboard KPI and analytics modules.
- Full English localization.
- Custom theme editor.
- AI-generated avatars.
- Storing or displaying users' initial passwords after the one-time reveal.

## 10. Open Product Decision

The login experience currently assumes login usernames are globally unique across Link-HR. This is the simplest model when users may belong to multiple organizations and the login form contains only username and password.

If the same username must be reusable in different organizations, the login flow must also request a workspace identifier or company code. Confirm this before implementing username uniqueness and login resolution.
