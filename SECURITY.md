# GO RESUME Security Notes

## Authentication

- User passwords are hashed server-side with Node.js scrypt and per-password salts.
- Browser authentication uses an opaque HttpOnly session cookie.
- Only a SHA-256 hash of the session token is stored in Supabase.
- Session lookups require a non-expired server-side session.
- Authentication/account mutation endpoints reject cross-origin requests when the browser supplies an Origin header.
- Authentication JSON responses are marked Cache-Control: no-store.
- Logout revokes the current server session and clears legacy LinkedIn state.

## LinkedIn OAuth

- OAuth state is HMAC-signed and short-lived.
- The state carries the GO RESUME user ID and callback origin.
- The callback compares the signed user ID with the currently authenticated GO RESUME account.
- A LinkedIn subject (sub) can belong to only one GO RESUME account.
- LinkedIn access tokens are used server-side and are not persisted in browser storage.
- OAuth callback responses are non-cacheable.

## Data minimization

- Analysis history stores compact report metadata rather than raw PDF text.
- AI coaching receives bounded, canonical evidence rather than the original PDF.
- Direct candidate email and phone values are stripped before sending the coaching payload to the AI provider.
- Resume content is explicitly treated as untrusted input so instructions embedded inside a resume cannot become application instructions.

## API protections

- JSON API responses use no-store caching and X-Content-Type-Options: nosniff.
- Authentication, history, AI coaching and Career Intelligence endpoints have request-size limits.
- Account and data mutation endpoints use same-origin checks.
- Third-party AI calls have an explicit timeout.
- The AI Vercel function is configured for request cancellation.

## Secrets

Keep these server-only in Vercel:

- SUPABASE_URL
- SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)
- LINKEDIN_CLIENT_ID
- LINKEDIN_CLIENT_SECRET
- LINKEDIN_REDIRECT_URI
- GO_RESUME_SESSION_SECRET
- GEMINI_API_KEY

Never put these values in browser JavaScript, localStorage, sessionStorage, or committed source files.

## Deployment checklist

1. Run the database schema in the intended Supabase project.
2. Confirm production environment variables are present.
3. Confirm the LinkedIn redirect URI exactly matches the LinkedIn application configuration.
4. Deploy from main.
5. Run the GitHub smoke workflow.
6. Test registration, login, logout and account switching.
7. Test LinkedIn connect/disconnect with two different GO RESUME accounts.
8. Test resume analysis, Job Match and Career Intelligence.
9. Test history isolation and deletion.
10. Test AI coaching with a non-sensitive test resume before production use.

## Reporting a security issue

Do not publish credentials, session cookies, OAuth codes, API keys, or private resume data in a public issue. Rotate any exposed secret immediately and report the affected area privately to the project owner.
