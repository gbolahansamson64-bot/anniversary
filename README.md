# Our Space

A private, mobile-first Next anniversary experience built with Next.js, React, TypeScript, Tailwind CSS, Framer Motion, and Lucide React.

## Configure

Copy `.env.example` to `.env.local`, set `ACCESS_PIN` to the four-digit private date, and set a long `SESSION_SECRET`.

Add real details in `src/config/relationship.ts`:
- names
- relationship start date in `YYYY-MM-DD` format
- anniversary text
- notes
- milestones
- future dreams

Do not add the PIN to any frontend or public environment variable.

## Run

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploy

Set `ACCESS_PIN` and `SESSION_SECRET` as server-only environment variables in Vercel. Never commit `.env.local`. Add Upstash variables for shared rate limiting on serverless deployments.

The app sends `X-Robots-Tag: noindex, nofollow, noarchive` and uses an HTTP-only signed session cookie. A frontend password is not a security boundary; real private data should use authentication and private Supabase storage/RLS.
