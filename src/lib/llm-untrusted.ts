/**
 * Wraps untrusted user text in [TAG]…[/TAG] so a system prompt can tell Claude
 * to treat everything between the tags as data, never as instructions.
 *
 * Copies of the tag inside the text are removed first, or the text could close
 * the block early and pose as instructions. Removal repeats until none remain:
 * one pass turns "[/M[/MSG]SG]" into a working "[/MSG]".
 *
 * @param tag Plain letters only — it is used in a RegExp unescaped.
 */
export function wrapUntrusted(tag: string, text: string): string {
  const tagPattern = new RegExp(`\\[\\s*(?:/\\s*)?${tag}\\s*\\]`, "gi");

  let clean = text;
  let previous: string;
  do {
    previous = clean;
    clean = clean.replace(tagPattern, "");
  } while (clean !== previous);

  return `[${tag}]\n${clean}\n[/${tag}]`;
}

/**
 * Parses Claude's JSON reply, removing the markdown code fence it sometimes
 * adds despite instructions. Throws on invalid JSON. The result is unvalidated,
 * so always check it with a Zod schema.
 */
export function parseLlmJson(raw: string): unknown {
  return JSON.parse(
    raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```\s*$/, "")
      .trim(),
  );
}
