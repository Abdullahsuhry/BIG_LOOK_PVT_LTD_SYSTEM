"use client";

import { useState } from "react";
import { 
  Bot, 
  Sparkles, 
  X, 
  Send, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  Package, 
  Factory,
  ChevronRight
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface ToolCall {
  tool_name: string;
  arguments: any;
  result: any;
  execution_time_ms: number;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  tool_calls?: ToolCall[];
}

export default function AIAssistantDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! I am the **SKY FASHION AI Business Assistant**. I can query real-time sales metrics, verify low stock raw materials and finished goods, audit unpaid dealer invoices, and suggest next week's factory manufacturing schedule. How can I assist you today?"
    }
  ]);

  const quickPrompts = [
    "What are today's sales and revenue?",
    "Which products or raw materials are running low?",
    "Which dealers have unpaid invoices?",
    "What should we manufacture next week?",
    "Show island-wide district sales distribution"
  ];

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await apiRequest("/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: text })
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.response,
          tool_calls: res.tool_calls
        }
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `⚠️ Error consulting AI Assistant: ${err.message}. Please verify you are logged in with admin privileges.`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center space-x-2.5 px-4 py-3 rounded-full bg-navy-900 text-gold-400 border border-gold-400 shadow-2xl hover:scale-105 transition-transform"
      >
        <Sparkles className="w-5 h-5 text-gold-400 animate-pulse" />
        <span className="font-bold text-xs uppercase tracking-wider text-white">SKY FASHION AI</span>
      </button>

      {/* Slide-out Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
            
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-navy-900 text-white border-b border-navy-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-lg bg-navy-800 border border-gold-400/40 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-gold-400" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">SKY FASHION AI Business Assistant</h3>
                  <p className="text-[10px] text-gold-400 flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Live Enterprise BI &bull; Read-Only Safe Tools</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Prompts Bar */}
            <div className="p-3 bg-slate-50 border-b border-slate-200 overflow-x-auto flex space-x-2 scrollbar-none">
              {quickPrompts.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  className="whitespace-nowrap px-3 py-1 text-xs font-medium bg-white text-slate-700 border border-slate-200 rounded-full hover:border-gold-400 hover:text-navy-900 transition-colors shadow-sm"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Messages Body */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] p-4 rounded-xl text-sm leading-relaxed ${
                      m.role === "user"
                        ? "bg-navy-900 text-white rounded-br-none"
                        : "bg-slate-100 text-slate-800 border border-slate-200 rounded-bl-none shadow-sm"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {/* Tool Execution Badges */}
                    {m.tool_calls && m.tool_calls.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-wrap gap-1.5">
                        {m.tool_calls.map((tc, t_idx) => (
                          <span
                            key={t_idx}
                            className="inline-flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded bg-navy-900/10 text-navy-900 font-mono font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{tc.tool_name} ({tc.execution_time_ms}ms)</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-center space-x-2 text-slate-500 text-xs py-2">
                  <div className="w-4 h-4 border-2 border-gold-400 border-t-transparent rounded-full animate-spin"></div>
                  <span>Executing structured business query tools...</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <div className="p-4 border-t border-slate-200 bg-white">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center space-x-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask sales, inventory, factory or logistics questions..."
                  className="flex-1 text-sm px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
