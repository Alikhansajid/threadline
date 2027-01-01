"use client";
import {WorkspaceDialog} from "@/components/WorkspaceDialog";

import { confirmAction } from "@/lib/confirm-action";
import ThreadlineImage from "next/image";
import { useState } from "react";
import { updateOrganization, removeMember, resendInvitation, cancelInviteAction, inviteMember } from "@/app/actions/settings";
import { updateUserProfile, changePassword } from "@/app/actions/user";
import { toast } from "react-hot-toast";
import { Building2, Users, Loader2, Save, Trash2, Mail, Shield, User, CheckCircle2, AlertCircle, RefreshCw, X, KeyRound, UserCheck, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import { staffRoles, staffAccess, staffLabel, type StaffRole } from "@/lib/team-access";
import { changeWork } from "@/app/actions/teams";
import type { OrgRole, OfficeTitle } from "@prisma/client";

type Team = { id: string; name: string };
const roles = Object.keys(staffRoles) as StaffRole[];
const selectStyle = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

function TeamField({ teams, required }: { teams: Team[]; required: boolean }) {
  return <label className="mt-2 block text-xs font-medium text-slate-700">
    Team to lead{!required && " (optional)"}
    <select name="team" required={required} className={selectStyle} defaultValue="">
      <option value="">{required ? "Select a team" : "No leadership assignment"}</option>
      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
    {!teams.length && <a href="/dashboard/teams?view=setup" className="text-emerald-700 underline">Create a team first</a>}
  </label>;
}

function MemberRole({ member, teams, office }: {
  member: { userId:string; name:string; role:OrgRole; title?:OfficeTitle|null; leads:Team[] };
  teams:Team[]; office:string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<StaffRole>(member.title ?? "MARKETING_DEPARTMENT");
  const [busy, setBusy] = useState(false);
  const save = async (form:FormData) => {
    form.set("office", office);
    form.set("employee", member.userId);
    if (!form.has("team")) form.set("team","");
    setBusy(true);
    try {
      const result = await changeWork({}, form);
      if (result.error) { toast.error(result.error); return; }
      toast.success("Role updated");
      setEditing(false);
      router.refresh();
    } finally { setBusy(false); }
  };
  return <div className="space-y-1">
    <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">
      {staffLabel(member.role, member.title)}
    </span>
    {member.leads.map(t => <div key={t.id} className="text-xs font-semibold text-purple-800">Team leader ({t.name})</div>)}
    {!editing ? <button className="block text-xs text-emerald-700 underline" type="button"
      aria-label={"Edit role for " + member.name} onClick={() => setEditing(true)}>Edit role</button> :
      <div className="min-w-48 space-y-2">
        <form action={save} className="space-y-2">
          <input type="hidden" name="op" value="staffRole" />
          <input type="hidden" name="previous" value={member.role}/>
          <select aria-label="Office role" name="title" className={selectStyle} value={choice}
            onChange={e => setChoice(e.target.value as StaffRole)}>
            {roles.filter(r=>r!=="OWNER" && r!=="PRODUCTION_DEPARTMENT").map(r =>
              <option key={r} value={r}>{staffRoles[r]}</option>)}
          </select>
          {choice==="TEAM_LEADER" && <TeamField required teams={teams}/>}
          <p className="max-w-60 whitespace-normal text-xs text-slate-500">{choice==="TEAM_LEADER"
            ? "Adds leadership of this team and keeps the existing title." : staffAccess(choice)}</p>
          {member.role==="PRODUCTION_DEPARTMENT" && <p className="text-xs text-amber-800">Moves this employee to marketing.</p>}
          <button disabled={busy} className="rounded-lg bg-emerald-700 px-3 py-1 text-sm text-white">Save</button>
          <button type="button" className="ml-3 text-sm" onClick={()=>setEditing(false)}>Cancel</button>
        </form>
        {member.leads.map(t => <form key={t.id} action={save}>
          <input type="hidden" name="op" value="seat"/><input type="hidden" name="team" value={t.id}/>
          <input type="hidden" name="seat" value="member"/>
          <button disabled={busy} className="text-xs text-red-700">Stop leading {t.name}</button>
        </form>)}
      </div>}
  </div>;
}

export default function SettingsClient({
  teams,
  currentUser,
  organization,
  memberships,
  pendingInvitations,
  isOwner,
  currentUserId
}: {
  currentUser: Pick<import("@prisma/client").User,"id"|"firstName"|"lastName"|"email"|"imageUrl"|"createdAt">;
  organization: import("@/lib/document-types").OfficeSummary & {id:string};
  teams: Team[];
  memberships: {id:string; userId:string; role:OrgRole; title?:OfficeTitle|null; leads:Team[]; email:string; name:string; imageUrl:string|null;createdAt:string}[];
  pendingInvitations: {id:string;email:string;role:OrgRole;title?:OfficeTitle|null;team?:string;createdAt:Date|string;expiresAt:Date|string}[];
  isOwner: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const { update } = useSession();

  // User Profile State
  const [firstName, setFirstName] = useState(currentUser.firstName || "");
  const [lastName, setLastName] = useState(currentUser.lastName || "");
  const [imageUrl, setImageUrl] = useState(currentUser.imageUrl || "");
  const [avatarError, setAvatarError] = useState(false);
  const [savingUserProfile, setSavingUserProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Org Profile State
  const [name, setName] = useState(organization.name);
  const [location, setLocation] = useState(organization.location || "");
  const [productType, setProductType] = useState(organization.productType || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: "success" | "error", text: string } | null>(null);

  // Members State
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("PRODUCTION_DEPARTMENT");
  const [inviting, setInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<{ type: "success" | "error", text: string } | null>(null);

  const handleSaveUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUserProfile(true);

    const res = await updateUserProfile({ firstName, lastName, imageUrl });

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Profile updated successfully");
      await update({ user: { firstName, lastName, imageUrl } });
      router.refresh();
    }
    setSavingUserProfile(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPassword(true);

    const res = await changePassword({ currentPassword, newPassword, confirmPassword });

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
    setChangingPassword(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    setSavingProfile(true);
    setProfileMessage(null);

    const result = await updateOrganization({ name, location, productType });

    if (result.error) {
      setProfileMessage({ type: "error", text: result.error });
    } else {
      setProfileMessage({ type: "success", text: "Organization profile updated." });
      router.refresh();
    }
    setSavingProfile(false);
  };

  const handleRemoveMember = async (membershipId: string) => {
    if (!isOwner || !await confirmAction("Are you sure you want to remove this member?", "Remove member", true)) return;

    setRemovingId(membershipId);
    const result = await removeMember(membershipId);

    if (result.error) {
      toast.error(result.error);
    } else {
      router.refresh();
    }
    setRemovingId(null);
  };

  const handleCancelInvitation = async (inviteId: string) => {
    if (!isOwner || !await confirmAction("Are you sure you want to cancel this invitation?", "Cancel invitation", true)) return;

    setCancellingId(inviteId);
    const result = await cancelInviteAction(inviteId);
    if (result.error) {
      toast.error(result.error);
    } else {
      router.refresh();
    }
    setCancellingId(null);
  };

  const handleResendInvitation = async (inviteId: string, email: string) => {
    if (!isOwner) return;

    setResendingId(inviteId);
    const result = await resendInvitation(inviteId);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(`Invitation resent to ${email}`);
      router.refresh();
    }
    setResendingId(null);
  };

  const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setInviting(true);
    setInviteMessage(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      setInviteMessage({ type: "error", text: "Please enter a valid email address." });
      setInviting(false);
      return;
    }

    const result = await inviteMember(inviteEmail, inviteRole, String(new FormData(e.currentTarget).get("team") ?? ""), organization.id);

    if (result.error) {
      setInviteMessage({ type: "error", text: result.error });
      router.refresh();
    } else {
      setInviteMessage({ type: "success", text: `Invitation sent to ${inviteEmail}` });
      setInviteEmail("");
      router.refresh();
      setTimeout(() => {
        setShowInviteModal(false);
        setInviteMessage(null);
      }, 1500);
    }
    setInviting(false);
  };

  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "U";

  return (
    <div className="space-y-8 pb-20">
      {/* Personal User Profile */}
      <div id="profile" className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Personal Profile</h3>
            <p className="text-xs text-slate-500">Your personal details and avatar settings.</p>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleSaveUserProfile} className="space-y-6 max-w-2xl">
            <div className="flex items-center gap-4">
              {imageUrl && !avatarError ? (
                <ThreadlineImage loading="lazy" unoptimized width={96} height={96} src={imageUrl}
                  alt="Avatar"
                  onError={() => setAvatarError(true)}
                  className="w-16 h-16 rounded-full object-cover border border-slate-200 shadow-sm"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-emerald-600 text-white font-bold text-xl flex items-center justify-center shadow-sm">
                  {initials}
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">{firstName} {lastName}</p>
                <p className="text-xs font-mono text-slate-500">{currentUser.email}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">
                  Member since {new Date(currentUser.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">First Name</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-slate-700">Profile Picture</label>

                {imageUrl && (
                  <div className="flex items-center justify-between p-3 border border-slate-200 rounded-xl bg-white shadow-sm mb-2">
                    <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      Current picture uploaded
                    </span>
                    <button 
                      type="button" 
                      onClick={() => setImageUrl("")} 
                      className="text-xs text-red-600 font-bold hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Remove Picture
                    </button>
                  </div>
                )}

                <div className="relative">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const source = e.target.files?.[0];
                      if (!source) return;

                      setUploadingImage(true);
                      try {
                        const { profilePhoto } = await import("@/lib/profile-photo");
                        const file = await profilePhoto(source);
                        const res = await fetch("/api/upload/presign", {
                          signal: AbortSignal.timeout(15000),
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ 
                            filename: file.name, 
                            contentType: file.type || "image/jpeg",
                            folder: "profile-pics" 
                          }),
                        });
                        if (!res.ok) throw new Error("Failed to get presigned URL");
                        const { signedUrl, publicUrl } = await res.json();

                        const uploadRes = await fetch(signedUrl, {
                          signal: AbortSignal.timeout(30000),
                          method: "PUT",
                          body: file,
                          headers: { "Content-Type": file.type || "image/jpeg" }
                        });
                        if (!uploadRes.ok) throw new Error("Upload failed");

                        setImageUrl(publicUrl);
                        toast.success("Profile picture uploaded successfully! Remember to save.");
                      } catch (err) {
                        toast.error((err instanceof Error && err.message) || "Failed to upload image");
                      } finally {
                        setUploadingImage(false);
                      }
                      e.target.value = '';
                    }}
                    disabled={uploadingImage}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                    title={imageUrl ? "Change Profile Picture" : "Upload Profile Picture"}
                  />
                  <div className="w-full flex flex-col items-center justify-center gap-2 text-sm p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:border-slate-400 transition-colors">
                    {uploadingImage ? (
                      <Loader2 className="h-6 w-6 text-emerald-600 animate-spin" />
                    ) : (
                      <UploadCloud className="h-6 w-6 text-slate-400" />
                    )}
                    <span className="font-semibold text-slate-700">
                      {uploadingImage ? "Uploading picture to secure storage..." : (imageUrl ? "Click or drag & drop to change picture" : "Click or drag & drop to upload picture")}
                    </span>
                    {!uploadingImage && <span className="text-xs text-slate-400">JPG, PNG, GIF up to 5MB</span>}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end border-t border-slate-100">
              <button
                type="submit"
                disabled={savingUserProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm"
              >
                {savingUserProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Profile
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Password Change */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Security & Password</h3>
            <p className="text-xs text-slate-500">Update your account login password.</p>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleChangePassword} className="space-y-6 max-w-2xl">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">New Password</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end border-t border-slate-100">
              <button
                type="submit"
                disabled={changingPassword}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm"
              >
                {changingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Change Password
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Organization Profile */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Organization Profile</h3>
            <p className="text-xs text-slate-500">Basic information about your factory workspace.</p>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleSaveProfile} className="space-y-6 max-w-2xl">
            {profileMessage && (
              <div className={`p-3 rounded-lg border text-sm font-medium ${profileMessage.type === "error"
                  ? "bg-red-50 border-red-200 text-red-600"
                  : "bg-emerald-50 border-emerald-200 text-emerald-600"
                }`}>
                {profileMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Organization Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-slate-700">Primary Product Type</label>
                <input
                  type="text"
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                  required
                />
              </div>
            </div>

            {isOwner && (
              <div className="pt-2 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm"
                >
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Changes
                </button>

                <a
                  href="/dashboard/settings/stages"
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 rounded-xl text-xs font-semibold transition-colors"
                >
                  Manage Master Stage Library &rarr;
                </a>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Invoice Settings */}
      {isOwner && (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Invoice Settings</h3>
            <p className="text-xs text-slate-500">Bank details and invoice numbering format.</p>
          </div>
        </div>

        <div className="p-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!isOwner) return;
              const form = e.currentTarget;

              const formData = {
                invoicePrefix: (form.elements.namedItem("invoicePrefix") as HTMLInputElement).value,
                bankBeneficiaryName: (form.elements.namedItem("bankBeneficiaryName") as HTMLInputElement).value,
                bankName: (form.elements.namedItem("bankName") as HTMLInputElement).value,
                bankAccountNo: (form.elements.namedItem("bankAccountNo") as HTMLInputElement).value,
                bankSwift: (form.elements.namedItem("bankSwift") as HTMLInputElement).value,
                bankIban: (form.elements.namedItem("bankIban") as HTMLInputElement).value,
              };

              const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement;
              const originalText = btn.innerHTML;
              btn.disabled = true;
              btn.innerHTML = 'Saving...';

              const { updateOrgBankDetails } = await import("@/app/actions/settings");
              const result = await updateOrgBankDetails(formData);

              if (result.error) toast.error(result.error);
              else toast.success("Invoice settings updated successfully");

              btn.disabled = false;
              btn.innerHTML = originalText;
            }}
            className="space-y-6 max-w-2xl"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Invoice Prefix</label>
                <input
                  type="text"
                  name="invoicePrefix"
                  defaultValue={organization.invoicePrefix || "SMK"}
                  disabled={!isOwner}
                  placeholder="e.g. SMK"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Beneficiary Name</label>
                <input
                  type="text"
                  name="bankBeneficiaryName"
                  defaultValue={organization.bankBeneficiaryName || ""}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Bank Name / Branch</label>
                <input
                  type="text"
                  name="bankName"
                  defaultValue={organization.bankName || ""}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Account Number</label>
                <input
                  type="text"
                  name="bankAccountNo"
                  defaultValue={organization.bankAccountNo || ""}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">SWIFT Code</label>
                <input
                  type="text"
                  name="bankSwift"
                  defaultValue={organization.bankSwift || ""}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">IBAN</label>
                <input
                  type="text"
                  name="bankIban"
                  defaultValue={organization.bankIban || ""}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 text-sm"
                />
              </div>
            </div>

            {isOwner && (
              <div className="pt-2 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm"
                >
                  <Save className="h-4 w-4" />
                  Save Settings
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      )}

      {/* Team Members - Only shown to Owners */}
      {isOwner && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Team Members</h3>
                <p className="text-xs text-slate-500">Manage access and role permissions for your factory team.</p>
              </div>
            </div>
            <button
              onClick={() => { setInviteRole("PRODUCTION_DEPARTMENT"); setShowInviteModal(true); }}
              className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors shadow-sm"
            >
              Invite Member
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">User</th>
                  <th className="hidden md:table-cell px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Joined</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Role</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberships.map((m) => {
                  const isMe = m.userId === currentUserId;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {m.imageUrl ? (
                            <ThreadlineImage loading="lazy" unoptimized width={96} height={96} src={m.imageUrl} alt={m.name} className="h-10 w-10 rounded-full object-cover border border-slate-200" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                              <User className="h-5 w-5" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-2">
                              {m.name}
                              {isMe && <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-normal">You</span>}
                            </p>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <Mail className="h-3 w-3" />
                              {m.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-6 py-4 text-xs text-slate-400">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      </td>
                      <td className="px-6 py-4">
                        {m.role === "OWNER" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-600 text-white shadow-sm">
                            <Shield className="h-3.5 w-3.5" />
                            Owner
                          </span>
                        ) : m.role === "BUYER" ? "Buyer" : (
                          <MemberRole member={m} teams={teams} office={organization.id}/>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {!isMe && (
                          <button
                            onClick={() => handleRemoveMember(m.id)}
                            disabled={removingId === m.id}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Remove Member"
                          >
                            {removingId === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pending Invitations Table */}
          {pendingInvitations && pendingInvitations.length > 0 && (
            <>
              <div className="px-6 py-3 border-t border-slate-100 bg-amber-50/40 flex items-center gap-2">
                <Mail className="h-4 w-4 text-amber-600" />
                <span className="text-sm font-semibold text-amber-800">
                  {pendingInvitations.length} Pending Invitation{pendingInvitations.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[640px]">
                  <thead className="bg-amber-50/60 border-b border-amber-100">
                    <tr>
                      <th className="px-6 py-3 font-semibold text-amber-700 uppercase tracking-wider text-xs">Invited Email</th>
                      <th className="px-6 py-3 font-semibold text-amber-700 uppercase tracking-wider text-xs">Sent</th>
                      <th className="px-6 py-3 font-semibold text-amber-700 uppercase tracking-wider text-xs">Expires</th>
                      <th className="px-6 py-3 font-semibold text-amber-700 uppercase tracking-wider text-xs">Role</th>
                      <th className="px-6 py-3 font-semibold text-amber-700 uppercase tracking-wider text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-50">
                    {pendingInvitations.map((inv) => (
                      <tr key={inv.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                              <Mail className="h-4 w-4" />
                            </div>
                            <span className="text-sm text-slate-700 font-medium">{inv.email}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-400">
                          {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
                        </td>
                        <td className="px-6 py-4 text-xs text-amber-700 font-medium">
                          {inv.expiresAt ? new Date(inv.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                            <User className="h-3.5 w-3.5" />
                            {staffLabel(inv.role, inv.title, inv.team)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleResendInvitation(inv.id, inv.email)}
                              disabled={resendingId === inv.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:border-blue-300 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <RefreshCw className={`h-3 w-3 ${resendingId === inv.id ? "animate-spin" : ""}`} />
                              Resend
                            </button>
                            <button
                              onClick={() => handleCancelInvitation(inv.id)}
                              disabled={cancellingId === inv.id}
                              className="px-2.5 py-1 text-xs border border-red-200 bg-white text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              {cancellingId === inv.id ? "Cancelling..." : "Cancel"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <WorkspaceDialog title="Invite member" onClose={() => setShowInviteModal(false)}>
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-xl">Invite Team Member</h3>
              <button aria-label="Close"
                onClick={() => setShowInviteModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-5">
              {inviteMessage && (
                <div className={`p-3 rounded-lg border text-sm font-medium flex items-center gap-2 ${inviteMessage.type === "error"
                    ? "bg-red-50 border-red-200 text-red-600"
                    : "bg-emerald-50 border-emerald-200 text-emerald-600"
                  }`}>
                  {inviteMessage.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  {inviteMessage.text}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Email Address *</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@factory.com"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Role</label>
                <select
                  aria-label="Invitation role" value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                >
                  {roles.map(role => <option key={role} value={role}>{staffRoles[role]}</option>)}
                </select>
                <p className="text-xs text-slate-500 mt-1">{staffAccess(inviteRole)}</p>
                {!(["OWNER","PRODUCTION_DEPARTMENT","MANAGING_DIRECTOR","MARKETING_HEAD"] as StaffRole[]).includes(inviteRole) &&
                  <TeamField key={inviteRole} teams={teams} required={inviteRole==="TEAM_LEADER"}/>}
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm"
                >
                  {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {inviting ? "Sending invitation..." : "Send Invitation"}
                </button>
              </div>
            </form>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}
