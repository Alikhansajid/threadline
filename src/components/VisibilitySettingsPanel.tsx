"use client";

import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  Shield,
  Check,
  Sparkles,
  Users,
  Briefcase,
  Layers,
  X,
  Lock,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  createOrUpdateVisibilityRule,
  previewOrderAsRole,
} from "@/app/actions/portal";

interface Stage {
  id: string;
  name: string;
  sequence: number;
}

interface ExistingRule {
  id: string;
  orderId: string;
  role: string;
  showBuyerName: boolean;
  showUnitPrice: boolean;
  showTotalValue: boolean;
  showDeadline: boolean;
  showCosting: boolean;
  visibleStageIds: any;
}

interface VisibilitySettingsPanelProps {
  orderId: string;
  stages: Stage[];
  initialRules: ExistingRule[];
}

export function VisibilitySettingsPanel({
  orderId,
  stages,
  initialRules,
}: VisibilitySettingsPanelProps) {
  // Find initial rule for each role
  const pmRule = initialRules.find(
    (r) => r.role === "PRODUCTION_DEPARTMENT" || (r.role as string) === "PRODUCTION_MANAGER"
  );
  const mktRule = initialRules.find(
    (r) => r.role === "MARKETING_DEPARTMENT" || (r.role as string) === "MARKETING"
  );

  // Production Manager settings
  const [pmSettings, setPmSettings] = useState({
    showBuyerName: pmRule ? pmRule.showBuyerName : true,
    showUnitPrice: pmRule ? pmRule.showUnitPrice : false,
    showTotalValue: pmRule ? pmRule.showTotalValue : false,
    showDeadline: pmRule ? pmRule.showDeadline : true,
    showCosting: pmRule ? pmRule.showCosting : false,
    stageMode: pmRule && Array.isArray(pmRule.visibleStageIds) ? "custom" : "all",
    visibleStageIds:
      pmRule && Array.isArray(pmRule.visibleStageIds)
        ? (pmRule.visibleStageIds as string[])
        : stages.map((s) => s.id),
  });

  // Marketing settings
  const [mktSettings, setMktSettings] = useState({
    showBuyerName: mktRule ? mktRule.showBuyerName : true,
    showUnitPrice: mktRule ? mktRule.showUnitPrice : false,
    showTotalValue: mktRule ? mktRule.showTotalValue : false,
    showDeadline: mktRule ? mktRule.showDeadline : true,
    showCosting: mktRule ? mktRule.showCosting : false,
    stageMode: mktRule && Array.isArray(mktRule.visibleStageIds) ? "custom" : "all",
    visibleStageIds:
      mktRule && Array.isArray(mktRule.visibleStageIds)
        ? (mktRule.visibleStageIds as string[])
        : stages.map((s) => s.id),
  });

  const [savingPm, setSavingPm] = useState(false);
  const [savingMkt, setSavingMkt] = useState(false);

  // Preview state
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const handleSaveRole = async (roleType: "PM" | "MKT") => {
    const isPm = roleType === "PM";
    const settings = isPm ? pmSettings : mktSettings;
    const roleString = isPm ? "PRODUCTION_DEPARTMENT" : "MARKETING_DEPARTMENT";

    if (isPm) setSavingPm(true);
    else setSavingMkt(true);

    try {
      const res = await createOrUpdateVisibilityRule({
        orderId,
        role: roleString,
        showBuyerName: settings.showBuyerName,
        showUnitPrice: settings.showUnitPrice,
        showTotalValue: settings.showTotalValue,
        showDeadline: settings.showDeadline,
        showCosting: settings.showCosting,
        visibleStageIds: settings.stageMode === "custom" ? settings.visibleStageIds : null,
      });

      if (res.error) throw new Error(res.error);
      toast.success(
        `Visibility rules for ${isPm ? "Production Manager" : "Marketing"} saved!`
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to save visibility rules");
    } finally {
      if (isPm) setSavingPm(false);
      else setSavingMkt(false);
    }
  };

  const handleOpenPreview = async (roleType: "PM" | "MKT") => {
    const roleString = roleType === "PM" ? "PRODUCTION_DEPARTMENT" : "MARKETING_DEPARTMENT";
    setPreviewRole(roleType === "PM" ? "Production Manager" : "Marketing");
    setLoadingPreview(true);
    try {
      const res = await previewOrderAsRole({ orderId, role: roleString });
      if (res.error) throw new Error(res.error);
      setPreviewData(res.data);
    } catch (err: any) {
      toast.error(err.message || "Failed to load preview");
      setPreviewRole(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const toggleStageCheckbox = (
    roleType: "PM" | "MKT",
    stageId: string
  ) => {
    if (roleType === "PM") {
      setPmSettings((prev) => {
        const exists = prev.visibleStageIds.includes(stageId);
        const updated = exists
          ? prev.visibleStageIds.filter((id) => id !== stageId)
          : [...prev.visibleStageIds, stageId];
        return { ...prev, visibleStageIds: updated };
      });
    } else {
      setMktSettings((prev) => {
        const exists = prev.visibleStageIds.includes(stageId);
        const updated = exists
          ? prev.visibleStageIds.filter((id) => id !== stageId)
          : [...prev.visibleStageIds, stageId];
        return { ...prev, visibleStageIds: updated };
      });
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
      {/* ─── SECTION HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#8BC53D]" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Team Visibility Control
            </h2>
            <span className="text-[10px] font-bold uppercase bg-[#E2F0CC] text-[#547F24] px-2 py-0.5 rounded-full border border-[#D4E4C1]">
              Owner Only
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Control what your team members see on this order. Hide pricing from the production floor, restrict buyer info, or limit visible stages.
          </p>
        </div>
      </div>

      {/* ─── TWO COLUMN SETTINGS GRID ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ─── COLUMN 1: PRODUCTION MANAGER ─── */}
        <div className="bg-slate-50/60 border border-slate-200 rounded-xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Production Manager
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">
                    PRODUCTION_DEPARTMENT
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenPreview("PM")}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            {/* Field Toggles */}
            <div className="space-y-2.5 text-xs">
              <ToggleRow
                label="Show Buyer Company Name"
                description="Default: ON. If OFF, buyer name appears as 'Confidential'"
                checked={pmSettings.showBuyerName}
                onChange={(val) => setPmSettings({ ...pmSettings, showBuyerName: val })}
              />

              <ToggleRow
                label="Show Unit Price"
                description="Default: OFF. Hide per-piece pricing from the shop floor"
                checked={pmSettings.showUnitPrice}
                onChange={(val) => setPmSettings({ ...pmSettings, showUnitPrice: val })}
              />

              <ToggleRow
                label="Show Total Order Value"
                description="Default: OFF. Hide computed total order revenue"
                checked={pmSettings.showTotalValue}
                onChange={(val) => setPmSettings({ ...pmSettings, showTotalValue: val })}
              />

              <ToggleRow
                label="Show Delivery Deadline"
                description="Default: ON. If OFF, deadline shows as '—'"
                checked={pmSettings.showDeadline}
                onChange={(val) => setPmSettings({ ...pmSettings, showDeadline: val })}
              />

              <ToggleRow
                label="Show Costing Sheet Link"
                description="Default: OFF. Hide bill-of-materials and margin data"
                checked={pmSettings.showCosting}
                onChange={(val) => setPmSettings({ ...pmSettings, showCosting: val })}
              />
            </div>

            {/* Stage Visibility Subsection */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>Stage Visibility</span>
                </span>
                <div className="inline-flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setPmSettings({ ...pmSettings, stageMode: "all" })}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      pmSettings.stageMode === "all"
                        ? "bg-[#8BC53D] text-white font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    All Stages
                  </button>
                  <button
                    type="button"
                    onClick={() => setPmSettings({ ...pmSettings, stageMode: "custom" })}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      pmSettings.stageMode === "custom"
                        ? "bg-[#8BC53D] text-white font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Custom
                  </button>
                </div>
              </div>

              {pmSettings.stageMode === "custom" && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 max-h-44 overflow-y-auto">
                  <p className="text-[11px] text-slate-500 font-medium">
                    Uncheck stages you want hidden from this role:
                  </p>
                  <div className="space-y-1.5">
                    {stages.map((stg) => {
                      const isChecked = pmSettings.visibleStageIds.includes(stg.id);
                      return (
                        <label
                          key={stg.id}
                          className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer hover:text-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleStageCheckbox("PM", stg.id)}
                            className="rounded text-[#8BC53D] focus:ring-[#8BC53D]"
                          />
                          <span>{stg.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="button"
              onClick={() => handleSaveRole("PM")}
              disabled={savingPm}
              className="px-4 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white font-bold text-xs transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {savingPm ? "Saving..." : "Save PM Rules"}
            </button>
          </div>
        </div>

        {/* ─── COLUMN 2: MARKETING DEPARTMENT ─── */}
        <div className="bg-slate-50/60 border border-slate-200 rounded-xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Marketing Team
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">
                    MARKETING_DEPARTMENT
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenPreview("MKT")}
                className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            {/* Field Toggles */}
            <div className="space-y-2.5 text-xs">
              <ToggleRow
                label="Show Buyer Company Name"
                description="Default: ON. If OFF, buyer name appears as 'Confidential'"
                checked={mktSettings.showBuyerName}
                onChange={(val) => setMktSettings({ ...mktSettings, showBuyerName: val })}
              />

              <ToggleRow
                label="Show Unit Price"
                description="Default: OFF. Control commercial price visibility"
                checked={mktSettings.showUnitPrice}
                onChange={(val) => setMktSettings({ ...mktSettings, showUnitPrice: val })}
              />

              <ToggleRow
                label="Show Total Order Value"
                description="Default: OFF. Control overall contract amount visibility"
                checked={mktSettings.showTotalValue}
                onChange={(val) => setMktSettings({ ...mktSettings, showTotalValue: val })}
              />

              <ToggleRow
                label="Show Delivery Deadline"
                description="Default: ON. Target completion date"
                checked={mktSettings.showDeadline}
                onChange={(val) => setMktSettings({ ...mktSettings, showDeadline: val })}
              />

              <ToggleRow
                label="Show Costing Sheet Link"
                description="Default: OFF. Direct costing sheet access"
                checked={mktSettings.showCosting}
                onChange={(val) => setMktSettings({ ...mktSettings, showCosting: val })}
              />
            </div>

            {/* Stage Visibility Subsection */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>Stage Visibility</span>
                </span>
                <div className="inline-flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setMktSettings({ ...mktSettings, stageMode: "all" })}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      mktSettings.stageMode === "all"
                        ? "bg-[#8BC53D] text-white font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    All Stages
                  </button>
                  <button
                    type="button"
                    onClick={() => setMktSettings({ ...mktSettings, stageMode: "custom" })}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      mktSettings.stageMode === "custom"
                        ? "bg-[#8BC53D] text-white font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Custom
                  </button>
                </div>
              </div>

              {mktSettings.stageMode === "custom" && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 max-h-44 overflow-y-auto">
                  <p className="text-[11px] text-slate-500 font-medium">
                    Uncheck stages you want hidden from marketing:
                  </p>
                  <div className="space-y-1.5">
                    {stages.map((stg) => {
                      const isChecked = mktSettings.visibleStageIds.includes(stg.id);
                      return (
                        <label
                          key={stg.id}
                          className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer hover:text-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleStageCheckbox("MKT", stg.id)}
                            className="rounded text-[#8BC53D] focus:ring-[#8BC53D]"
                          />
                          <span>{stg.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="button"
              onClick={() => handleSaveRole("MKT")}
              disabled={savingMkt}
              className="px-4 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white font-bold text-xs transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {savingMkt ? "Saving..." : "Save Marketing Rules"}
            </button>
          </div>
        </div>
      </div>

      {/* ─── PREVIEW MODAL ─── */}
      {previewRole && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#8BC53D]" />
                  <span>Preview as {previewRole}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Exact view team members with this role will see
                </p>
              </div>
              <button
                onClick={() => setPreviewRole(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingPreview ? (
              <div className="py-12 text-center text-xs text-slate-500 font-medium">
                Loading role preview...
              </div>
            ) : previewData?.order ? (
              <div className="space-y-4 text-xs">
                {/* Data preview cards */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Buyer Name:</span>
                    <span className="font-bold text-slate-900">
                      {previewData.order.buyerName === "Confidential" ? (
                        <span className="text-amber-700 font-mono bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Confidential
                        </span>
                      ) : (
                        previewData.order.buyerName
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Delivery Deadline:</span>
                    <span className="font-mono text-slate-800">
                      {previewData.order.deadline ? (
                        new Date(previewData.order.deadline).toLocaleDateString()
                      ) : (
                        <span className="text-slate-400 italic">— (Hidden)</span>
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Pricing / Unit Prices:</span>
                    <span className="font-mono text-slate-800">
                      {previewData.order.lineItems?.[0]?.unitPrice != null ? (
                        <span className="text-emerald-700 font-bold">Visible</span>
                      ) : (
                        <span className="text-slate-400 italic bg-slate-100 px-2 py-0.5 rounded">
                          Price Column Hidden
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Visible stages preview */}
                <div className="space-y-1.5">
                  <span className="font-bold text-slate-700 block">
                    Visible Stages ({previewData.order.stages?.length || 0}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {previewData.order.stages?.map((stg: any) => (
                      <span
                        key={stg.id}
                        className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                      >
                        {stg.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewRole(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white border border-slate-200/80">
      <div>
        <div className="font-bold text-slate-800 text-xs">{label}</div>
        <div className="text-[10px] text-slate-400 mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-10 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
          checked ? "bg-[#8BC53D]" : "bg-slate-200"
        }`}
      >
        <div
          className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
            checked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
