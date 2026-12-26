# Phone test results

Run December 26, 2026 (UTC) on an iPhone 17 Pro Max, iOS 27.4, in Expo Go with SDK 58. **Passed.**

## Recording

| Check | Result | Source |
|---|---|---|
| Record 60 seconds, play back | Pass | Reported by user |
| Force-quit, reopen, record again | Pass | Reported by user |
| Lock the screen at 20 seconds | Pass | Reported by user |
| File format | AAC in .m4a, 44.1 kHz, about 130 kb/s, 22.7 seconds | Measured from the shared file |

Expo Go needed the same Expo account signed in on the phone and the Mac (`npx expo login`).

## Transcription

One recording of the script, with 10 fillers. Options as in the technical spec.

| Model | Fillers found | Request time |
|---|---|---|
| `nova-3` | 10 of 10 | 0.8 s |
| `nova-2` | 9 of 10 | 0.3 s |

**Decision:** `DEEPGRAM_MODEL=nova-3`. The pass mark was 8 of 10.

- Both models wrote most "uh"s as "um". The app counts them together, so the total is unaffected. Never report "um" and "uh" separately.
- `nova-3` wrote "roadmap" as "road map" and "14" as "fourteenth".

## Not tested

- Fillers in natural speech. These were read from a script, so they may be clearer than real ones. Check again with the first real reps.
- An incoming call during a recording.
- Noisy rooms, AirPods, or answers near the two-minute limit.
- Whether the training opt-out changes the Deepgram rate (OPN-02).

The transcript is saved as `speaking-coach/tests/fixtures/deepgram-response.json`. The audio is not in the repository. The test app was deleted; its code is at commit `7202870`, `spike/phone-test/App.tsx`.
