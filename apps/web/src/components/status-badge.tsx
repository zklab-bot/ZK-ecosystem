"use client";

import React from "react";
import { cn } from "@/lib/utils";

type ExecutionStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
type LeadStatus =
  | "NEW"
  | "DISCOVERED"
  | "DOSSIER_GENERATED"
  | "MATERIALS_READY"
  | "EMAIL_SENT"
  | "CONVERTED"
  | "FAILED";

const executionStatusConfig: Record<ExecutionStatus, { label: string; classes: string }> = {
  QUEUED: {
    label: "Queued",
    classes: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  },
  RUNNING: {
    label: "Running",
    classes: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20 animate-pulse",
  },
  COMPLETED: {
    label: "Completed",
    classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  FAILED: {
    label: "Failed",
    classes: "bg-red-500/10 text-red-400 border-red-500/20",
  },
  CANCELLED: {
    label: "Cancelled",
    classes: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
};

const leadStatusConfig: Record<LeadStatus, { label: string; classes: string }> = {
  NEW: {
    label: "New",
    classes: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  },
  DISCOVERED: {
    label: "Discovered",
    classes: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  DOSSIER_GENERATED: {
    label: "Dossier Generated",
    classes: "bg-violet-500/10 text-violet-400 border-violet-500/20",
  },
  MATERIALS_READY: {
    label: "Materials Ready",
    classes: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  },
  EMAIL_SENT: {
    label: "Email Sent",
    classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  CONVERTED: {
    label: "Converted",
    classes: "bg-green-500/10 text-green-400 border-green-500/20",
  },
  FAILED: {
    label: "Failed",
    classes: "bg-red-500/10 text-red-400 border-red-500/20",
  },
};

interface StatusBadgeProps {
  status: string;
  type: "execution" | "lead";
  className?: string;
}

export function StatusBadge({ status, type, className }: StatusBadgeProps) {
  const config =
    type === "execution"
      ? executionStatusConfig[status as ExecutionStatus]
      : leadStatusConfig[status as LeadStatus];

  if (!config) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium bg-gray-500/10 text-gray-400 border-gray-500/20",
          className
        )}
      >
        {status}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        config.classes,
        className
      )}
    >
      {config.label}
    </span>
  );
}
