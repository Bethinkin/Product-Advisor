# Speaking Coach

Practice answers out loud, face pushback, get one blunt fix, redo. See `../docs/speaking-coach/` for requirements and design.

**Built so far**

- `core/`: measurements, coach rules and scenarios, with no phone, network or database code
- `supabase/`: tables, privacy rules, recording storage, and a server that runs reps, transcribes recordings and asks the coach, for the allowed email only
- `src/`: the Expo app: sign-in, a simple Today, and a rep from recording to verdict

Not built yet: answering the pushback, the second attempt, progress, past reps, settings, and automatic deletion of audio after 30 days.

## Checks

For development only. You don't need these to use the app.

```bash
npm install
npm test
npm run typecheck
```

The integration tests need Docker running. They use a local Supabase and never call Deepgram or Claude:

```bash
cp supabase/functions/.env.example supabase/functions/.env
npx supabase start
npm run test:integration
```

Restart Supabase after adding a file to `core/` that the server imports.

`npm run scenarios` rewrites the scenario review document.

## Set up the hosted project (once)

1. Create a free project at supabase.com.
2. In Authentication, turn off new user sign-ups. Then add one user with your email and a long, unique password, already confirmed.
3. In Terminal, go to this folder, for example `cd ~/Product-Advisor/speaking-coach`. Every command below fails anywhere else. Run them one at a time, because some ask a question. Replace the words in capitals first:

   ```bash
   npm install
   npx supabase login
   npx supabase link --project-ref YOUR_REF
   npx supabase db push --remote
   npx supabase secrets set ALLOWED_EMAIL=YOUR_EMAIL DEEPGRAM_MODEL=nova-3 COACH_MODEL=THE_MODEL
   npx supabase functions deploy api
   ```

   `YOUR_REF` is the 20 letters in the project's web address. `YOUR_EMAIL` is the user you added in step 2.

4. In the project's Edge Function secrets page, add `DEEPGRAM_API_KEY` and `ANTHROPIC_API_KEY`.
5. Copy `.env.example` to `.env` and fill in the project URL and publishable key.

## Run on the phone

```bash
npx expo login      # same account as Expo Go on the phone
npm start
```

Scan the QR code with the iPhone Camera.
