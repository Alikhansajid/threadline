import { googleEnabled } from "@/lib/google-auth";
import { connection } from "next/server";
import SignUpForm from "./SignUpForm";

export default async function SignUpPage() {
  await connection();
  return <SignUpForm googleEnabled={googleEnabled} />;
}
