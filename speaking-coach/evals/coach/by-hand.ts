import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Complete } from "../../core/coach/run.ts";

/** Thrown when a prompt has been written out and its reply isn't there yet. */
export class Waiting extends Error {}

/**
 * Stands in for the Claude call when there is no API key. Writes each prompt to a file and
 * reads the reply from another. File names are scrambled so they don't hint at the expected habit.
 */
export function byHand(dir: string, id: string, onReply: () => void): Complete {
  mkdirSync(dir, { recursive: true });
  let attempt = 0;
  return async (prompt, schema) => {
    const name = `${createHash("sha256").update(id).digest("hex").slice(0, 6)}-${++attempt}`;
    const reply = join(dir, `${name}.json`);
    if (existsSync(reply)) {
      onReply();
      try {
        return JSON.parse(readFileSync(reply, "utf8"));
      } catch {
        return null;
      }
    }
    writeFileSync(
      join(dir, `${name}.md`),
      `# System prompt\n\n${prompt.system}\n\n# User message\n\n${prompt.user}\n\n# Reply format\n\nOne JSON object matching this schema, and nothing else:\n\n${JSON.stringify(z.toJSONSchema(schema), null, 2)}\n`,
    );
    throw new Waiting(name);
  };
}
