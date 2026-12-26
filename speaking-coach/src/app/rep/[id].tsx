import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { nextStep, type RepDetail } from "../../../core/reps/steps.ts";
import { asker } from "../../../core/scenarios/asker.ts";
import { ApiFailure } from "../../api";
import { PrivacyNotice } from "../../components/privacy-notice";
import { Recorder } from "../../components/recorder";
import { Measurements } from "../../components/rep/measurements";
import { Message } from "../../components/rep/message";
import { PushbackOffer } from "../../components/rep/pushback-offer";
import { VerdictStep } from "../../components/rep/verdict-step";
import { Working } from "../../components/rep/working";
import { Screen } from "../../components/screen";
import { Body, Heading } from "../../components/ui";
import { type Queued, queue } from "../../record/queue";
import { sendQueued } from "../../record/upload";
import type { Recording } from "../../record/use-recorder";
import { acceptPrivacy, getVerdict, loadProfile, loadRep, skipPushback } from "../../reps";
import { curly } from "../../text";

const SENDING = "Sending your answer";
const TRANSCRIBING = "Transcribing";
const JUDGING = "Finding the weak spot";

type Stage =
  | { at: "opening" }
  | { at: "cant_open"; message: string }
  | { at: "privacy" }
  | { at: "record"; autoStart: boolean }
  | { at: "working"; steps: string[]; current: string }
  | { at: "unsent"; item: Queued; code: string }
  | { at: "nothing_to_coach"; durationMs: number }
  | { at: "pushback" }
  | { at: "no_verdict" }
  | { at: "verdict" };

/** Shows the current step of one rep. The server decides the step, so reopening the app lands in the right place. */
export default function Rep() {
  const { id, record } = useLocalSearchParams<{ id: string; record?: string }>();
  const router = useRouter();
  const [rep, setRep] = useState<RepDetail | null>(null);
  const [view, setView] = useState<Stage>({ at: "opening" });
  const toToday = { label: "Back to Today", onPress: () => router.dismissTo("/") };
  const later = { ...toToday, label: "Leave it for later" };

  useEffect(() => {
    // A recording that never reached the server comes first. Offering it needs no connection.
    const item = queue.list().find((q) => q.repId === id);
    if (item) setView({ at: "unsent", item, code: "offline" });
    else void open(record === "1");
    // Only when the screen first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(autoStart = false) {
    try {
      const loaded = await loadRep(id);
      const step = nextStep(loaded);
      setRep(loaded);
      if (step === "answer") {
        const { privacyAcceptedAt } = await loadProfile();
        setView(privacyAcceptedAt ? { at: "record", autoStart } : { at: "privacy" });
      } else if (step === "pushback") setView({ at: "pushback" });
      else if (step === "verdict") await judge();
      else setView({ at: "verdict" });
    } catch (e) {
      setView({ at: "cant_open", message: (e as Error).message });
    }
  }

  function save(recording: Recording) {
    let item: Queued;
    try {
      item = queue.put(id, "answer", recording);
    } catch {
      setView({ at: "cant_open", message: "This phone couldn’t save the recording. Check that it has free space." });
      return;
    }
    void send(item);
  }

  async function send(item: Queued) {
    const working = (current: string) => setView({ at: "working", steps: [SENDING, TRANSCRIBING], current });
    working(SENDING);
    try {
      const turn = await sendQueued(item, () => working(TRANSCRIBING));
      if (turn.status === "no_speech") setView({ at: "nothing_to_coach", durationMs: item.durationMs });
      else await open();
    } catch (e) {
      setView({ at: "unsent", item, code: e instanceof ApiFailure ? e.code : "internal" });
    }
  }

  async function judge() {
    setView({ at: "working", steps: [JUDGING], current: JUDGING });
    try {
      const { verdict, measurements } = await getVerdict(id);
      setRep((r) => r && {
        ...r,
        turns: { ...r.turns, answer: { ...r.turns.answer!, measurements } },
        assessments: { ...r.assessments, verdict },
      });
      setView({ at: "verdict" });
    } catch {
      setView({ at: "no_verdict" });
    }
  }

  async function skip() {
    setView({ at: "working", steps: [JUDGING], current: JUDGING });
    try {
      await skipPushback(id);
    } catch (e) {
      setView({ at: "cant_open", message: (e as Error).message });
      return;
    }
    setRep((r) => r && { ...r, pushbackSkipped: true });
    await judge();
  }

  switch (view.at) {
    case "opening":
      return <Screen>{null}</Screen>;

    case "cant_open":
      return <Message title={view.message} action={{ label: "Try again", onPress: () => void open() }} leave={toToday} />;

    case "privacy":
      return (
        <PrivacyNotice
          onLeave={toToday.onPress}
          onAccept={async () => {
            await acceptPrivacy();
            setView({ at: "record", autoStart: false });
          }}
        />
      );

    case "record": {
      const { listener, question, limitSeconds } = rep!.scenario;
      return (
        <Screen>
          <Recorder
            limitSeconds={limitSeconds} autoStart={view.autoStart} onRecording={save} onLeave={toToday.onPress}
            question={
              <View style={{ gap: 4 }}>
                <Body>{`${asker(listener)} asks you`}</Body>
                <Heading style={{ fontSize: 32, lineHeight: 35 }}>{curly(question)}</Heading>
              </View>
            }
          />
        </Screen>
      );
    }

    case "working":
      return <Working steps={view.steps} current={view.current} />;

    case "unsent": {
      const { item, code } = view;
      if (code === "wrong_step" || code === "not_found") {
        return (
          <Message
            title="This recording no longer fits its rep." body="The rep has moved on or been deleted, so it can’t be sent."
            action={{
              label: "Delete this recording",
              onPress: () => {
                queue.remove(item.repId, item.kind);
                toToday.onPress();
              },
            }}
            leave={later}
          />
        );
      }
      const heard = code === "transcription_failed";
      return (
        <Message
          title={heard ? "Your answer is safe. We couldn’t transcribe it yet." : "Your answer is safe on this phone. It hasn’t uploaded yet."}
          body={
            heard ? "Retry in a minute. You can close the app and come back to it."
            : code === "unauthorized" ? "Your sign-in expired. Go back to Today, sign out, sign in, then retry."
            : "Check your connection and retry. You can close the app and come back to it."
          }
          action={{ label: heard ? "Retry" : "Retry upload", onPress: () => void send(queue.list().find((q) => q.repId === id) ?? item) }}
          leave={later}
        />
      );
    }

    case "nothing_to_coach": {
      const seconds = Math.floor(view.durationMs / 1000);
      const short = view.durationMs < 5000;
      return (
        <Message
          title={short
            ? `That was ${seconds} ${seconds === 1 ? "second" : "seconds"}. There’s nothing to coach yet.`
            : "We didn’t hear any words."}
          body={short
            ? "Give it at least 5 seconds. This one doesn’t count as a rep."
            : "Check that nothing covers the microphone. This one doesn’t count as a rep."}
          action={{ label: "Record again", onPress: () => void open(true) }}
          leave={toToday}
        />
      );
    }

    case "pushback":
      return <PushbackOffer listener={rep!.scenario.listener} onSkip={() => void skip()} />;

    case "no_verdict":
      return (
        <Message
          title={`We couldn’t get a verdict.${rep?.turns.answer?.measurements ? " Your measurements are in." : ""}`}
          action={{ label: "Retry the verdict", onPress: () => void judge() }} leave={later}
        >
          {rep?.turns.answer?.measurements && <Measurements values={rep.turns.answer.measurements} />}
        </Message>
      );

    case "verdict":
      return (
        <VerdictStep
          verdict={rep!.assessments.verdict!} measurements={rep!.turns.answer?.measurements ?? null} onDone={toToday.onPress}
        />
      );
  }
}
