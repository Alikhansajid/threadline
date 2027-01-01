import { googleEnabled } from "@/lib/google-auth";
import { connection } from "next/server";
import SignInForm from "./SignInForm";

export default async function SignInPage() {
  await connection();
  return <SignInForm googleEnabled={googleEnabled} />;
}
