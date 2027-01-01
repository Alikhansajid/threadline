import { createHash } from "node:crypto";
import { cookies } from "next/headers";

// The invitation link is a separate proof of mailbox access from the login session.
export async function invitationFilter(email: string) {
  const token = (await cookies()).get("threadline-invite")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return {
    tokenHash: createHash("sha256").update(token).digest("hex"),
    invitedEmail: email.trim().toLowerCase(),
    status: "PENDING" as const,
    expiresAt: { gt: new Date() },
  };
}
