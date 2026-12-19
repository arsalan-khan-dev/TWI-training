# TWI Trainings

## Backend and deployment

The site uses Vercel Node.js functions for the admin and exam-result lookup APIs. Result records are stored in Turso SQLite. No candidate records are seeded.

### Configure Turso and Vercel

1. Create a Turso database and an authentication token with write access.
2. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `.env.local` for local work and in Vercel for production. Never commit `.env.local`.
3. Set `ADMIN_EMAIL`. Generate `ADMIN_PASSWORD_HASH` interactively with `npm install` and `npm run auth:hash-password`. Use a strong password; do not pass it as a command-line argument.
4. Generate a cryptographically random `SESSION_SECRET` of at least 32 characters. This signs admin sessions.
5. Generate a separate cryptographically random `RESULT_LOOKUP_SECRET` of at least 32 characters. This is used to HMAC candidate dates of birth for result lookup. Keep this value stable while records exist; changing it requires re-hashing the stored records.
6. Set `SITE_ORIGIN` to the canonical origin used in each environment. Use `http://localhost:3000` for the default local Vercel dev server; set the production value in Vercel to `https://www.twitrainings.com`. Same-origin validation also checks the trusted request host, so assigned domain aliases work without weakening cross-origin checks.
7. Run `npm run db:init`. This creates the schema, adds missing lookup columns, and adds a unique index for event code, exam date, and the date-of-birth hash. Existing result records need a date of birth entered in the admin panel before they can be found with the lookup. Resolve any duplicate lookup combinations before migration.
8. Deploy to Vercel and set all required environment variables for Production. For local API testing, set the required values in `.env.local`, set `SITE_ORIGIN` to the exact local browser origin (including host and port), and run `npx vercel dev`. Restart the dev server after changing environment variables.

Generate random secrets locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

The `.env.example` file contains placeholders only. Do not commit credentials, password hashes, session secrets, or real candidate data.

### Login abuse mitigation

Serverless in-memory rate limiting is not reliable across Vercel instances. Before production, configure Vercel Firewall rate limits (or an equivalent edge/WAF rule) for `POST /api/auth/login` and `POST /api/results/search`. Use conservative per-IP thresholds and temporary blocking. Ensure monitoring does not capture request bodies.

### API contract

- `POST /api/auth/login` with `{ "email", "password" }` sets a one-hour, `HttpOnly; Secure; SameSite=Strict` session cookie.
- `GET /api/auth/session` returns the authenticated administrator or HTTP 401.
- `POST /api/auth/logout` clears the session cookie.
- `GET /api/admin/results` lists records for authenticated administrators. The stored date-of-birth hash is never returned.
- `POST /api/admin/results` creates a record with its event code and date of birth. Customer number is optional. The date of birth is not included in the response.
- `PUT /api/admin/results/:id` updates a record. Leave the date-of-birth field blank in the admin form to keep its existing value.
- `DELETE /api/admin/results/:id` removes a record.
- `POST /api/results/search` accepts `{ "eventCode", "examDate", "dateOfBirth" }`. All three values must match. A non-matching lookup receives a generic 404, and successful responses include only public result fields.

Dates use `YYYY-MM-DD` in API requests. Dates of birth are stored as keyed HMAC hashes and are not displayed in public result output. There is no public results list.

An exam record includes the candidate name, optional customer number, event code, exam date, country, overall status, optional composite percentage, awarded categories, and optional paper results (name, status, and percentage). Exam and paper status values are `Pass`, `Fail`, or `Pending`. Mutating requests require a same-origin `Origin` header; the API does not enable cross-origin access.
