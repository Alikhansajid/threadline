/**
 * Converts a Date (or ISO string) to a human-readable relative time string.
 * 
 * Examples:
 *   - "just now"       (< 60 seconds)
 *   - "2 min ago"      (< 60 minutes)
 *   - "3 hours ago"    (< 24 hours)
 *   - "1 day ago"      (< 7 days)
 *   - "Aug 10, 2026"   (>= 7 days)
 */
export function relativeTime(date: Date | string | null | undefined): string {
  if (!date) return "—";

  const now = new Date();
  const then = typeof date === "string" ? new Date(date) : date;
  const diffMs = now.getTime() - then.getTime();

  if (diffMs < 0) return "just now"; // future dates treated as "just now"

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
  if (days < 7) return `${days} day${days !== 1 ? "s" : ""} ago`;

  return then.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
