# Visual design

Screens: https://claude.ai/artifact/9oSb3BKxBvhyJhY7m6XWsQ (private). 22 screens, drawn at 440 x 956 points for an iPhone 17 Pro Max. The build must also work at 375 points wide (NFR-04).

**Idea.** The app is a Swiss enamel watch dial. Light and color stand in for the room: white enamel when things are calm, deep red when the pushback hits. There are no pictures of people or rooms.

## Rules

1. Red screens mean pushback, and nothing else: the reveal, the question, and a silent pushback. The verdict is always white.
2. The metal crown starts or stops a recording, or reveals the pushback. Every other button is flat.
3. The blue hand shows time. On error screens it stops where the recording stopped.
4. Blue text is the speaker's own words, or a hedge.
5. The verdict is the largest text on its screen. Measurements stay closed until asked for.
6. No overall score anywhere (MEA-10).

## Values

| Name | Value | Use |
|---|---|---|
| Ink | `#15181C` | Text and filled buttons on white |
| Steel grey | `#474D54` | Secondary text on white |
| Heat blue | `#143C8C` | Quotes, hedges, the focus trend |
| Signal red | `#8E1224` | Record dot, delete |
| Pale rose | `#F0D9DB` | Secondary text on red |
| Typeface | Instrument Sans (open license) | Headings and large numbers at 75% width, body text at 100% |
| Margins | 28 points | Left and right |
| Tap targets | 44 points or more | All controls (NFR-04) |

Images are in `speaking-coach/assets/dial/`: `white.jpg` (already brightened), `red.jpg`, `hand.png`, `crown.png`. The hand turns around a point 92.4% down its height.

## Screens and requirements

| Screens | Requirements |
|---|---|
| Today, Write my own, Unfinished rep | SCN-02 to SCN-04, SCN-06 |
| Record, Too short, Interrupted, Microphone off, Upload failed | REC-01 to REC-08, REC-11 |
| Processing | NFR-03 |
| Before the pushback, Pushback, Silent pushback | PSH-02 to PSH-07 |
| Verdict, Verdict failed | COA-01 to COA-06 |
| Redo | RED-01 to RED-03 |
| Progress, Past reps, Past rep | PRO-01, PRO-04 to PRO-06 |
| Sign in, Privacy | SEC-01, SEC-02, PRV-01 |
| Settings, Delete everything | SET-01, SET-02, PRV-04 |

Not drawn: Progress before five reps (PRO-02), transcription failure (MEA-09, use the Upload failed layout), a past rep whose audio is gone (PRV-03), and the focus switching (FOC-03).

## Check during the build

- The narrow headings use a separate font file cut at 75% width, `speaking-coach/assets/fonts/`. It renders in a web build. Confirm it on the phone.
- With Reduce Motion on, the hand jumps once a second instead of sweeping.
- Measure text contrast on `red.jpg` and `white.jpg` (NFR-05). It has only been judged by eye.
- With larger text sizes, screens scroll. Nothing is cut off.
