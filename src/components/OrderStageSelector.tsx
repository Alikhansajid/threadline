"use client";

import { useState } from "react";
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
import { GripVertical, Plus, X, Check, AlertCircle } from "lucide-react";

export type StageSelectionItem = {
  id: string;
  name: string;
  color: string;
  description?: string;
  isCustom: boolean;
  stageTemplateId?: string;
};

type StageTemplateLibraryItem = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  defaultSequence: number;
};

interface OrderStageSelectorProps {
  libraryTemplates: StageTemplateLibraryItem[];
  selectedStages: StageSelectionItem[];
  onChange: (stages: StageSelectionItem[]) => void;
}

function SortableSelectedStageItem({
  item,
  index,
  totalCount,
  onRemove,
}: {
  item: StageSelectionItem;
  index: number;
  totalCount: number;
  onRemove: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isFinal = index === totalCount - 1;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-3 p-3 bg-white border rounded-xl shadow-sm transition-all ${
        isFinal ? "border-emerald-300 bg-emerald-50/30" : "border-slate-200"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600 rounded touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />

        <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
          {index + 1}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 truncate">
              {item.name}
            </span>
            {item.isCustom && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                Custom
              </span>
            )}
          </div>
          {item.description && (
            <p className="text-xs text-slate-500 truncate">{item.description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isFinal ? (
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1 shrink-0">
            <Check className="w-3 h-3" /> Final Stage
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function OrderStageSelector({
  libraryTemplates,
  selectedStages,
  onChange,
}: OrderStageSelectorProps) {
  const [customName, setCustomName] = useState("");
  const [customColor, setCustomColor] = useState("#2563EB");
  const [showAddCustom, setShowAddCustom] = useState(false);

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

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = selectedStages.findIndex((item) => item.id === active.id);
      const newIndex = selectedStages.findIndex((item) => item.id === over.id);
      const updated = arrayMove(selectedStages, oldIndex, newIndex);
      onChange(updated);
    }
  };

  const addFromLibrary = (template: StageTemplateLibraryItem) => {
    if (selectedStages.some((s) => s.stageTemplateId === template.id)) return;
    const newItem: StageSelectionItem = {
      id: `selected-${template.id}`,
      name: template.name,
      color: template.color,
      description: template.description || undefined,
      isCustom: false,
      stageTemplateId: template.id,
    };
    onChange([...selectedStages, newItem]);
  };

  const removeFromSelected = (id: string) => {
    if (selectedStages.length <= 2) return;
    onChange(selectedStages.filter((s) => s.id !== id));
  };

  const handleAddCustomStage = () => {
    if (!customName.trim()) return;

    const newItem: StageSelectionItem = {
      id: `custom-${crypto.randomUUID()}`,
      name: customName.trim(),
      color: customColor,
      isCustom: true,
    };

    onChange([...selectedStages, newItem]);
    setCustomName("");
    setShowAddCustom(false);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-50 text-blue-600 text-xs font-bold shrink-0">
          3
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wider">
            Production Pipeline for This Order
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select which stages apply to this order. You can add custom stages or reorder them.
          </p>
        </div>
      </div>

      {selectedStages.length < 2 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-center gap-2 text-amber-800 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
          Minimum 2 stages required (at least one production stage + one final stage).
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT PANEL — Available Stages */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Available Stages (Master Library)
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              {libraryTemplates.length} templates
            </span>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {libraryTemplates.map((template) => {
              const isAdded = selectedStages.some(
                (s) => s.stageTemplateId === template.id
              );

              return (
                <div
                  key={template.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                    isAdded
                      ? "border-slate-100 bg-slate-50 opacity-60"
                      : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: template.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {template.name}
                      </p>
                      {template.description && (
                        <p className="text-xs text-slate-500 truncate">
                          {template.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isAdded}
                    onClick={() => addFromLibrary(template)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                      isAdded
                        ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                        : "bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white font-bold"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isAdded ? "Added" : "Add"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL — This Order's Pipeline */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              This Order&apos;s Pipeline ({selectedStages.length} stages)
            </h3>
            <span className="text-xs text-slate-400">Drag to reorder</span>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={selectedStages.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {selectedStages.map((item, index) => (
                  <SortableSelectedStageItem
                    key={item.id}
                    item={item}
                    index={index}
                    totalCount={selectedStages.length}
                    onRemove={removeFromSelected}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Add Custom Stage Button & Inline Form */}
          {!showAddCustom ? (
            <button
              type="button"
              onClick={() => setShowAddCustom(true)}
              className="w-full py-2.5 border border-dashed border-slate-300 hover:border-emerald-400 text-slate-600 hover:text-emerald-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors bg-slate-50/50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Stage
            </button>
          ) : (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  placeholder="Stage name (e.g. Special Dyeing)"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomStage();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0 bg-white"
                  title="Choose Stage Color"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddCustomStage}
                  className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors"
                >
                  Add Custom Stage
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
