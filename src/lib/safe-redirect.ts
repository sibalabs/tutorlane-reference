// Only same-site paths are allowed after sign-in. "?next=https://evil.example" or
// "?next=//evil.example" would otherwise turn the sign-in page into an open redirect.
export function safeNextPath(next: string | null | undefined, fallback = "/students"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  try {
    const url = new URL(next, "https://tutorlane.invalid");
    return url.origin === "https://tutorlane.invalid" ? `${url.pathname}${url.search}` : fallback;
  } catch {
    return fallback;
  }
}

export const INVITE_TOKEN = /^[0-9a-f]{64}$/;
