"use server";

import { signIn } from "@/auth";
import { clientId, googleEnabled } from "@/lib/google-auth";

export async function startGoogleLogin(destination: string) {
  if (!googleEnabled) return {error:"Google sign-in is unavailable. Please use email."};
  const redirectTo = typeof destination === "string" && /^\/(?!\/)[a-zA-Z0-9_/-]*$/.test(destination)
    ? destination : "/invite-check";
  const url = new URL(await signIn("google", {redirect:false, redirectTo}));
  if (url.origin !== "https://accounts.google.com" || url.searchParams.get("client_id") !== clientId) {
    return {error:"Could not start Google sign-in. Try again or use email."};
  }
  return {url:url.href};
}
