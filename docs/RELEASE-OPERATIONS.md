# GO RESUME — Beta release and incident checklist

Last reviewed: 2026-11-13.

This checklist is deliberately conservative. Passing synthetic CI and production
smoke checks does **not** establish independent real-world resume accuracy or
consented LinkedIn OAuth completion.

## Automated, privacy-safe checks

- GitHub's `GO RESUME Production Read-Only Smoke` runs on every main push,
  pull request and daily at **07:17 UTC**. It reads only public pages and
  unauthenticated endpoints. It never registers users, contacts Gemini or
  modifies production data.
- The smoke verifies public pages, active parser assets, security headers,
  and that anonymous session/history requests return 401 with no-store.
- CI covers Gemini 400/401/403/404/429/5xx response handling and fallback,
  LinkedIn OAuth error redaction, synthetic resumes/JDs, browser journeys,
  local disposable Supabase, request-size guards and account isolation.
- Investigate a failed run before announcing a release. Set repository
  Actions failure notifications and a named owner for manual escalation;
  the workflow by itself does not guarantee delivery of alerts.

## Production inspection after a deployment

1. Confirm the Vercel production deployment is READY and its Git SHA matches
   the intended reviewed main commit. Do not treat a READY build as user acceptance.
2. Run the read-only GitHub workflow; inspect 401 boundary responses.
3. With a dedicated disposable identity only, run the opt-in production
   authenticated browser and Gemini workflows. Verify session, history,
   account deletion and **zero** leftover test accounts.
4. Inspect recent Vercel function errors and response timing for auth, history,
   ML, Gemini and LinkedIn. Vercel Hobby runtime log retention may be too short
   for an incident investigation; lack of older logs is not evidence of zero errors.
5. Review AI quota/billing and status at the provider console. Never log
   prompts, raw resumes, access tokens, provider response bodies or private data.
6. Check Supabase security advisories and verify public table privileges, RLS
   and privileged RPC grants. A no-policy informational notice can be intentional
   when browser roles have no grants; verify rather than automatically adding a policy.
7. Maintain a rollback reference to the last healthy deployment and respond
   to a severe incident by disabling the affected integration or rolling back.
   Do not disable rate limits to conceal auth/provider failures.

## Human evidence required before declaring a verified public beta

- **Independent accuracy:** use owner-permissioned, anonymized real resumes
  and job descriptions in ignored `tests/fixtures/private/`; have independent
  labels reviewed, then report only aggregate field-level precision/recall/F1,
  denominators, layouts, exclusions and error categories. Never commit source
  documents or label synthetic results as measured production accuracy.
- **LinkedIn OAuth:** an authorized tester must complete the actual LinkedIn
  consent, identity callback and disconnect flow. Test denial and duplicate
  ownership without borrowing or impersonating another user's account.
- **Provider failure observation:** verify the deployed UI handles quota,
  timeout and OAuth denials. Mocked CI tests certify the code paths, not actual
  future provider incidents.
- **Operations:** designate incident and privacy request owners, review
  provider data-retention terms, select error alert destinations and check
  current security and dependency notices before public launch.
- Email verification remains disabled by product choice. Do not enable it
  without verified sending domain, production migration and consented inbox
  delivery acceptance.

Synthetic LinkedIn callback connect/status/duplicate/disconnect tests are
automated using a fake in-memory provider and database. They never complete
a real LinkedIn consent screen or prove the live callback configuration;
that remains a separate authorized acceptance gate.

The accuracy evaluator reports explicit excluded/unsupported case counts. Recognized
alternative-group job requirements (for example, Python or Java) are now flagged
by the shared parser; Evidence and Intelligence Match withhold numeric scores,
and an unexcluded alternative group fails the local accuracy evaluator. This
prevents false double-mandatory classifications but is **not** full support for
alternative-group scoring, nor evidence of real-world accuracy.

Track evidence and unresolved release conditions in GitHub Issue #46.
