import { Save } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api/client";

export const ConfigurationPage: React.FC = () => {
  const [config, setConfig] = useState<any>(null);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    api.getConfig().then(setConfig);
  }, []);

  if (!config) {
    return <div className="text-sm text-slate-400">Loading configuration...</div>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg("");
    await api.saveConfig({
      aiProvider: config.aiProvider,
      aiModel: config.aiModel,
      systemPrompt: config.systemPrompt,
      categories: config.categories,
    });
    setSavedMsg("Configuration saved.");
  };

  const toggleCategory = (key: string) => {
    setConfig({
      ...config,
      categories: config.categories.map((c: any) =>
        c.key === key ? { ...c, enabled: !c.enabled } : c
      ),
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white">AI Provider & Model</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Provider</label>
            <select
              value={config.aiProvider}
              onChange={(e) => setConfig({ ...config, aiProvider: e.target.value })}
              className="w-full rounded-xl bg-elevated border border-borderSubtle px-3.5 py-2.5 text-sm text-white"
            >
              <option value="mock">Mock Local Engine (No API key needed)</option>
              <option value="openai">OpenAI</option>
              <option value="openrouter">OpenRouter</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Model Name</label>
            <input
              type="text"
              value={config.aiModel}
              onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
              className="w-full rounded-xl bg-elevated border border-borderSubtle px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-6 space-y-3">
        <h2 className="text-sm font-semibold text-white">Orchestrator System Prompt</h2>
        <textarea
          rows={10}
          value={config.systemPrompt}
          onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
          className="w-full rounded-xl bg-elevated border border-borderSubtle p-3.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white">Supported Problem Categories</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {config.categories.map((cat: any) => (
            <label
              key={cat.key}
              className="flex items-center justify-between p-3 rounded-xl bg-elevated border border-borderSubtle cursor-pointer"
            >
              <span className="text-xs text-slate-200">{cat.label}</span>
              <input
                type="checkbox"
                checked={cat.enabled}
                onChange={() => toggleCategory(cat.key)}
                className="rounded accent-blue-500"
              />
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-emerald-400">{savedMsg}</span>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>Save Configuration</span>
        </button>
      </div>
    </form>
  );
};
