import { Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);

  const load = async () => {
    const res = await api.getUsers();
    setUsers(res.users);
  };

  useEffect(() => {
    load();
  }, []);

  const handleDeleteData = async (id: string) => {
    if (!confirm("Delete all conversation history and saved memory for this user?")) return;
    await api.deleteUserData(id);
    await load();
  };

  return (
    <div className="rounded-2xl bg-charcoal border border-borderSubtle overflow-hidden">
      <div className="p-5 border-b border-borderSubtle">
        <h2 className="text-sm font-semibold text-white">Users & Consent Management</h2>
        <p className="text-xs text-slate-400 mt-1">
          WhatsApp phone numbers are masked for privacy. Users can also manage memory via /memory
          and /forget.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-elevated text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Consent</th>
              <th className="px-5 py-3">Conversations</th>
              <th className="px-5 py-3">Memories</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderSubtle">
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                  No users yet.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-elevated/50">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-200">{u.whatsappMasked}</div>
                    {u.displayName && (
                      <div className="text-xs text-slate-400">{u.displayName}</div>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge value={u.consentStatus} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-300">{u.conversationCount}</td>
                  <td className="px-5 py-3.5 text-slate-300">{u.memoryCount}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => handleDeleteData(u.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 border border-rose-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Erase Data</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
