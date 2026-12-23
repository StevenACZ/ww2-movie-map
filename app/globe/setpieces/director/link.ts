export function parseTime(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(?:(\d{1,2}):)?(\d{1,3}(?:\.\d{1,2})?)s?$/.exec(value.trim());
  if (!match) return undefined;
  return Number(match[1] ?? 0) * 60 + Number(match[2]);
}

export function sceneLink(base: string, id: string, t: number) {
  const url = new URL(base, location.origin);
  url.searchParams.set("event", id);
  url.searchParams.set("t", String(Math.round(t * 10) / 10));
  return url.href;
}

export function clock(seconds: number) {
  const whole = Math.floor(seconds + 0.001);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
