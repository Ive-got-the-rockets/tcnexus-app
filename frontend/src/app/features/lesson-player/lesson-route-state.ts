/** Parses only a supplied resume value; a missing value must leave saved progress intact. */
export function resumeTimeFromQuery(value: string | null): number | null {
  if (value === null) return null;
  const resume = Number(value);
  return Number.isFinite(resume) && resume >= 0 ? resume : null;
}

/** The close control returns to the same level that opened the lesson. */
export function closeDestinationQuery(level: string | null): Record<string, string> {
  return level ? { level } : {};
}
