"use client";

import React, { useState } from "react";
import { Trash, Loader2 } from "lucide-react";
import { deleteCostingSheet } from "@/app/actions/costing";
import { toast } from "react-hot-toast";

interface DeleteCostingButtonProps {
  id: string;
}

export default function DeleteCostingButton({ id }: DeleteCostingButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this costing sheet?")) return;
    setLoading(true);
    try {
      await deleteCostingSheet(id);
    } catch (e: any) {
      toast.error("Error deleting costing sheet: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all disabled:opacity-50"
      title="Delete Sheet"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Trash className="h-4 w-4" />
      )}
    </button>
  );
}
