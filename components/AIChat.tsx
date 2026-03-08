"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  MessageSquare, X, Send, Sparkles, Loader2,
  Bot, User, Minimize2, Maximize2, Trash2,
} from "lucide-react";
import { useEditorStore } from "@/hooks/useEditorStore";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "How can I improve the contrast of this element?",
  "Make this look more modern and premium",
  "Add a glassmorphism effect with Tailwind",
  "What's the best way to add micro-interactions?",
];

export default function AIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const selectedElement = useEditorStore((s) => s.selectedElement);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (isOpen && !isMinimized) scrollToBottom();
  }, [messages, isOpen, isMinimized, scrollToBottom]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized]);

  const sendMessage = useCallback(async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || isStreaming) return;

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content };
    const assistantId = crypto.randomUUID();
    const assistantMsg: Message = { id: assistantId, role: "assistant", content: "" };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput("");
    setIsStreaming(true);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortRef.current.signal,
        body: JSON.stringify({
          messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
          selectedElement: selectedElement ? { tagName: selectedElement.tagName } : null,
          currentClasses: selectedElement?.currentClasses ?? "",
        }),
      });

      if (!res.ok || !res.body) throw new Error("Stream failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m))
        );
        scrollToBottom();
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: "Sorry, something went wrong. Please try again." }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input, isStreaming, messages, selectedElement, scrollToBottom]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const stopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  return (
    <>
      {/* Floating toggle button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          title="AI Design Assistant"
          className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-2xl shadow-2xl shadow-violet-900/40 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all duration-200 z-50"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div
          className={cn(
            "fixed bottom-6 right-6 z-50 flex flex-col bg-[#111] border border-white/10 rounded-2xl shadow-2xl shadow-black/50 transition-all duration-300 ease-out",
            isMinimized ? "w-72 h-14" : "w-[390px] h-[530px]"
          )}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10 shrink-0 rounded-t-2xl">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white leading-none">AI Design Assistant</p>
              {!isMinimized && (
                <p className="text-[10px] text-gray-500 mt-0.5 truncate">
                  {selectedElement
                    ? `Inspecting <${selectedElement.tagName}> · claude-opus-4-6`
                    : "Powered by claude-opus-4-6"}
                </p>
              )}
            </div>
            <div className="flex items-center gap-0.5">
              {messages.length > 0 && !isMinimized && (
                <button
                  onClick={() => setMessages([])}
                  title="Clear chat"
                  className="p-1.5 text-gray-600 hover:text-gray-300 transition-colors rounded-lg hover:bg-white/5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1.5 text-gray-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
              >
                {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-gray-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 scroll-smooth">
                {messages.length === 0 && (
                  <div className="text-center pt-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-violet-500/20 to-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/10">
                      <Bot className="w-6 h-6 text-violet-400" />
                    </div>
                    <p className="text-sm font-semibold text-gray-300 mb-1">AI Design Assistant</p>
                    <p className="text-xs text-gray-600 leading-relaxed mb-4">
                      Ask about design, Tailwind CSS, or how to improve your UI.
                    </p>
                    <div className="space-y-1.5">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => sendMessage(s)}
                          className="w-full text-left px-3 py-2 text-xs text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 rounded-xl transition-all"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn("flex gap-2.5 items-start", msg.role === "user" ? "flex-row-reverse" : "flex-row")}
                  >
                    <div
                      className={cn(
                        "w-6 h-6 rounded-lg shrink-0 flex items-center justify-center mt-0.5",
                        msg.role === "user"
                          ? "bg-indigo-500"
                          : "bg-gradient-to-br from-violet-500 to-indigo-600"
                      )}
                    >
                      {msg.role === "user" ? (
                        <User className="w-3 h-3 text-white" />
                      ) : (
                        <Sparkles className="w-3 h-3 text-white" />
                      )}
                    </div>
                    <div
                      className={cn(
                        "flex-1 px-3 py-2.5 rounded-xl text-xs leading-relaxed break-words",
                        msg.role === "user"
                          ? "bg-indigo-500/20 text-white border border-indigo-500/20 ml-4"
                          : "bg-white/5 text-gray-300 border border-white/5 mr-4"
                      )}
                    >
                      {msg.content ? (
                        <MessageContent content={msg.content} />
                      ) : (
                        <span className="flex items-center gap-1.5 text-gray-500">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Thinking…
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="px-3 pb-3 shrink-0 border-t border-white/5 pt-3">
                <div className="flex items-end gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2 focus-within:border-indigo-500/60 transition-colors">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about design, Tailwind, UI improvements…"
                    rows={1}
                    className="flex-1 bg-transparent text-xs text-white placeholder:text-gray-600 resize-none outline-none leading-relaxed"
                    style={{ maxHeight: 96, overflowY: "auto" }}
                  />
                  {isStreaming ? (
                    <button
                      onClick={stopStreaming}
                      title="Stop generation"
                      className="shrink-0 w-7 h-7 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg flex items-center justify-center transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={() => sendMessage()}
                      disabled={!input.trim()}
                      className="shrink-0 w-7 h-7 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-30 text-white rounded-lg flex items-center justify-center transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-gray-700 mt-1.5 text-center">
                  Enter to send · Shift+Enter for new line
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Renders assistant messages with code block highlighting */
function MessageContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.slice(3).split("\n");
          const lang = lines[0].trim();
          const code = lines.slice(1).join("\n").replace(/```$/, "").trim();
          return (
            <div key={i} className="mt-2 mb-2">
              {lang && lang !== "classes" && (
                <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1 px-1">{lang}</div>
              )}
              <pre className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
                {code}
              </pre>
            </div>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
