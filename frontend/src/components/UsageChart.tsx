import React from "react";

interface CategoryPoint {
  category: string;
  label: string;
  count: number;
}

export const CategoryBreakdownChart: React.FC<{ data: CategoryPoint[] }> = ({ data }) => {
  const max = Math.max(1, ...data.map((d) => d.count));

  if (data.length === 0) {
    return (
      <div className="text-sm text-slate-500 py-8 text-center">
        No conversation data yet. Try the WhatsApp Simulator to create your first session.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.round((item.count / max) * 100);
        return (
          <div key={item.category} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 truncate pr-2">{item.label}</span>
              <span className="text-slate-400 font-medium">{item.count}</span>
            </div>
            <div className="h-2 rounded-full bg-elevated overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
