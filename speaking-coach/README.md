# Speaking Coach

Practice answers out loud, face pushback, get one blunt fix, redo. See `../docs/speaking-coach/` for requirements and design.

**Built so far**

- `core/`: measurements, coach rules and scenarios, with no phone, network or database code
- `supabase/`: tables, privacy rules, recording storage, and a server that starts reps, takes recordings and transcribes them, for the allowed email only
- `src/`: the Expo app, with sign-in, the recorder, a queue that keeps recordings until they are processed, and a placeholder home screen

Not built yet: the coach's endpoints and the screens that use the recorder.

## Checks

```bash
npm install
npm test
npm run typecheck
npx supabase start                                             # needs Docker
cp supabase/functions/.env.example supabase/functions/.env     # before the first start
npm run test:integration                                       # local Supabase only, never calls Deepgram
```

Restart Supabase after adding a file to `core/` that the server imports.

`npm run scenarios` rewrites the scenario review document.

## Set up the hosted project (once)

1. Create a free project at supabase.com.
2. In Authentication, turn off new user sign-ups. Then add one user with your email and a long, unique password, already confirmed.
3. From this folder, create the tables and the server. Use the project ref from the project's settings:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   npx supabase secrets set ALLOWED_EMAIL=you@example.com DEEPGRAM_MODEL=nova-3
   npx supabase functions deploy api
   ```

4. In the project's Edge Function secrets page, add `DEEPGRAM_API_KEY`.
5. Copy `.env.example` to `.env` and fill in the project URL and publishable key.

## Run on the phone

```bash
npx expo login      # same account as Expo Go on the phone
npm start
```

Scan the QR code with the iPhone Camera.
