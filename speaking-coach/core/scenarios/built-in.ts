import { type Habit, HABITS, type Scenario } from "../types.ts";

type Row = [listener: string, question: string, limitSeconds: 30 | 60 | 90 | 120];

const ROWS: Record<Habit, Row[]> = {
  // Messy topics with a short clock. The skill is getting to the point.
  rambling: [
    ["CEO", "I have one minute before my next call. Where are we on the biggest thing you own?", 60],
    ["CFO", "Your roadmap slipped. What happened?", 60],
    ["Board member", "In plain terms, what does your product team do for this company?", 60],
    ["Head of Sales", "A customer wants to know what's coming this year. What do I tell them?", 60],
    ["Engineering lead", "We have three top priorities. Which one is first?", 30],
    ["CEO", "I read your strategy document and I still don't know what we're betting on. What is it?", 60],
    ["Peer", "You killed a project my team was counting on. Why?", 60],
    ["CFO", "What did we get for the money we spent on product last quarter?", 90],
    ["Legal", "Explain this feature to me as if I'll have to defend it to a regulator.", 90],
    ["Direct report", "How do you decide what we say no to?", 60],
  ],
  // Questions that demand a position. The skill is taking one.
  hedging: [
    ["CEO", "Yes or no: will this ship by the end of the quarter?", 30],
    ["CFO", "Should we fund your team or the sales team next year?", 60],
    ["Board member", "Is your product better than the market leader's?", 60],
    ["Engineering lead", "Do we rebuild the platform or keep patching it? You choose.", 60],
    ["Head of Sales", "I need this feature to close a deal. Are you building it or not?", 60],
    ["CEO", "Which of our products would you shut down?", 60],
    ["Peer", "Your designers and my engineers disagree. Who's right?", 60],
    ["Direct report", "Am I getting promoted this cycle?", 60],
    ["Legal", "Are you comfortable owning the risk on this launch?", 60],
    ["CFO", "How confident are you in this forecast, and what would you stake on it?", 60],
  ],
  // Attacks with no easy answer. The skill is replying at once and head-on.
  freezing: [
    ["CEO", "I'm losing confidence in this plan. Change my mind.", 60],
    ["Board member", "Your competitor shipped this a year ago. What have you been doing?", 60],
    ["CFO", "I could cut your team by a third and nobody would notice. Tell me I'm wrong.", 60],
    ["Engineering lead", "My team thinks product just hands us half-finished ideas. What do you say to that?", 60],
    ["Head of Sales", "We lost our biggest deal this year because of your product. Do you own that?", 60],
    ["CEO", "You told me the opposite last month. Which version is true?", 30],
    ["Peer", "Everyone in this room knows this project is failing. Why won't you say it?", 60],
    ["Legal", "Who approved this? Because it wasn't us.", 30],
    ["Direct report", "The team doesn't trust leadership right now, and that includes you. What are you going to do?", 60],
    ["Board member", "If you were starting over, would you hire yourself for this job?", 60],
  ],
  // Set pieces with room to breathe. The skill is pace, pauses and strong endings.
  delivery: [
    ["Whole company", "Open the all-hands by announcing the one goal that matters this year.", 90],
    ["Board member", "Walk us through the biggest product decision you made this year.", 120],
    ["CEO", "Pitch me the next big investment. Make me want it.", 90],
    ["Your own team", "We just missed a major launch. Address the team.", 90],
    ["Conference audience", "What does the industry get wrong about building products?", 120],
    ["Head of Sales", "Fire up the sales team about the release that ships next week.", 60],
    ["Candidate you want to hire", "Why should I leave a good job to come work for you?", 90],
    ["Unhappy customer", "Your last release broke our workflow. Why should we stay?", 60],
    ["Executive team", "Present your recommendation to cut a product some people here love.", 120],
    ["Direct report", "What does great work look like on this team?", 90],
  ],
};

export const BUILT_IN: Scenario[] = HABITS.flatMap((habit) =>
  ROWS[habit].map(([listener, question, limitSeconds], i) => ({
    id: `${habit}-${String(i + 1).padStart(2, "0")}`,
    habit,
    listener,
    question,
    limitSeconds,
  })),
);

const ABOUT: Record<Habit, string> = {
  rambling: "Messy topics with a short clock. The skill is getting to the point.",
  hedging: "Questions that demand a position. The skill is taking one.",
  freezing: "Attacks with no easy answer. The skill is replying at once and head-on.",
  delivery: "Set pieces with room to breathe. The skill is pace, pauses and strong endings.",
};

/** The review document at docs/speaking-coach/scenarios.md. Regenerate with `npm run scenarios`. */
export function toMarkdown(scenarios: Scenario[]): string {
  const sections = HABITS.map((habit) => {
    const rows = scenarios
      .filter((s) => s.habit === habit)
      .map((s) => `| ${s.id} | ${s.listener} | ${s.question} | ${s.limitSeconds} s |`);
    const title = habit[0]!.toUpperCase() + habit.slice(1);
    return `## ${title}\n\n${ABOUT[habit]}\n\n| ID | Listener | They say | Limit |\n|---|---|---|---|\n${rows.join("\n")}\n`;
  });
  return `# Practice scenarios\n\nGenerated from \`speaking-coach/core/scenarios/built-in.ts\`. Every scenario also gets a live pushback based on the answer.\n\n${sections.join("\n")}`;
}
