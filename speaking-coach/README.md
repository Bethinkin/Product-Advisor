# Speaking Coach

Practice answers out loud, face pushback, get one blunt fix, redo. See `../docs/speaking-coach/` for requirements and design.

**Built so far:** `core/`, the rules with no phone, network or database code.

- `core/measure/`: pace, fillers, hedges, pauses, time to the point
- `core/coach/`: prompts, reply checks, three-rep focus, retry
- `core/scenarios/`: 40 scenarios and how the next one is picked

Not built yet: the app screens, recording, server, and any live call to Claude or Deepgram.

```bash
npm install
npm test
npm run typecheck
npm run scenarios   # rewrites the scenario review document
```
