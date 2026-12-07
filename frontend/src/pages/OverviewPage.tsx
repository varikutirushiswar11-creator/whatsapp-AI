import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  MessageCircle,
  MessagesSquare,
  Users,
  Wifi,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { MetricCard } from "../components/MetricCard";
import { StatusBadge } from "../components/StatusBadge";
import { CategoryBreakdownChart } from "../components/UsageChart";

export const OverviewPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getOverview()
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return <div className="text-rose-400 text-sm">{error}</div>;
  }

  if (!data) {
    return <div className="text-slate-400 text-sm">Loading dashboard metrics...</div>;
  }

  const { metrics, whatsappStatus, aiConfig, categoryBreakdown, recentActivity } = data;

  return (
    <div className="space-y-6">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          label="Total Users"
          value={metrics.totalUsers}
          sublabel="Unique WhatsApp IDs"
          accent="blue"
          icon={<Users className="w-4 h-4" />}
        />
        <MetricCard
          label="Active Conversations"
          value={metrics.activeConversations}
          sublabel={`${metrics.unresolvedConversations} unresolved`}
          accent="blue"
          icon={<MessageCircle className="w-4 h-4" />}
        />
        <MetricCard
          label="Problems Solved"
          value={metrics.problemsSolved}
          sublabel={`${metrics.totalMessages} total messages`}
          accent="green"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <MetricCard
          label="AI Usage & Cost"
          value={`$${metrics.totalEstimatedCostUsd}`}
          sublabel={`${metrics.totalTokens.toLocaleString()} tokens (${metrics.totalAiCalls} calls)`}
          accent="neutral"
          icon={<Cpu className="w-4 h-4" />}
        />
      </div>

      {/* Integration Status Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-charcoal border border-borderSubtle p-5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-medium text-white">WhatsApp Cloud API</div>
              <div className="text-xs text-slate-400">
                Mode: <span className="text-slate-200 uppercase">{whatsappStatus.mode}</span> ·
                API {whatsappStatus.apiVersion}
              </div>
            </div>
          </div>
          <StatusBadge value={whatsappStatus.mode === "live" ? "ACTIVE" : "PAUSED"} />
        </div>

        <div className="rounded-2xl bg-charcoal border border-borderSubtle p-5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <MessagesSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-medium text-white">AI Orchestration Engine</div>
              <div className="text-xs text-slate-400">
                Provider: <span className="text-slate-200">{aiConfig.provider}</span> · Model:{" "}
                <span className="text-slate-200">{aiConfig.model}</span>
              </div>
            </div>
          </div>
          <StatusBadge value="ACTIVE" />
        </div>
      </div>

      {/* Charts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-charcoal border border-borderSubtle p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Problem Categories</h2>
          <CategoryBreakdownChart data={categoryBreakdown} />
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-charcoal border border-borderSubtle p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Recent Activity</h2>
          {recentActivity.length === 0 ? (
            <div className="text-sm text-slate-500 py-8 flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>No conversations recorded yet.</span>
            </div>
          ) : (
            <div className="divide-y divide-borderSubtle">
              {recentActivity.map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-200 truncate">
                      {item.problemSummary || "New conversation"}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {item.userLabel} · {item.category.replace(/_/g, " ")} · {item.messageCount} msgs
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge value={item.state} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
