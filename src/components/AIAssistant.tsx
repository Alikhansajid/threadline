"use client";

import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, AlertTriangle } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
  warnings?: string[];
}

const SUGGESTED_QUESTIONS = [
  "Which orders are at risk of missing their deadline?",
  "What is my on-time delivery rate this month?",
  "Which stage is the biggest bottleneck right now?",
  "Which buyer has the most active orders?",
];

export default function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  async function sendMessage(text?: string) {
    const userMessage = (text ?? input).trim();
    if (!userMessage || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          conversationHistory: messages.slice(-10),
        }),
      });
      const data = await res.json();

      if (data.error) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              data.error === "AI service unavailable"
                ? "The AI service is currently unavailable. Please try again in a moment."
                : data.error,
            warnings: [],
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: data.response,
            warnings: data.warnings || [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Sorry, I'm unable to connect right now. Please try again.",
          warnings: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const charCount = input.length;
  const isOverLimit = charCount > 500;

  return (
    <>
      {/* ── Floating trigger button ── */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group"
          aria-label="Open AI Assistant"
        >
          <Sparkles className="h-5 w-5 group-hover:rotate-12 transition-transform" />
          <span className="text-sm font-semibold">Ask AI</span>
        </button>
      )}

      {/* ── Chat panel ── */}
      {isOpen && (
        <>
          {/* Backdrop (mobile) */}
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm z-40 md:hidden"
            onClick={() => setIsOpen(false)}
          />

          {/* Panel */}
          <div className="fixed bottom-0 right-0 md:bottom-6 md:right-6 z-50 w-full md:w-[420px] h-[100dvh] md:h-[600px] flex flex-col">
            {/* Floating close button — always visible outside the panel */}
            <button
              onClick={() => setIsOpen(false)}
              className="absolute -top-3 -right-3 z-[60] w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 hover:bg-red-600 text-white shadow-lg transition-all duration-200 hover:scale-110 hidden md:flex"
              aria-label="Minimize AI Assistant"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex-1 md:rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 md:slide-in-from-right-4 duration-300">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-blue-600 to-blue-700 text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">
                    Threadline AI
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    Production analytics assistant
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/30 transition-colors"
                aria-label="Minimize AI Assistant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/50">
              {/* Empty state — suggested questions */}
              {messages.length === 0 && !loading && (
                <div className="space-y-3 pt-4">
                  <div className="text-center mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-3">
                      <Sparkles className="h-7 w-7 text-blue-500" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700">
                      Ask about your production data
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      All answers are grounded in your real factory data
                    </p>
                  </div>
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      className="w-full text-left px-4 py-3 text-sm text-slate-600 bg-white border border-slate-200 rounded-xl hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-all duration-200"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Message bubbles */}
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-emerald-600 text-white rounded-br-md font-medium"
                        : "bg-white border border-slate-200 text-slate-700 rounded-bl-md shadow-sm"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>

                    {/* Warnings */}
                    {msg.warnings && msg.warnings.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {msg.warnings.map((w, j) => (
                          <div
                            key={j}
                            className="flex items-start gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 text-xs"
                          >
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]" />
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input area */}
            <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3">
              <div className="flex items-end gap-2">
                <div className="flex-1 relative">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about your production data..."
                    rows={1}
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    style={{
                      minHeight: "40px",
                      maxHeight: "100px",
                    }}
                    disabled={loading}
                  />
                  {/* Character counter */}
                  <span
                    className={`absolute bottom-1.5 right-3 text-[10px] ${
                      isOverLimit ? "text-red-500 font-semibold" : "text-slate-300"
                    }`}
                  >
                    {charCount}/500
                  </span>
                </div>
                <button
                  onClick={() => sendMessage()}
                  disabled={loading || !input.trim() || isOverLimit}
                  className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:cursor-not-allowed text-white disabled:text-slate-400 transition-colors"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 text-center">
                AI responses are based on your real data. Always verify critical decisions.
              </p>
            </div>
          </div>
          </div>
        </>
      )}
    </>
  );
}
