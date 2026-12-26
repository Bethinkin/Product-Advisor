/** Typographic quotes and apostrophes. */
export const curly = (text: string) => text.replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’");
