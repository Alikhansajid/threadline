"use client";

import { useState } from "react";
import { updateOrganization, removeMember } from "@/app/actions/settings";
import { Building2, Users, Loader2, Save, Trash2, Mail, Shield, User, CheckCircle2, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export default function SettingsClient({ 
  organization, 
  memberships, 
  pendingInvitations,
  isOwner,
  currentUserId
}: { 
  organization: any; 
  memberships: any[]; 
  pendingInvitations: any[];
  isOwner: boolean;
  currentUserId: string;
}) {
  const router = useRouter();

  // Profile State
  const [name, setName] = useState(organization.name);
  const [location, setLocation] = useState(organization.location);
  const [productType, setProductType] = useState(organization.productType);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{type: "success" | "error", text: string} | null>(null);

  // Members State
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  
  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"OWNER" | "PRODUCTION_MANAGER">("PRODUCTION_MANAGER");
  const [inviting, setInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<{type: "success" | "error", text: string} | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    setSavingProfile(true);
    setProfileMessage(null);

    const result = await updateOrganization({ name, location, productType });

    if (result.error) {
      setProfileMessage({ type: "error", text: result.error });
    } else {
      setProfileMessage({ type: "success", text: "Profile updated successfully." });
      router.refresh();
    }
    setSavingProfile(false);
  };

  const handleRemoveMember = async (membershipId: string) => {
    if (!isOwner || !confirm("Are you sure you want to remove this member?")) return;

    setRemovingId(membershipId);
    const result = await removeMember(membershipId);
    
    if (result.error) {
      alert(result.error);
    } else {
      router.refresh();
    }
    setRemovingId(null);
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    if (!isOwner || !confirm("Are you sure you want to revoke this invitation?")) return;

    setRevokingId(invitationId);
    const { revokeInvitation } = await import("@/app/actions/settings");
    const result = await revokeInvitation(invitationId);
    
    if (result.error) {
      alert(result.error);
    } else {
      router.refresh();
    }
    setRevokingId(null);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setInviteMessage(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      setInviteMessage({ type: "error", text: "Please enter a valid email address." });
      setInviting(false);
      return;
    }

    const { inviteMember } = await import("@/app/actions/settings");
    const result = await inviteMember(inviteEmail, inviteRole);

    if (result.error) {
      setInviteMessage({ type: "error", text: result.error });
    } else {
      setInviteMessage({ type: "success", text: `Invitation sent to ${inviteEmail}` });
      setInviteEmail("");
      router.refresh();
      // Optional: hide modal after success delay
      setTimeout(() => setShowInviteModal(false), 2000);
    }
    setInviting(false);
  };

  return (
    <div className="space-y-8 pb-20">
      {/* Organization Profile */}
      <div className="bg-[#171f36] rounded-2xl border border-white/5 overflow-hidden shadow-lg">
        <div className="p-6 border-b border-white/5 bg-[#222941]/50 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#CC3CFE]/10 text-[#CC3CFE]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-[#dbe1ff] text-lg">Organization Profile</h3>
            <p className="text-xs text-[#d5c0d6]">Basic information about your factory.</p>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleSaveProfile} className="space-y-6 max-w-2xl">
            {profileMessage && (
              <div className={`p-3 rounded-lg border text-sm font-medium ${
                profileMessage.type === "error" 
                  ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
                  : "bg-green-500/10 border-green-500/20 text-green-400"
              }`}>
                {profileMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#d5c0d6]">Organization Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-[#0A1330] border border-white/5 rounded-xl text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] disabled:opacity-50"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#d5c0d6]">Location</label>
                <input 
                  type="text" 
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-[#0A1330] border border-white/5 rounded-xl text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] disabled:opacity-50"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-[#d5c0d6]">Primary Product Type</label>
                <input 
                  type="text" 
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                  disabled={!isOwner}
                  className="w-full px-4 py-2.5 bg-[#0A1330] border border-white/5 rounded-xl text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] disabled:opacity-50"
                  required
                />
              </div>
            </div>

            {isOwner && (
              <div className="pt-2">
                <button 
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Changes
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Team Members - Only shown to Owners */}
      {isOwner && (
        <div className="bg-[#171f36] rounded-2xl border border-white/5 overflow-hidden shadow-lg">
          <div className="p-6 border-b border-white/5 bg-[#222941]/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#20C3FC]/10 text-[#20C3FC]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#dbe1ff] text-lg">Team Members</h3>
                <p className="text-xs text-[#d5c0d6]">Manage who has access to your workspace.</p>
              </div>
            </div>
            <button 
              onClick={() => setShowInviteModal(true)}
              className="px-4 py-2 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Invite Member
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#131b32] border-b border-white/5">
                <tr>
                  <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">User</th>
                  <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Status</th>
                  <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Role</th>
                  <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {/* Active Members */}
                {memberships.map((m) => {
                  const isMe = m.clerkUserId === currentUserId;
                  return (
                    <tr key={m.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-[#2c344c] flex items-center justify-center text-[#dbe1ff]">
                            <User className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-bold text-[#dbe1ff] flex items-center gap-2">
                              {m.name}
                              {isMe && <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full font-normal">You</span>}
                            </p>
                            <p className="text-xs text-[#7F89AC] flex items-center gap-1 mt-0.5">
                              <Mail className="h-3 w-3" />
                              {m.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-green-500/10 text-green-400">
                          {m.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {m.role === "OWNER" ? (
                            <>
                              <Shield className="h-4 w-4 text-[#CC3CFE]" />
                              <span className="font-semibold text-[#CC3CFE]">Owner</span>
                            </>
                          ) : (
                            <>
                              <User className="h-4 w-4 text-[#20C3FC]" />
                              <span className="text-[#20C3FC]">Production Manager</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {!isMe && (
                          <button
                            onClick={() => handleRemoveMember(m.id)}
                            disabled={removingId === m.id}
                            className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors disabled:opacity-50"
                            title="Remove Member"
                          >
                            {removingId === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                
                {/* Pending Invitations */}
                {(pendingInvitations || []).map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-white/[0.02] transition-colors opacity-70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full border border-dashed border-[#3d4a6b] flex items-center justify-center text-[#7F89AC]">
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-bold text-[#7F89AC] italic">Awaiting Acceptance</p>
                          <p className="text-xs text-[#7F89AC] flex items-center gap-1 mt-0.5">
                            <Mail className="h-3 w-3" />
                            {inv.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {inv.role === "OWNER" ? (
                          <>
                            <Shield className="h-4 w-4 text-[#CC3CFE]" />
                            <span className="font-semibold text-[#CC3CFE]">Owner</span>
                          </>
                        ) : (
                          <>
                            <User className="h-4 w-4 text-[#20C3FC]" />
                            <span className="text-[#20C3FC]">Production Manager</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleRevokeInvitation(inv.id)}
                        disabled={revokingId === inv.id}
                        className="px-3 py-1.5 text-xs border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {revokingId === inv.id ? "Revoking..." : "Cancel Invite"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#171f36] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <h3 className="font-bold text-[#dbe1ff] text-xl">Invite Team Member</h3>
              <button 
                onClick={() => setShowInviteModal(false)}
                className="text-[#7F89AC] hover:text-white"
              >
                &times;
              </button>
            </div>
            
            <form onSubmit={handleInvite} className="p-6 space-y-5">
              {inviteMessage && (
                <div className={`p-3 rounded-lg border text-sm font-medium flex items-center gap-2 ${
                  inviteMessage.type === "error" 
                    ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
                    : "bg-green-500/10 border-green-500/20 text-green-400"
                }`}>
                  {inviteMessage.type === "error" ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {inviteMessage.text}
                </div>
              )}
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#d5c0d6]">Email Address</label>
                <input 
                  type="email" 
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@example.com"
                  className="w-full px-4 py-2.5 bg-[#0A1330] border border-white/5 rounded-xl text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#d5c0d6]">Role</label>
                <select 
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "OWNER" | "PRODUCTION_MANAGER")}
                  className="w-full px-4 py-2.5 bg-[#0A1330] border border-white/5 rounded-xl text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
                >
                  <option value="PRODUCTION_MANAGER">Production Manager</option>
                  <option value="OWNER">Owner</option>
                </select>
                <p className="text-xs text-[#7F89AC] mt-1">
                  {inviteRole === "OWNER" ? "Owners have full access, including billing and team management." : "Production Managers can log progress but cannot manage settings or billing."}
                </p>
              </div>
              
              <div className="pt-4 flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl text-[#dbe1ff] hover:bg-white/5 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={inviting}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 pointer-events-auto"
                >
                  {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {inviting ? "Sending invitation..." : "Send Invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
