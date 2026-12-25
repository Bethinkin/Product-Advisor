# Coach evals

Checks whether the coach picks the right habit and gives advice worth following.

| File | What it holds |
|---|---|
| `cases.ts` | 12 sample answers with the habit each should trigger, and 3 redo pairs |
| `reference.json` | Verdicts the user approved, and advice to avoid |
| `run.ts` | Runs the coach, applies the checks, writes `results/latest.md` |
| `by-hand.ts` | Stands in for the Claude API when there is no key |
| `results/` | Saved runs |

## Run it

With an API key: `COACH_MODEL=<model> ANTHROPIC_API_KEY=<key> npm run eval:coach`

Without one: set `COACH_REPLIES=<folder>`. The first run writes the prompts there as `.md` files. Put each reply beside its prompt as `.json` and run it again. This mode covers the 12 answers only.

Add `COACH_ONLY=H1,D3` to run just some of the answers. Pushbacks and redos are skipped.

## What the checks can't see

The run passes or fails on the habit, exact quotes, invented digits and the other rules in code. It does not judge tone or whether the advice is good. For that, read `results/latest.md`, where each new verdict sits above the approved one. Matching wording is not the goal.
