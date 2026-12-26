/** How each built-in listener reads at the start of a sentence. */
export const NAMES: Record<string, string> = {
  CEO: "The CEO",
  CFO: "The CFO",
  "Board member": "A board member",
  "Head of Sales": "The head of sales",
  "Engineering lead": "The engineering lead",
  Peer: "A peer",
  Legal: "Legal",
  "Direct report": "A direct report",
  "Whole company": "The whole company",
  "Your own team": "Your own team",
  "Conference audience": "The conference audience",
  "Candidate you want to hire": "A candidate you want to hire",
  "Unhappy customer": "An unhappy customer",
  "Executive team": "The executive team",
};

/** A listener the user typed is kept as written, with a capital first letter. */
export const asker = (listener: string): string =>
  NAMES[listener] ?? listener.charAt(0).toUpperCase() + listener.slice(1);
