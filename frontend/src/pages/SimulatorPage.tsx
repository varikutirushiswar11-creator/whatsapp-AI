import { Send } from "lucide-react";
import React, { useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

interface ChatMsg {
  sender: "USER" | "AI";
  text: string;
  state?: string;
}

export const SimulatorPage: React.FC = () => {
  const [phone, setPhone] = useState("919876543210");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);

  const sendText = async (textToSend: string) => {
    if (!textToSend.trim()) return;
    setMessages((prev) => [...prev, { sender: "USER", text: textToSend }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api.sendSimulatorMessage(phone, textToSend, "Demo User");
      setMessages((prev) => [
        ...prev,
        { sender: "AI", text: res.replyText, state: res.state },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-charcoal border border-borderSubtle p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Local WhatsApp Simulator</h2>
          <p className="text-xs text-slate-400">
            Test the full intelligent questioning flow, commands (/help, /summary, /reset), and
            memory without Meta credentials.
          </p>
        </div>
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="rounded-xl bg-elevated border border-borderSubtle px-3 py-1.5 text-xs text-slate-200 w-40"
          placeholder="WhatsApp ID"
        />
      </div>

      <div className="rounded-2xl bg-charcoal border border-borderSubtle h-[480px] flex flex-col">
        <div className="flex-1 p-5 overflow-y-auto space-y-3">
          {messages.length === 0 && (
            <div className="text-center text-xs text-slate-500 mt-20 space-y-3">
              <p>Try sending &quot;Hi&quot; or &quot;I am facing a problem with my career.&quot;</p>
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => sendText("Hi")}
                  className="px-3 py-1.5 rounded-lg bg-elevated border border-borderSubtle text-slate-300 hover:text-white"
                >
                  Send &quot;Hi&quot;
                </button>
                <button
                  onClick={() => sendText("I am facing a problem with my career.")}
                  className="px-3 py-1.5 rounded-lg bg-elevated border border-borderSubtle text-slate-300 hover:text-white"
                >
                  Career Problem
                </button>
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex flex-col ${m.sender === "USER" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                  m.sender === "USER"
                    ? "bg-blue-600 text-white"
                    : "bg-elevated border border-borderSubtle text-slate-100"
                }`}
              >
                {m.text}
              </div>
              {m.state && (
                <div className="mt-1">
                  <StatusBadge value={m.state} />
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendText(input);
          }}
          className="p-3 border-t border-borderSubtle flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a WhatsApp message or /command..."
            className="flex-1 rounded-xl bg-elevated border border-borderSubtle px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
