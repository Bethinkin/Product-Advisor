import { writeFileSync } from "node:fs";
import { BUILT_IN, toMarkdown } from "../core/scenarios/built-in.ts";

writeFileSync(new URL("../../docs/speaking-coach/scenarios.md", import.meta.url), toMarkdown(BUILT_IN));
