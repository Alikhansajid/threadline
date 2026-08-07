import { redirect } from "next/navigation";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getStageTemplates } from "@/app/actions/stages";
import StageLibraryClient from "./StageLibraryClient";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function SettingsStagesPage() {
  const { userId, role } = await getOrgContextWithRole();
  if (!userId) redirect("/sign-in");

  const { templates } = await getStageTemplates();
  const isOwner = role === "OWNER";

  return (
    <div className="p-6 max-w-4xl mx-auto w-full space-y-6">
      <Link
        href="/dashboard/settings"
        className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Settings
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Master Stage Library</h1>
        <p className="text-slate-500 text-sm mt-1">
          Manage default production stage templates for your factory. These act as the starting template pool when creating new orders.
        </p>
      </div>

      <StageLibraryClient initialTemplates={templates} isOwner={isOwner} />
    </div>
  );
}
