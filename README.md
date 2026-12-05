# Tilla Ethiopia

A Next.js App Router foundation for survivor support, confidential reporting, and GBV prevention in Ethiopia.

## Run locally

Use Node.js 22+ and pnpm. Run `pnpm install`, `pnpm dev`, and open http://localhost:3000. Run `pnpm typecheck` and `pnpm build` to check production readiness. Public pages work with no credentials.

Copy `.env.example` to `.env.local`. Set the Supabase project URL and publishable key, then apply the migrations in `supabase/migrations` to a test project and follow the role-based authentication setup below. Authorized database operators can assign reports to approved action takers. The evidence bucket is private, with user-facing uploads reserved for a later evidence workflow.

## Integrations

- Supabase Auth handles sessions and passwords. The application uses only a publishable key and the caller's session. Keep rate limits enabled in Supabase. The app requires staff MFA.
- First-time real identity verification must use an authorized Fayda partner. Register with [Fayda](https://id.gov.et/authentication) and configure an approved OIDC provider in Supabase Auth. Confirm token client authentication, required claims, account linking, and scopes in a test environment. Set `FAYDA_SUPABASE_PROVIDER` to the custom provider identifier and `APP_ORIGIN` to the app origin. Allowlist the exact callback variants described below in Supabase. Keep provider credentials in Supabase Auth.
- Gemini uses a fixed editorial prompt for an administrator-only empowerment workshop draft. It sends no report or user data. Set `GEMINI_API_KEY` and `GEMINI_MODEL` to enable it.
- The Leaflet map loads OpenStreetMap tiles only after explicit activation. Verified service markers and donation checkout are future workflows.

## Vercel

Import the repository as a Next.js project in Vercel. Use a separate Supabase project and synthetic data for preview environments. Configure environment variables per environment, use the exact deployed origin for the OAuth callback, and validate role access and RLS using separate test accounts before accepting sensitive data.

## Layout

- `src/app` contains public routes, protected workspaces, and auth routes.
- `src/components` contains shared UI, while `src/lib` contains session and external integration code.
- `supabase/migrations` contains the database and private Storage policies.


## Languages and safety copy

The global language selector stores a site-wide preference cookie. The shared dictionaries are in src/lib/i18n/dictionaries.ts. Every locale needs a native-speaker review before public rollout. Review labels with local users and screen readers, especially the staff role names in Afar and the weekday abbreviations.

Safety guidance stays in English until a native speaker of the target language and a local survivor-safeguarding reviewer approve the complete localized guidance. Record the reviewers and approved revision in the project review record before registering that locale in src/lib/i18n/safety.ts. Review translated quick-exit, reporting and privacy UI labels together with that guidance.

The User entry opens a public Gregorian calendar with a link to the existing authenticated workspace. Administrator and Action Taker each have a dedicated sign-in page. The original sign-in and workspace URLs remain supported.

## Emergency Help sandbox

The public /help page provides direct call links regardless of sign-in or sandbox configuration. A full navigation from the calendar and protected User workspace applies a document permission policy that permits browser geolocation only on /help. Coordinates are shown locally on request and never added to the sandbox payload.

To exercise internal delivery, apply the emergency sandbox migration to a dedicated test Supabase project, set EMERGENCY_SANDBOX_ENABLED=true and approve a fictional action taker using the role-based authentication setup below. The public page submits a synthetic demo location only. The first authorized action taker to accept a request becomes its recipient. Further updates require that assignment and a current staff grant. Submitted and later statuses are sandbox-only.

The receipt access secret is kept in page memory and is hashed in the database. Status access and the internal queue expire after 24 hours. For a persistent test project, configure a database-owner maintenance job to delete expired rows from emergency_private.sandbox_requests. The sandbox has no dispatch integration. Use synthetic requests only, and do not call the live numbers when testing.

## Role-based authentication

Apply the role authentication migration before enabling sign-in. The migration starts with identity verification disabled. The calendar, public resources and Help remain public. Existing staff grants do not bypass verified identity, current sessions, organization review or MFA. Use separate survivor and staff accounts.

### Authorized Fayda deployment

- Use the [Fayda partner flow](https://id.gov.et/authentication) and an authorized OIDC provider or bridge compatible with [Supabase custom OAuth](https://supabase.com/docs/guides/auth/custom-oauth-providers). Verify issuer, credentials, callback URLs and claims with that provider in its test environment. Configure it to share only an opaque subject and verified email. Supabase must receive email_verified=true and the same email as the account email. Keep national IDs, demographic payloads and Fayda OTPs out of Tilla and out of the provider claims sent to Supabase.
- Set FAYDA_SUPABASE_PROVIDER to the exact configured provider identifier. As database owner, set tilla_auth.identity_settings.mode to fayda and provider to that same identifier. Disable other identity providers, public email signup, manual identity linking and anonymous sign-ins. Keep the email provider available for passcode sign-in and recovery.
- Allowlist the callback URLs with portal=user, portal=action-taker and portal=administrator. Also allowlist the staff callbacks with purpose=mfa appended. Set APP_ORIGIN to the exact HTTPS app origin. Use PKCE confirmation emails, configure SMTP and set AUTH_RECOVERY_SECRET to at least 32 random bytes, encoded for the environment file. Recovery links must open in the initiating browser. Keep secure email change, secure password change and Supabase Auth rate limits enabled. Set the Supabase minimum password length to 12, use leaked-password protection where available, and configure a short access-token TTL. The app and data policies cap private sessions at eight hours even if a refresh token remains valid.
- Supabase Auth hashes passcodes with bcrypt. Tilla passes passcodes to Supabase Auth over the configured connection and never stores them itself. Supabase Auth throttles token exchange, recovery emails and MFA challenges. Server-side traffic shares the Supabase rate limit for the application egress IP unless forwarding is explicitly configured.
- Grant administrator only through a privileged database operator after independent authorization. The administrator registers a passcode and uses fresh Fayda authentication to activate an authenticator, then signs in with both factors. Action takers request organization approval in the app. An administrator independently verifies the organization membership and approves it; action takers then activate an authenticator. Operator-assisted recovery is required if an authorized staff member loses all authenticators.

### Fictional identity sandbox

Use an isolated Supabase test project with no survivor data and no real Fayda provider configured. Set FAYDA_SANDBOX_ENABLED=true and set tilla_auth.identity_settings.mode to sandbox with provider null. Use the Supabase Admin API or test fixtures to provision confirmed fictional accounts at example.test with raw_app_meta_data.tilla_fictional_identity set to true and a strong test passcode. The flag must be set by a trusted operator. The sandbox login still requires a passcode and applies the same role authorization and MFA gates. Never enable sandbox identity mode on a live survivor-data project.


## Quick Exit and accessibility

Apply the Quick Exit migration after the role authentication migration. With JavaScript enabled, Quick Exit obscures the page immediately, releases app-owned media and preview resources, clears draft fields, and replaces the current history entry with the public calendar. A browser lock protects the app while a same-origin POST locks the current session in PostgreSQL. An older access token for the same session can no longer pass private route or data checks after the lock is recorded. Public calendar data stays concealed after exit until the user opens the tracker. Quick Exit does not clear browser history or device activity. A regular form submission remains available when JavaScript is disabled.

When adding a private recording or evidence preview, use the ownership helpers in src/lib/privacy/resources.ts and register any temporary data with registerPrivateCleanup. Stop and discard recording buffers at exit. Do not persist private drafts in browser storage.

The Accessibility panel supports appearance, brightness, contrast, larger text, reduced motion and an opt-in double-Escape shortcut. Read controls aloud speaks a fixed navigation guide only after activation. Voice commands require a browser with an installed on-device English recognition pack and an explicit start action. The feature leaves network speech recognition disabled.
#   B r u h e - E n a t e  
 