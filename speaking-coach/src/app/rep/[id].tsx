import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { DEFAULT_HEDGES } from "../../../core/measure/hedges.ts";
import { nextStep, type RepDetail } from "../../../core/reps/steps.ts";
import { asker } from "../../../core/scenarios/asker.ts";
import type { TurnKind } from "../../../core/types.ts";
import { ApiFailure } from "../../api";
import { PrivacyNotice } from "../../components/privacy-notice";
import { Recorder } from "../../components/recorder";
import { CompareStep } from "../../components/rep/compare-step";
import { FrozeQuestion } from "../../components/rep/froze-question";
import { Measurements } from "../../components/rep/measurements";
import { Message } from "../../components/rep/message";
import { NoWords } from "../../components/rep/no-words";
import { PushbackStep } from "../../components/rep/pushback-step";
import { VerdictStep } from "../../components/rep/verdict-step";
import { Working } from "../../components/rep/working";
import { Screen } from "../../components/screen";
import { Body, Heading } from "../../components/ui";
import { type Queued, queue } from "../../record/queue";
import { sendQueued } from "../../record/upload";
import type { Recording } from "../../record/use-recorder";
import {
  acceptPrivacy, compareAttempts, getPushback, getVerdict, loadProfile, loadRep, setFroze, skipPushback, startRep,
} from "../../reps";
import { curly } from "../../text";

const SENDING = "Sending your answer";
const TRANSCRIBING = "Transcribing";
const QUESTIONING = "Writing the follow-up";
const JUDGING = "Finding the weak spot";
const COMPARING = "Comparing your attempts";

type Stage =
  | { at: "opening" }
  | { at: "cant_open"; message: string }
  | { at: "privacy" }
  | { at: "record"; kind: "answer" | "redo"; autoStart: boolean }
  | { at: "working"; steps: string[]; current: string }
  | { at: "unsent"; item: Queued; code: string }
  | { at: "nothing_to_coach"; item: Queued; turnId: string }
  | { at: "no_pushback" }
  | { at: "pushback"; question: string }
  | { at: "froze"; turnId: string }
  | { at: "no_verdict" }
  | { at: "verdict" }
  | { at: "no_comparison" }
  | { at: "compare"; hedgePhrases: string[] };

/** Shows the current step of one rep. The server decides the step, so reopening the app lands in the right place. */
export default function Rep() {
  const { id, record } = useLocalSearchParams<{ id: string; record?: string }>();
  // "Go again" opens a new rep on this same screen, which has to start fresh.
  return <OneRep key={id} id={id} record={record === "1"} />;
}

function OneRep({ id, record }: { id: string; record: boolean }) {
  const router = useRouter();
  const [rep, setRep] = useState<RepDetail | null>(null);
  const [view, setView] = useState<Stage>({ at: "opening" });
  const toToday = { label: "Back to Today", onPress: () => router.dismissTo("/") };
  const later = { ...toToday, label: "Leave it for later" };

  useEffect(() => {
    // A recording that never reached the server comes first. Offering it needs no connection.
    const item = queue.list().find((q) => q.repId === id);
    if (item) setView({ at: "unsent", item, code: "offline" });
    else void open(record);
    // Only when the screen first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const working = (steps: string[], current = steps[0]!) => setView({ at: "working", steps, current });

  async function open(autoStart = false) {
    try {
      const loaded = await loadRep(id);
      const step = nextStep(loaded);
      setRep(loaded);
      if (step === "answer") {
        const { privacyAcceptedAt } = await loadProfile();
        setView(privacyAcceptedAt ? { at: "record", kind: "answer", autoStart } : { at: "privacy" });
      } else if (step === "pushback") {
        const silent = loaded.turns.pushback?.status === "no_speech" ? loaded.turns.pushback : null;
        if (silent) setView({ at: "froze", turnId: silent.id });
        else await question(loaded.pushbackText);
      } else if (step === "verdict") await judge();
      else if (step === "redo") setView(autoStart ? { at: "record", kind: "redo", autoStart } : { at: "verdict" });
      else if (step === "compare") await compare();
      else {
        const { hedgePhrases } = await loadProfile();
        setView({ at: "compare", hedgePhrases: hedgePhrases ?? DEFAULT_HEDGES });
      }
    } catch (e) {
      setView({ at: "cant_open", message: (e as Error).message });
    }
  }

  async function question(written: string | null) {
    if (!written) working([QUESTIONING]);
    try {
      setView({ at: "pushback", question: written ?? (await getPushback(id)).text });
    } catch {
      setView({ at: "no_pushback" });
    }
  }

  async function answerFroze(turnId: string, froze: boolean) {
    working([froze ? JUDGING : QUESTIONING]);
    try {
      await setFroze(turnId, froze);
    } catch (e) {
      setView({ at: "cant_open", message: (e as Error).message });
      return;
    }
    await open();
  }

  async function compare() {
    working([COMPARING]);
    try {
      await compareAttempts(id);
    } catch {
      setView({ at: "no_comparison" });
      return;
    }
    await open();
  }

  function save(kind: TurnKind, recording: Recording) {
    let item: Queued;
    try {
      item = queue.put(id, kind, recording);
    } catch {
      setView({ at: "cant_open", message: "This phone couldn’t save the recording. Check that it has free space." });
      return;
    }
    void send(item);
  }

  async function send(item: Queued) {
    const steps = [SENDING, TRANSCRIBING];
    working(steps);
    try {
      const turn = await sendQueued(item, () => working(steps, TRANSCRIBING));
      if (turn.status === "no_speech" && item.kind !== "pushback") setView({ at: "nothing_to_coach", item, turnId: turn.turnId });
      else await open();
    } catch (e) {
      setView({ at: "unsent", item, code: e instanceof ApiFailure ? e.code : "internal" });
    }
  }

  async function judge() {
    working([JUDGING]);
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
    working([JUDGING]);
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
            setView({ at: "record", kind: "answer", autoStart: false });
          }}
        />
      );

    case "record": {
      const { listener, question, limitSeconds } = rep!.scenario;
      return (
        <Screen>
          <Recorder
            limitSeconds={limitSeconds} autoStart={view.autoStart} onRecording={(r) => save(view.kind, r)} onLeave={toToday.onPress}
            question={
              <View style={{ gap: 4 }}>
                <Body>{view.kind === "redo" ? "Second attempt" : `${asker(listener)} asks you`}</Body>
                <Heading style={{ fontSize: 32, lineHeight: 35 }}>{curly(question)}</Heading>
                {view.kind === "redo" && <Body style={{ marginTop: 8 }}>{curly(rep!.assessments.verdict!.fix)}</Body>}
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
      const { item, turnId } = view;
      const again = { label: "Record again", onPress: () => void open(true) };
      const seconds = Math.floor(item.durationMs / 1000);
      if (item.durationMs >= 5000) return <NoWords item={item} turnId={turnId} action={again} leave={toToday} />;
      return (
        <Message
          title={`That was ${seconds} ${seconds === 1 ? "second" : "seconds"}. There’s nothing to coach yet.`}
          body="Give it at least 5 seconds. This one doesn’t count as a rep." action={again} leave={toToday}
        />
      );
    }

    case "no_pushback":
      return (
        <Message
          title="The follow-up didn’t come through." body="Your answer is saved."
          action={{ label: "Try again", onPress: () => void open() }}
          leave={{ label: "Skip to the verdict", onPress: () => void skip() }}
        />
      );

    case "pushback":
      return (
        <PushbackStep
          listener={rep!.scenario.listener} question={view.question} limitSeconds={rep!.scenario.limitSeconds}
          onRecording={(r) => save("pushback", r)} onSkip={() => void skip()}
        />
      );

    case "froze":
      return (
        <FrozeQuestion
          onFroze={() => void answerFroze(view.turnId, true)} onFailed={() => void answerFroze(view.turnId, false)}
        />
      );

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
          verdict={rep!.assessments.verdict!} measurements={rep!.turns.answer?.measurements ?? null}
          onRedo={() => setView({ at: "record", kind: "redo", autoStart: false })} onDone={toToday.onPress}
        />
      );

    case "no_comparison":
      return (
        <Message
          title="We couldn’t compare your attempts yet." body="Both recordings are saved."
          action={{ label: "Retry", onPress: () => void compare() }} leave={later}
        />
      );

    case "compare":
      return (
        <CompareStep
          rep={rep!} hedgePhrases={view.hedgePhrases} onDone={toToday.onPress}
          onAgain={async () => {
            const { repId } = await startRep(rep!.scenario.id);
            router.replace(`/rep/${repId}`);
          }}
        />
      );
  }
}
