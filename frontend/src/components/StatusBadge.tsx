import React from "react";

const STYLES: Record<string, string> = {
  ACTIVE: "bg-blue-500/10 text-blue-400 border-blue-500/25",
  RESOLVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  COMPLETED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  PAUSED: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  STOPPED: "bg-slate-700/40 text-slate-300 border-slate-600/40",
  GRANTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  PENDING: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  REVOKED: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  FAILED: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  PROCESSED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls =
    STYLES[value] || "bg-slate-800 text-slate-300 border-slate-700";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
};
