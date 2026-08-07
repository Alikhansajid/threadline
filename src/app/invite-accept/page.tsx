import { redirect } from "next/navigation";

export default async function InviteAcceptPage() {
  redirect("/invite-check");
}

