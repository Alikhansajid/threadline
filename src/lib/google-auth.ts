import "server-only";
import { z } from "zod";

export const clientId = process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID;
export const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET;
export const googleEnabled = Boolean(clientId?.trim() && clientSecret?.trim());

// Auth.js validates the OIDC response. Only accept a verified address and stable subject.
export function googleProfile(input: unknown) {
  const profile = z.object({
    sub: z.string().min(1),
    email: z.string().trim().toLowerCase().email().max(254),
    email_verified: z.literal(true),
    given_name: z.string().optional(),
    family_name: z.string().optional(),
    name: z.string().optional(),
    picture: z.string().optional(),
  }).safeParse(input);
  if (!profile.success) throw Error("Google did not provide a verified email.");
  const p = profile.data;
  return {
    id: p.sub, email: p.email,
    firstName: (p.given_name || p.name || "").trim().slice(0,100) || null,
    lastName: p.family_name?.trim().slice(0,100) || null,
    image: p.picture?.startsWith("https://") ? p.picture : null,
  };
}
