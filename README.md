# GO RESUME

Resume intelligence platform for structured resume parsing, ATS-oriented scoring, career evidence, job matching, and actionable recommendations.

## Current AI configuration

The application uses Gemini through the server-side `/api/ai/analyse` endpoint. Configure the model with:

```env
GEMINI_MODEL=gemini-3.6-flash
```

Keep API keys server-side in Vercel environment variables. Do not expose Gemini or other provider secrets in frontend JavaScript.

## Development

The production frontend is under `frontend/`. The analysis flow is driven by the current versioned modules referenced by `frontend/home.html`. Keep versioned modules that are explicitly loaded or dynamically imported; remove legacy files only after repository-wide reference verification.

## Security

Never commit real `.env` files, API keys, OAuth secrets, session secrets, or database credentials. Use Vercel environment variables for production secrets.
