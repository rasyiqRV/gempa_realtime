"use client";

import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, X, Terminal, Loader2 } from "lucide-react";

interface ChatMessage {
  role: "user" | "model";
  content: string;
}

export default function SeismicExpertChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMsg: ChatMessage = { role: "user", content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...messages, userMsg] }),
      });

      if (!res.ok) {
        const errorDetail = await res.text();
        console.error("AI Core Error Details:", errorDetail);
        throw new Error(`Failed to connect to AI core: ${errorDetail}`);
      }

      const data = await res.json();
      setMessages((prev) => [...prev, { role: "model", content: data.text }]);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        { role: "model", content: "[SYS ERROR] CONNECTION LOST TO AI CORE." },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`tactical-chat-toggle ${isOpen ? "hidden" : ""}`}
        aria-label="Open AI Link"
      >
        <Terminal size={20} />
        <span>AI LINK</span>
      </button>

      {/* Chat Modal */}
      <div className={`tactical-chat-modal ${isOpen ? "open" : ""}`}>
        <div className="tactical-chat-header">
          <div className="chat-header-badge">
            <span className="live-dot-chat" />
            <span>SEISMIC AI LINK // ONLINE</span>
          </div>
          <button onClick={() => setIsOpen(false)} className="chat-close-btn">
            <X size={18} />
          </button>
        </div>

        <div className="tactical-chat-body">
          {messages.length === 0 ? (
            <div className="chat-empty-state">
              <Terminal className="chat-empty-icon" size={32} />
              <p>SYSTEM INITIALIZED.</p>
              <p>AWAITING OPERATOR INPUT...</p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`chat-message ${msg.role === "user" ? "message-user" : "message-ai"
                  }`}
              >
                <span className="msg-role">
                  {msg.role === "user" ? "OPERATOR" : "AI-CORE"}:
                </span>
                <div className="msg-content">{msg.content}</div>
              </div>
            ))
          )}

          {isTyping && (
            <div className="chat-message message-ai">
              <span className="msg-role">AI-CORE:</span>
              <div className="msg-content typing-indicator">
                <span>.</span><span>.</span><span>.</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="tactical-chat-input-area">
          <span className="input-prompt">&gt;</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="TRANSMIT MESSAGE..."
            className="chat-input"
            disabled={isTyping}
            autoComplete="off"
          />
          <button type="submit" disabled={!input.trim() || isTyping} className="chat-submit-btn">
            {isTyping ? <Loader2 className="spinning" size={16} /> : <Send size={16} />}
          </button>
        </form>
      </div>
    </>
  );
}
