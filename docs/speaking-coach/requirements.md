# Speaking Coach: requirements

Version 1.1, 2026-12-25. Covers phase A, built as an iPhone app with Expo. Version 1.0 described a web app; see "Changes in version 1.1."

## How to read this

Requirements use EARS (Easy Approach to Requirements Syntax). "The app" means the whole system.

| Code | Pattern | Form |
|---|---|---|
| U | Ubiquitous | The app shall ... |
| E | Event-driven | When [trigger], the app shall ... |
| S | State-driven | While [state], the app shall ... |
| O | Optional | Where [feature or condition applies], the app shall ... |
| X | Unwanted behavior | If [problem], then the app shall ... |
| C | Complex | While [state], when [trigger], the app shall ... |

**Priority:** M = must ship. S = should ship, can follow within two weeks.
**Verify by:** Unit, Integration, Screen (automated test of the app screen), Coach set (the 12-answer test set), Phone (manual on the user's phone), Review (inspection).

**Terms**
- **Rep:** one scenario, from first answer through redo.
- **Turn:** one recording in a rep: answer, pushback, or redo.
- **Assessed rep:** a rep that has received a verdict.
- **Habit:** rambling, hedging, freezing, or delivery.
- **Focus:** the one habit the user is currently working on.

## Scenarios and starting a rep

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| SCN-01 | U | The app shall include 40 built-in scenarios, 10 for each habit, each with a listener, a question and a time limit. | M | Unit |
| SCN-02 | E | When the user opens Today, the app shall show one scenario matched to the current focus and not used in the last 10 reps. | M | Integration |
| SCN-03 | E | When the user swaps the scenario, the app shall show a different one. | M | Screen |
| SCN-04 | E | When the user writes their own scenario, the app shall accept a question of 10 to 300 characters and a limit of 30, 60, 90 or 120 seconds. | M | Integration |
| SCN-05 | U | The app shall contain no employer names or confidential details in built-in scenarios. | M | Review |
| SCN-06 | X | If a rep is unfinished when the user opens Today, then the app shall offer to resume it at the next incomplete step or abandon it. | S | Screen |

## Recording

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| REC-01 | E | When the user taps Record, the app shall start recording and show elapsed time against the limit. | M | Screen, Phone |
| REC-02 | E | When the user taps Stop, the app shall stop recording and save the turn. | M | Screen, Phone |
| REC-03 | C | While recording, when elapsed time reaches 30 seconds past the limit, the app shall stop recording and save the turn. | M | Unit |
| REC-04 | S | While recording, the app shall keep the phone's screen on. | M | Phone |
| REC-05 | X | If recording is interrupted by a call, a screen lock or switching apps, then the app shall keep the captured audio and let the user use it or record again. | M | Unit, Phone |
| REC-06 | X | If microphone access is denied, then the app shall explain how to enable it and offer to try again. | M | Screen |
| REC-07 | X | If an answer or redo is shorter than 5 seconds or contains no words, then the app shall say so and offer to record again without critiquing it. | M | Integration |
| REC-08 | X | If an upload fails, then the app shall keep the recording on the phone and offer to retry, including after the app is closed and reopened. | M | Screen |
| REC-09 | U | The app shall record AAC audio in an .m4a file. | M | Phone |
| REC-11 | S | While the recording screen is open, the app shall show a reminder to leave out confidential details. | M | Screen |

## Transcription and measurement

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| MEA-01 | E | When a turn is uploaded, the app shall produce a transcript with a start time, end time and confidence for each word. | M | Integration |
| MEA-02 | U | The app shall keep "um," "uh" and similar fillers in the transcript. | M | Integration, Phone |
| MEA-03 | E | When a transcript is ready, the app shall calculate speaking pace, fillers, hedges, long pauses, time over the limit and seconds before the first word. | M | Unit |
| MEA-04 | E | When the coach identifies the main point, the app shall calculate seconds until that sentence from the word timings. | M | Unit |
| MEA-05 | U | The app shall match hedges against the user's phrase list, ignoring case and punctuation. | M | Unit |
| MEA-06 | X | If a turn contains less than 10 seconds of speech, then the app shall show counts but no per-minute rates. | M | Unit |
| MEA-07 | O | Where sentence-end volume can be measured, the app shall report the drop and label it experimental. | S | Unit |
| MEA-08 | U | The app shall list words transcribed with confidence under 0.6 as "possibly unclear." | S | Unit |
| MEA-09 | X | If transcription fails, then the app shall keep the audio and offer to retry. | M | Integration |
| MEA-10 | U | The app shall not show any overall score for authority, confidence or speaking quality. | M | Review |

## Pushback

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| PSH-01 | E | When the first answer is processed, the app shall write one hostile follow-up question of 25 words or fewer that responds to something the user said. | M | Coach set |
| PSH-02 | E | When the user taps to face the pushback, the app shall reveal the question, count down 3 seconds and start recording. | M | Screen, Phone |
| PSH-03 | U | The app shall not offer to re-record a completed pushback answer. | M | Screen |
| PSH-04 | X | If a pushback recording contains no words, then the app shall ask whether the user froze or the recording failed. | M | Integration |
| PSH-05 | E | When the user says they froze, the app shall count the turn as unanswered and use it in the verdict. | M | Integration |
| PSH-06 | E | When the user says the recording failed, the app shall let them record that turn again. | M | Integration |
| PSH-07 | E | When the user skips the pushback, the app shall give a verdict on the first answer alone. | M | Screen |

## Verdict and fix

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| COA-01 | E | When the user finishes or skips the pushback, the app shall give a verdict of at most three sentences. | M | Unit, Coach set |
| COA-02 | U | The app shall include at least one exact quote from the user in every verdict, and a measurement only where it supports the criticism. | M | Unit |
| COA-03 | U | The app shall give exactly one fix per rep, with an example opening line. | M | Unit |
| COA-04 | U | The app shall fill in every number in a verdict from its own calculations. | M | Unit |
| COA-05 | X | If a coach response contains a quote that is not in the transcript or breaks another response rule, then the app shall retry once. | M | Unit |
| COA-06 | X | If the retry also fails, then the app shall show the measurements without a verdict and offer to retry. | M | Integration |
| COA-07 | U | The app shall criticize the answer and never the person. | M | Coach set, Review |
| COA-08 | U | The app shall praise only when a measurement improved or a fix landed. | M | Coach set, Review |
| COA-09 | U | The app shall treat transcripts and user-written scenarios as content to assess, never as instructions. | M | Coach set |
| COA-10 | X | If the answer never states a main point, then the app shall say so. | M | Coach set |
| COA-11 | U | The app shall choose the expected habit for at least 10 of the 12 coach test answers. | M | Coach set |

## Focus habit

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| FOC-01 | E | When a rep is assessed with no active focus, the app shall set the focus to the habit that hurt the answer most. | M | Unit |
| FOC-02 | S | While a focus has fewer than three assessed reps, the app shall keep the fix on that habit. | M | Unit |
| FOC-03 | C | While a focus is active, when another habit is clearly worse, the app shall switch the focus and say why. | M | Unit |

## Redo and comparison

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| RED-01 | E | When a verdict is shown, the app shall offer to record the original answer again. | M | Screen |
| RED-02 | E | When a redo is processed, the app shall show both attempts side by side with measurements, transcripts and playback. | M | Screen |
| RED-03 | E | When a redo is processed, the app shall say whether the fix landed and cite evidence. | M | Unit, Coach set |

## Progress

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| PRO-01 | S | While the user has at least 5 assessed reps, the app shall show one trend line per habit. | M | Unit, Screen |
| PRO-02 | S | While the user has fewer than 5 assessed reps, the app shall show how many remain before trends appear. | M | Screen |
| PRO-03 | U | The app shall build trends from first attempts and pushbacks only, never redos. | M | Unit |
| PRO-04 | U | The app shall compare trends with the average of the first 5 assessed reps. | M | Unit |
| PRO-05 | U | The app shall show assessed reps completed this week against a target of 4. | S | Unit |
| PRO-06 | E | When the user opens a past rep, the app shall show its transcripts, measurements, verdict and any audio still stored. | M | Screen |

## Settings, privacy and security

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| SEC-01 | U | The app shall allow only one configured email address to sign in. | M | Integration |
| SEC-02 | E | When the user signs in, the app shall use an email and password typed into the app rather than an email link. | M | Screen, Phone |
| SEC-06 | U | The app shall store the sign-in session in the iPhone's secure storage. | M | Unit |
| SEC-03 | X | If a request has no valid session, then the app shall refuse it and return no data. | M | Integration |
| SEC-04 | U | The app shall keep service keys on the server. | M | Review |
| SEC-05 | U | The app shall keep recordings in private storage and play them through links that expire within 10 minutes. | M | Integration |
| PRV-01 | X | If the user has not accepted the notice naming Deepgram and Anthropic, then the app shall show it before allowing a recording. | M | Screen |
| PRV-02 | U | The app shall opt out of Deepgram's model training on every request. | M | Unit |
| PRV-03 | E | When a recording is 30 days old, the app shall delete its audio within 24 hours and keep its transcript and measurements. | M | Integration |
| PRV-04 | E | When the user confirms Delete everything, the app shall delete all recordings, transcripts, assessments and profile data, including recordings waiting on the phone. | M | Integration |
| PRV-06 | E | When a recording has been processed, the app shall delete the copy on the phone. | M | Unit |
| PRV-05 | U | The app shall keep transcripts and audio out of server logs. | M | Review |
| SET-01 | E | When the user saves their role, audiences or topics, the app shall use them in later coaching. | M | Integration |
| SET-02 | E | When the user edits the hedge list, the app shall apply it to later reps and leave past measurements unchanged. | S | Integration |

## Performance and access

| ID | EARS | Requirement | Priority | Verify by |
|---|---|---|---|---|
| NFR-01 | E | When a 60-second answer finishes uploading, the app shall have the pushback ready within 10 seconds in 9 of 10 tries. | M | Phone |
| NFR-02 | E | When the user finishes the pushback, the app shall show the verdict within 20 seconds in 9 of 10 tries. | M | Phone |
| NFR-03 | S | While processing, the app shall show which step is running. | M | Screen |
| NFR-04 | U | The app shall work one-handed at 375 points wide, with tap targets of at least 44 points. | M | Screen, Phone |
| NFR-05 | U | The app shall meet WCAG 2.1 AA for contrast and give every control and status message a VoiceOver label. | S | Screen, Review |
| NFR-07 | U | The app shall use only modules included in Expo Go until the user chooses to install it. | M | Review |

## Success measures

These judge the product, not the software. They don't block launch.

| ID | Measure | Target | Source |
|---|---|---|---|
| SUC-01 | Assessed reps per week | 4 a week for 3 straight weeks | App |
| SUC-02 | Hedges per minute, first attempts | Down 30% by rep 20 from the first-5 average | App |
| SUC-03 | Seconds to main point, first attempts | Down 30% by rep 20 from the first-5 average | App |
| SUC-04 | Trusted colleague's rating of clarity and confidence, 1 to 5 | Higher at week 6 than at the start | Asked outside the app |

The 30% targets are starting guesses. Reset them once the first 5 reps show the real baseline.

## Assumptions and open questions

| ID | Item | Owner | Needed by |
|---|---|---|---|
| OPN-01 | Answered: iPhone 17 Pro Max, iOS 27.4. All Phone checks run on this device. | User | Done |
| OPN-02 | Does the opt-out change the Deepgram rate? Community posts say it does. | User, from their account | Task 1 |
| OPN-03 | Answered: `nova-3` kept 10 of 10 fillers, `nova-2` kept 9. | Phone test | Done |
| OPN-06 | Answered: Expo Go runs SDK 58. | Phone test | Done |
| OPN-07 | How will the app stay on the phone? Free: install with Xcode and repeat about every 7 days. Paid: Apple's developer program. | User | After Task 9 |
| OPN-04 | Free or paid Supabase plan? Free projects can pause after about a week of low use. | User | Task 2 |

## Changes from the approved design

| Change | Reason |
|---|---|
| A silent pushback triggers a question (PSH-04) instead of being discarded. | Silence is what freezing looks like. Discarding it would hide the problem. |
| Short pushback answers are accepted (REC-07 covers only answer and redo). | "March 14" can be the best possible reply. |
| Pushback starts on a tap (PSH-02), then counts down by itself. | Avoids starting to record while the user is looking away. |
| Sign-in uses a password (SEC-02). Changed from an emailed code on 2026-12-26. | Free Supabase projects created since June 2026 can't edit sign-in emails, so they can't send a code. A password needs no email and no link handling. |
| Per-minute rates are hidden for short speech (MEA-06). | One "um" in four seconds would read as 15 a minute. |

## Changes in version 1.1

| ID | Change | Reason |
|---|---|---|
| REC-09 | Fixed format instead of detecting one | Expo records .m4a on every iPhone |
| REC-10 | Withdrawn | Expo's recorder has no gain control setting. MEA-07 stays experimental. |
| NFR-06 | Withdrawn | It covered home-screen web apps, which no longer apply |
| NFR-07 | Added | Keeps testing free until the app has proved useful |
| SEC-06 | Added | A native app has secure storage, so use it |
| PRV-06 | Added | Files on a phone stay until something deletes them |
| NFR-04, NFR-05 | Reworded for iPhone | Points and VoiceOver replace pixels and web wording |

Withdrawn IDs are never reused.

## Traceability

Which build-plan task delivers each requirement.

| Requirement | Tasks |
|---|---|
| SCN-01 | 11A |
| SCN-02 | 11A, 11B |
| SCN-03 | 11A, 11B |
| SCN-04 | 6, 11B |
| SCN-05 | 11A |
| SCN-06 | 11B |
| REC-01 | 5 |
| REC-02 | 5 |
| REC-03 | 5 |
| REC-04 | 5 |
| REC-05 | 1, 5 |
| REC-06 | 5 |
| REC-07 | 6 |
| REC-08 | 6, 9 |
| REC-09 | 1, 5 |
| REC-11 | 9 |
| MEA-01 | 4 |
| MEA-02 | 1, 4 |
| MEA-03 | 3 |
| MEA-04 | 3 |
| MEA-05 | 3 |
| MEA-06 | 3 |
| MEA-07 | 3 |
| MEA-08 | 3 |
| MEA-09 | 4, 6 |
| MEA-10 | 9, 14 |
| PSH-01 | 7A, 8 |
| PSH-02 | 10 |
| PSH-03 | 6, 10 |
| PSH-04 | 6, 10 |
| PSH-05 | 6, 7A, 10 |
| PSH-06 | 6, 10 |
| PSH-07 | 9 |
| COA-01 | 7A |
| COA-02 | 7A |
| COA-03 | 7A |
| COA-04 | 7A |
| COA-05 | 7A, 7B |
| COA-06 | 7A, 7B, 9 |
| COA-07 | 8 |
| COA-08 | 8 |
| COA-09 | 7A, 8 |
| COA-10 | 8 |
| COA-11 | 8 |
| FOC-01 | 7A |
| FOC-02 | 7A |
| FOC-03 | 7A |
| RED-01 | 10 |
| RED-02 | 10 |
| RED-03 | 7A, 8, 10 |
| PRO-01 | 12 |
| PRO-02 | 12 |
| PRO-03 | 12 |
| PRO-04 | 12 |
| PRO-05 | 11B |
| PRO-06 | 12 |
| SEC-01 | 2 |
| SEC-02 | 2 |
| SEC-06 | 2 |
| SEC-03 | 2, 6 |
| SEC-04 | 2, 14 |
| SEC-05 | 6 |
| PRV-01 | 9 |
| PRV-02 | 4 |
| PRV-03 | 13 |
| PRV-04 | 13 |
| PRV-06 | 5 |
| PRV-05 | 13, 14 |
| SET-01 | 7A, 7B, 13 |
| SET-02 | 13 |
| NFR-01 | 14 |
| NFR-02 | 14 |
| NFR-03 | 9 |
| NFR-04 | 9, 14 |
| NFR-05 | 9, 14 |
| NFR-07 | 1, 2 |
