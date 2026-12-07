import React from "react";

interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: "blue" | "green" | "neutral";
  icon: React.ReactNode;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  sublabel,
  accent = "neutral",
  icon,
}) => {
  const accentRing =
    accent === "blue"
      ? "text-blue-400 bg-blue-500/10 border-blue-500/20"
      : accent === "green"
      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
      : "text-slate-300 bg-slate-800/60 border-slate-700/50";

  return (
    <div className="rounded-2xl bg-charcoal border border-borderSubtle p-5 transition-all duration-200 hover:border-slate-700">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <div className={`p-2 rounded-xl border ${accentRing}`}>{icon}</div>
      </div>
      <div className="text-2xl font-semibold tracking-tight text-slate-50">{value}</div>
      {sublabel && <p className="text-xs text-slate-400 mt-1.5">{sublabel}</p>}
    </div>
  );
};
