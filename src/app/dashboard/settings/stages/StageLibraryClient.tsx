"use client";

import { confirmAction } from "@/lib/confirm-action";
import React, { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Pencil, Trash2, Lock, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  createStageTemplate,
  updateStageTemplate,
  reorderStageTemplates,
  deleteStageTemplate,
} from "@/app/actions/stages";
import { useRouter } from "next/navigation";

type StageTemplateItem = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  defaultSequence: number;
  isSystemDefault: boolean;
};

function SortableStageTemplateCard({
  stage,
  isOwner,
  onEdit,
  onDelete,
}: {
  stage: StageTemplateItem;
  isOwner: boolean;
  onEdit: (stage: StageTemplateItem) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: stage.id, disabled: !isOwner });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-4 p-4 bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-all"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {isOwner && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600 rounded touch-none"
          >
            <GripVertical className="w-4 h-4" />
          </button>
        )}

        <span
          className="w-4 h-4 rounded-full shrink-0 border border-black/10"
          style={{ backgroundColor: stage.color }}
        />

        <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
          {stage.defaultSequence}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900 truncate">
              {stage.name}
            </span>
            {stage.isSystemDefault ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 uppercase flex items-center gap-1">
                <Lock className="w-3 h-3" /> System Default
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 uppercase">
                Custom Template
              </span>
            )}
          </div>
          {stage.description && (
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {stage.description}
            </p>
          )}
        </div>
      </div>

      {isOwner && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(stage)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Edit Stage"
          >
            <Pencil className="w-4 h-4" />
          </button>
          {!stage.isSystemDefault && (
            <button
              type="button"
              onClick={() => onDelete(stage.id)}
              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete Stage"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function StageLibraryClient({
  initialTemplates,
  isOwner,
}: {
  initialTemplates: StageTemplateItem[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const [stages, setStages] = useState<StageTemplateItem[]>(initialTemplates);
  const [editingStage, setEditingStage] = useState<StageTemplateItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#2563EB");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = stages.findIndex((item) => item.id === active.id);
      const newIndex = stages.findIndex((item) => item.id === over.id);
      const reordered = arrayMove(stages, oldIndex, newIndex).map((s, idx) => ({
        ...s,
        defaultSequence: idx + 1,
      }));

      setStages(reordered);
      await reorderStageTemplates(
        reordered.map((s) => ({ id: s.id, defaultSequence: s.defaultSequence }))
      );
      router.refresh();
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await createStageTemplate({ name, description, color });
    if (res?.error) {
      setError(res.error);
      setLoading(false);
    } else {
      setLoading(false);
      setShowAddModal(false);
      setName("");
      setDescription("");
      setColor("#2563EB");
      router.refresh();
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStage) return;
    setError(null);
    setLoading(true);

    const res = await updateStageTemplate(editingStage.id, { name, description, color });
    if (res?.error) {
      setError(res.error);
      setLoading(false);
    } else {
      setLoading(false);
      setEditingStage(null);
      setName("");
      setDescription("");
      setColor("#2563EB");
      router.refresh();
    }
  };

  const handleDelete = async (id: string) => {
    if (!await confirmAction("Are you sure you want to delete this stage template?", "Delete stage template", true)) return;
    const res = await deleteStageTemplate(id);
    if (res?.error) {
      toast.error(res.error);
    } else {
      router.refresh();
    }
  };

  const openEdit = (stage: StageTemplateItem) => {
    setEditingStage(stage);
    setName(stage.name);
    setDescription(stage.description || "");
    setColor(stage.color);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-800 space-y-1">
          <p className="font-bold">Master Stage Library</p>
          <p>
            Changes here update the stage picker for <strong>NEW orders only</strong>. Existing orders keep their original per-order stages.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900">Stage Templates</h3>
          <p className="text-xs text-slate-500">
            {stages.length} default stages available for new orders
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => {
              setShowAddModal(true);
              setName("");
              setDescription("");
              setColor("#2563EB");
              setError(null);
            }}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Stage to Library
          </button>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={stages.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {stages.map((stage) => (
              <SortableStageTemplateCard
                key={stage.id}
                stage={stage}
                isOwner={isOwner}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Add Stage to Master Library</h3>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Stage Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Garment Dyeing"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of this stage"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Color Tag
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-10 h-10 rounded border border-slate-300 cursor-pointer p-0 bg-white"
                  />
                  <span className="text-xs text-slate-500 uppercase">{color}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Stage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingStage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Edit Stage: {editingStage.name}
            </h3>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Stage Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Color Tag
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-10 h-10 rounded border border-slate-300 cursor-pointer p-0 bg-white"
                  />
                  <span className="text-xs text-slate-500 uppercase">{color}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStage(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Update Stage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
