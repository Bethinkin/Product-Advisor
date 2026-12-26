# Speaking Coach: technical spec

Version 1.1, 2026-12-25, for Expo. Implements [requirements.md](requirements.md). IDs in brackets refer to it.

## System

```
iPhone app (Expo) ── audio ──> Supabase Storage (private)
      │                              │
      └── JSON ──> Supabase Edge Function "api" ──> Deepgram (transcript)
                         │     └──────────────────> Claude (pushback, verdict, comparison)
                         └──> Supabase Postgres
```

The server downloads audio from storage and sends the bytes to Deepgram. No public audio link is created. Service keys are stored as Edge Function secrets and never ship in the app.

**Shared code.** `core/` holds plain TypeScript with no phone, network or database code. The app and the Edge Function both use it. Its imports include the `.ts` extension, because Edge Functions run on Deno.

## Data

All tables have `user_id` and row-level security limited to that user. Times are UTC.

| Table | Fields |
|---|---|
| `profile` | `user_id` PK, `role`, `audiences`, `topics`, `hedge_phrases text[]` (null means the default list), `privacy_accepted_at` |
| `scenario` | `id`, `user_id` (null when built in), `habit` (null when custom), `listener`, `question`, `limit_seconds` |
| `rep` | `id`, `user_id`, `scenario_id`, `pushback_text`, `pushback_skipped`, `abandoned_at`, `created_at` |
| `turn` | `id`, `rep_id`, `user_id`, `kind`, `audio_path`, `mime_type`, `duration_ms`, `envelope real[]`, `status`, `froze`, `transcript jsonb`, `measurements jsonb`, `audio_deleted_at`, `created_at`; unique (`rep_id`, `kind`) |
| `assessment` | `id`, `rep_id`, `user_id`, `kind` (`verdict` or `redo`), `body jsonb`, `focus_habit`, `created_at`; unique (`rep_id`, `kind`) |
| `coach_call` | `rep_id`, `kind` (`pushback`, `verdict` or `redo`), `user_id`, `claimed_at`; a coach call in progress |

- `turn.kind`: `answer`, `pushback`, `redo`. Phase B adds kinds without changing the table.
- `turn.status`: `pending_upload`, `uploaded`, `ready`, `no_speech`, `failed`.
- Re-recording a turn replaces its row and deletes its old audio.
- The current step and the current focus are derived from these rows, not stored.

**Sign-in.** Email and password through Supabase, with sign-ups off and one user added by hand. The server also checks that the session's email is `ALLOWED_EMAIL`. The session is stored in the iPhone's secure storage in 1000-character pieces, because values over 2048 bytes can be refused. [SEC-01, SEC-02, SEC-03, SEC-06]

## Types

```ts
type Habit = "rambling" | "hedging" | "freezing" | "delivery";
type TurnKind = "answer" | "pushback" | "redo";
type Word = { text: string; startMs: number; endMs: number; confidence: number };
type Transcript = { text: string; words: Word[] };
type Measurements = {
  durationMs: number;
  speechMs: number;                 // first word start to last word end
  timeToFirstWordMs: number | null; // null when no words
  timeToPointMs: number | null;     // set after the coach names the point
  overLimitMs: number;
  wordsPerMinute: number | null;    // rates are null when speechMs < 10000
  fillerCount: number;  fillersPerMinute: number | null;
  hedgeCount: number;   hedgesPerMinute: number | null;
  longPauseCount: number;
  volumeDropDb: number | null;      // experimental
  unclearWords: string[];
};
```

## Measurement rules

**Normalizing a word:** lowercase, strip punctuation except inner apostrophes, convert curly apostrophes to straight.

| Measure | Rule | Requirement |
|---|---|---|
| Fillers | Normalized word in `um, umm, uh, uhm, er, erm, hmm, mhmm` | MEA-03 |
| Hedges | Longest phrase first, whole words, no overlaps | MEA-05 |
| Pace | Non-filler words divided by `speechMs` in minutes | MEA-03 |
| Long pause | Gap between consecutive words over 1500 ms | MEA-03 |
| Over limit | `max(0, last word end - limit)` | MEA-03 |
| Time to point | Start of the first match of the main-point quote, from recording start | MEA-04 |
| Unclear words | Confidence under 0.6, not a filler, in order, no repeats | MEA-08 |
| Volume drop | For each sentence of 6 or more words: median loudness of its first two-thirds minus median loudness of its last two words. Report the average across sentences. Null when no sentence qualifies. | MEA-07 |

**Loudness:** the recorder reports a decibel level while recording. The app samples it every 100 ms and sends the list. If no levels were reported, send null.

**Default hedge list:** I think, I feel like, I guess, maybe, probably, sort of, kind of, just, a little bit, hopefully, if that makes sense, does that make sense, I could be wrong, I'm not sure but, I was wondering.

"Just" and "probably" will sometimes be fair usage. The verdict judges context, the count does not, and the user can edit the list.

**Trend measure for each habit**

| Habit | Measure | Taken from |
|---|---|---|
| Rambling | `timeToPointMs` | answer |
| Hedging | `hedgesPerMinute` | answer |
| Freezing | `timeToFirstWordMs` | pushback |
| Delivery | `fillersPerMinute` | answer |

Lower is better for all four. Missing values leave a gap in the line. A frozen pushback appears as a marked point at the top of the chart and is left out of averages. An answer with no main point is treated the same way on the rambling chart.

## Rep steps

`nextStep(rep)` returns the first that applies:

| Condition | Step |
|---|---|
| Answer not ready | `answer` |
| Pushback not skipped, and neither ready nor marked frozen | `pushback` |
| No verdict | `verdict` |
| Redo not ready | `redo` |
| No redo assessment | `compare` |
| Otherwise | `done` |

## Endpoints

Paths are relative to the Edge Function. The app sends the Supabase session token with every call.

All require a session except the purge job. All return `{ error: { code, message } }` on failure. Repeating a completed call returns the stored result.

| Method and path | Body | Returns |
|---|---|---|
| `POST /api/reps` | `{ scenarioId }` or `{ question, listener, limitSeconds }` | `{ repId }` |
| `GET /api/reps/:id` | none | The rep with its scenario, turns and assessments |
| `PATCH /api/reps/:id` | `{ pushbackSkipped: true }` or `{ abandoned: true }` | `{ step }` |
| `POST /api/reps/:id/turns` | `{ kind, mimeType }` | `{ turnId, path, uploadToken }` |
| `POST /api/turns/:id/process` | `{ durationMs, envelope }` | `{ status, transcript, measurements }` |
| `POST /api/turns/:id/froze` | `{ froze: boolean }` | `{ status }`; `false` resets the turn for recording |
| `POST /api/reps/:id/pushback` | none | `{ text }` |
| `POST /api/reps/:id/verdict` | none | `{ verdict, measurements }` |
| `POST /api/reps/:id/redo-assessment` | none | `{ assessment, before, after }` |
| `GET /api/turns/:id/audio` | none | `{ url }`, valid 10 minutes |
| `GET /api/profile` | none | `{ profile }` |
| `PUT /api/profile` | Any of `role`, `audiences`, `topics`, `hedgePhrases`, `privacyAccepted: true` | `{ profile }` |
| `DELETE /api/data` | `{ confirm: "DELETE" }` | `{ deleted: true }` |
| `GET /api/cron/purge-audio` | `Authorization: Bearer CRON_SECRET` | `{ purged: number }` |

Decisions made while building the rep endpoints:

- Built-in questions live in `core/scenarios/built-in.ts`. Starting a rep copies that question into `scenario`, so editing the file is enough.
- Only the current step can be recorded, so a finished answer, pushback or redo can't be replaced (`wrong_step`). A pushback also needs its question first.
- An answer or redo under 5 seconds is refused before it reaches Deepgram.
- Audio Deepgram can't read returns `transcription_failed`, not `no_speech`. When no words are found, the log gets the file size, length and channel count, never words.
- A silent answer or redo returns the `no_speech` error. A silent pushback returns status `no_speech` with a 200, because the app then asks whether the user froze.
- Processing before the upload has finished returns `wrong_step`. The app then uploads again.
- The phone keeps each waiting recording as one audio file and one JSON file, named by rep and step, until the server has processed it. If a reply gets lost, a retry fetches the stored result and pays for no second transcript.
- `DEEPGRAM_URL` points local tests at a stand-in. Leave it unset on the hosted project. `ANTHROPIC_BASE_URL` does the same for Claude.
- A coach call is claimed in `coach_call` first, so a double tap or a lost connection pays once. Other requests for the same result wait for it. The server gives up after 80 seconds, and a claim older than 90 seconds can be taken over.
- Stored verdicts have their numbers filled in. The time to the main point is saved with the turn's measurements.

| Error code | Status | When |
|---|---|---|
| `unauthorized` | 401 | No session |
| `not_found` | 404 | Missing, or owned by someone else |
| `wrong_step` | 409 | Call arrives out of order, or replaces a completed pushback |
| `invalid` | 422 | Body fails validation |
| `no_speech` | 422 | REC-07 |
| `transcription_failed` | 502 | MEA-09 |
| `coach_failed` | 502 | COA-06; includes `measurements` |
| `internal` | 500 | Anything unexpected. The log gets only the error's type. |

## Transcription

Request to Deepgram's pre-recorded endpoint with `filler_words=true`, `mip_opt_out=true`, `smart_format=false`, `punctuate=true`, `language=en`, and `model` from `DEEPGRAM_MODEL` (`nova-3`, chosen in the phone test). Timeout 30 seconds. One automatic retry on a network error or 5xx. [MEA-01, MEA-02, PRV-02]

Deepgram's docs say opted-out audio is kept only as long as needed to process it: <https://developers.deepgram.com/docs/the-deepgram-model-improvement-partnership-program>

## Coach contract

Three structured calls to Claude. Model from `COACH_MODEL`. Timeout 30 seconds.

**Input to every call:** profile, scenario, transcript broken into sentences with start times, measurements. The verdict also gets the active focus, reps left on it, and the last 5 assessed reps with their measurements. Transcripts and custom questions go inside labeled data tags, with an instruction that their content is never an instruction. [COA-09]

```ts
type Pushback = { text: string };
type Verdict = {
  mainPointQuote: string | null;    // exact sentence, or null if never stated
  pushbackAnswered: boolean | null; // null when skipped
  focusHabit: Habit;
  switchReason: string | null;      // required when leaving an active focus
  verdict: string;                  // up to 3 sentences, with placeholders
  evidenceQuotes: string[];         // 1 to 3, from answer or pushback
  fix: string;                      // one instruction
  exampleOpening: string;
};
type RedoAssessment = {
  mainPointQuote: string | null;
  fixLanded: "yes" | "partly" | "no";
  summary: string;                  // up to 2 sentences, with placeholders
  evidenceQuote: string;            // from the redo
};
```

**Numbers come from code.** Claude writes a placeholder and the app fills it in. [COA-04]

| Placeholder | Shown as |
|---|---|
| `{{timeToPoint}}` | `0:41` |
| `{{overLimit}}` | `22 seconds` |
| `{{hedgeCount}}`, `{{fillerCount}}`, `{{longPauseCount}}` | `5` |
| `{{wordsPerMinute}}` | `182` |
| `{{pushbackDelay}}` | `4.2 seconds` |

A placeholder has no value, and may not be used, when the rate is hidden, the point never came, or the answer was within its limit.

In redo summaries, prefix with `before.` or `after.`, as in `{{after.hedgeCount}}`.

**Rules checked by code.** Any failure means one retry that names the broken rule. [COA-05]

1. Every quote matches consecutive normalized words in the right transcript.
2. The verdict contains at least one evidence quote, in quotation marks. Placeholders are optional.
3. No digits appear outside placeholders and quotes.
4. Every placeholder is known and has a value.
5. The verdict has at most 3 sentences and the redo summary at most 2.
6. A focus change during an active focus has a reason.
7. When the pushback was frozen, `pushbackAnswered` is false.
8. Pushback is one question, 25 words or fewer.
9. When the pushback was skipped, `pushbackAnswered` is null and the habit is not `freezing`. A freezing focus is released for that rep.
10. The fix and example opening are filled in, with no placeholders.
11. Anything in double quotes in the verdict or summary was really said.

**Known limits.** Only the prompt prevents these, so the coach test set checks for them: a number spelled out ("five times"), and an example opening that invents a fact.

**Voice rules in the prompt**
- Blunt, plain, short. Talk about the answer: "The answer opened with an apology," never "You are timid."
- No praise unless a measurement improved or the fix landed.
- Rank harm to the listener's trust, not the number of errors.
- Write the example opening in the user's own vocabulary.

## Focus rule

`currentFocus(history)` takes the latest unbroken run of assessments with the same habit. Reps count in sets of 3: with 1 or 2 done in the current set, that habit is active. After each full set there is no active focus and the coach picks again, even if it picks the same habit. This needs the full history, not only the last 5. [FOC-01, FOC-02, FOC-03]

## Settings needed

| Variable | Used for |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Sign-in and upload from the app. Safe to ship; row-level security protects the data. |
| `SUPABASE_SERVICE_ROLE_KEY` | Purge and delete, server only |
| `ALLOWED_EMAIL` | Single-user check |
| `DEEPGRAM_API_KEY`, `DEEPGRAM_MODEL` | Transcription |
| `ANTHROPIC_API_KEY`, `COACH_MODEL` | Coach |
| `CRON_SECRET` | Purge job, called daily by the database scheduler |
