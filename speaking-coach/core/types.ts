export const HABITS = ["rambling", "hedging", "freezing", "delivery"] as const;
export type Habit = (typeof HABITS)[number];

export type TurnKind = "answer" | "pushback" | "redo";

export type Word = { text: string; startMs: number; endMs: number; confidence: number };

export type Transcript = { text: string; words: Word[] };

export type Measurements = {
  durationMs: number;
  /** First word start to last word end. */
  speechMs: number;
  /** Null when there are no words. */
  timeToFirstWordMs: number | null;
  /** Set only after the coach names the main point. */
  timeToPointMs: number | null;
  overLimitMs: number;
  /** Rates are null when speechMs is under 10 seconds. */
  wordsPerMinute: number | null;
  fillerCount: number;
  fillersPerMinute: number | null;
  hedgeCount: number;
  hedgesPerMinute: number | null;
  longPauseCount: number;
  /** Experimental. */
  volumeDropDb: number | null;
  unclearWords: string[];
};

export type Scenario = {
  id: string;
  /** Null for a scenario the user wrote. */
  habit: Habit | null;
  listener: string;
  question: string;
  limitSeconds: number;
};

/** Null means not set. For hedge phrases, it means the default list. */
export type SavedProfile = {
  role: string | null;
  audiences: string | null;
  topics: string | null;
  hedgePhrases: string[] | null;
  privacyAcceptedAt: string | null;
};
