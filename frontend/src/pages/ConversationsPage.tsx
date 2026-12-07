import { Lock, Search } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

export const ConversationsPage: React.FC = () => {
  const [conversations, setConversations] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<any>(null);

  const load = async (q = query) => {
    const res = await api.getConversations(q);
    setConversations(res.conversations);
  };

  useEffect(() => {
    load();
  }, []);

  const inspectConversation = async (id: string) => {
    const detail = await api.getConversationDetail(id);
    setSelected(detail);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(query);
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search problem summary or category..."
            className="w-full rounded-xl bg-charcoal border border-borderSubtle pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </form>

        <div className="rounded-2xl bg-charcoal border border-borderSubtle divide-y divide-borderSubtle max-h-[680px] overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 text-center">No conversations found.</div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => inspectConversation(c.id)}
                className={`w-full text-left p-4 transition-colors hover:bg-elevated ${
                  selected?.id === c.id ? "bg-elevated" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-blue-400">{c.userMasked}</span>
                  <StatusBadge value={c.currentState} />
                </div>
                <div className="text-sm text-slate-200 font-medium line-clamp-2">
                  {c.problemSummary || "Awaiting problem description"}
                </div>
                <div className="text-xs text-slate-400 mt-1.5 flex items-center justify-between">
                  <span>{c.category.replace(/_/g, " ")}</span>
                  <span>{c.messageCount} messages</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="lg:col-span-7">
        {!selected ? (
          <div className="rounded-2xl bg-charcoal border border-borderSubtle p-12 text-center text-sm text-slate-500">
            Select a conversation on the left to inspect its state, questions asked, and solution.
          </div>
        ) : (
          <div className="rounded-2xl bg-charcoal border border-borderSubtle p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-borderSubtle">
              <div>
                <div className="text-sm font-semibold text-white">
                  User {selected.userMasked}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Category: {selected.category} · Consent: {selected.consentStatus}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={selected.currentState} />
                <StatusBadge value={selected.status} />
              </div>
            </div>

            {selected.transcriptProtected && (
              <div className="flex items-center gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-2.5 text-xs text-amber-300">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Privacy protection active: raw user messages are masked unless the user grants
                  consent or transcript viewing is enabled.
                </span>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Questions Asked ({selected.questionsAsked?.length || 0})
              </h3>
              <div className="flex flex-wrap gap-2">
                {(selected.questionsAsked || []).map((q: string) => (
                  <span
                    key={q}
                    className="px-2.5 py-1 rounded-lg bg-elevated border border-borderSubtle text-xs text-slate-300"
                  >
                    {q}
                  </span>
                ))}
              </div>
            </div>

            {selected.solutions?.length > 0 && (
              <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-emerald-400">
                    Solution Provided
                  </span>
                  <StatusBadge value={selected.solutions[0].outcome} />
                </div>
                <p className="text-sm text-slate-200">{selected.solutions[0].solution}</p>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Message Timeline
              </h3>
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {selected.messages.map((m: any) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs whitespace-pre-wrap ${
                      m.sender === "USER"
                        ? "bg-elevated border border-borderSubtle text-slate-200"
                        : "bg-blue-500/10 border border-blue-500/20 text-slate-100"
                    }`}
                  >
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>{m.sender}</span>
                      <span>{m.deliveryStatus}</span>
                    </div>
                    {m.content}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
