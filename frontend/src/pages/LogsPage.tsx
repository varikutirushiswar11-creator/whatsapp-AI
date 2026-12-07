import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

export const LogsPage: React.FC = () => {
  const [logs, setLogs] = useState<{ errors: any[]; webhooks: any[] }>({
    errors: [],
    webhooks: [],
  });

  useEffect(() => {
    api.getLogs().then(setLogs);
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-5">
        <h2 className="text-sm font-semibold text-white mb-4">Webhook Events</h2>
        {logs.webhooks.length === 0 ? (
          <div className="text-xs text-slate-500 py-6 text-center">No webhook events yet.</div>
        ) : (
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
            {logs.webhooks.map((w) => (
              <div
                key={w.id}
                className="p-3 rounded-xl bg-elevated border border-borderSubtle flex items-center justify-between"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono text-slate-200 truncate">{w.eventId}</div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(w.receivedAt).toLocaleString()}
                  </div>
                </div>
                <StatusBadge value={w.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-5">
        <h2 className="text-sm font-semibold text-white mb-4">System Error Logs</h2>
        {logs.errors.length === 0 ? (
          <div className="text-xs text-emerald-400 py-6 text-center">
            No errors logged. System healthy.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
            {logs.errors.map((err) => (
              <div
                key={err.id}
                className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-1"
              >
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-rose-400">{err.source}</span>
                  <span className="text-slate-400">
                    {new Date(err.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-slate-200">{err.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
