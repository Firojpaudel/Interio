import { AnimatePresence, motion } from "framer-motion"
import { ArrowLeft, ArrowUp, Check, Eye, EyeOff, Key, Loader2, Settings, Sparkles, Trash2, Image as ImageIcon, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { useChatHistory, useLLMConfig, useUserContext, type LLMConfig } from "@/hooks/storage"
import { generateSessionId } from "@/utils/session"
import { ProductCard } from "@/components/ProductCard"

type Message = { role: "user" | "assistant"; content: string; image?: string; products?: any[] }
type View = "chat" | "settings"

const WS_URL = "ws://127.0.0.1:8000/api/ws/chat/00000000-0000-0000-0000-000000000000"

const LLM_PROVIDERS = [
  { value: "gemini", label: "Gemini", models: ["gemini-1.5-flash", "gemini-2.0-flash-lite-preview-02-05", "gemini-2.5-flash-lite"] },
  { value: "openai", label: "OpenAI", models: ["gpt-4o", "gpt-4-turbo"] },
  { value: "anthropic", label: "Claude", models: ["claude-3-5-sonnet-20241022"] },
  { value: "deepseek", label: "DeepSeek", models: ["deepseek/deepseek-chat"] },
] as const

export function ChatPopup() {
  const [view, setView] = useState<View>("chat")
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const messagesRef = useRef<Message[]>([])

  // Keep ref in sync
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  // Storage hooks
  const { config: llmConfig, setConfig } = useLLMConfig()
  const { currentSession, addMessage, createSession, clearHistory } = useChatHistory()
  const { getSummary } = useUserContext()

  // Settings state
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)

  // Load history on mount
  useEffect(() => {
    if (currentSession?.messages) {
      setMessages(currentSession.messages.map(m => ({ 
        role: m.role, 
        content: m.content,
        image: m.image 
      })))
    }
  }, [currentSession?.id])

  // WebSocket connection
  useEffect(() => {
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => { setConnected(true); setError(null) }
    ws.onclose = () => setConnected(false)
    ws.onerror = () => setError("Connection failed")
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.type === "token") {
        setMessages((prev) => {
          const updated = [...prev]
          if (updated[updated.length - 1]?.role === "assistant") {
            updated[updated.length - 1].content += data.content
          } else {
            updated.push({ role: "assistant", content: data.content })
          }
          return updated
        })
      } else if (data.type === "image") {
          setMessages((prev) => {
             const updated = [...prev]
             // Append image to the last assistant message, or create new if not exists
             if (updated[updated.length - 1]?.role === "assistant") {
                 updated[updated.length - 1].image = data.url
             } else {
                 updated.push({ role: "assistant", content: "", image: data.url })
             }
             return updated
          })
      } else if (data.type === "products") {
          setMessages((prev) => {
             const updated = [...prev]
             if (updated[updated.length - 1]?.role === "assistant") {
                 updated[updated.length - 1].products = data.products
             } else {
                 updated.push({ role: "assistant", content: "", products: data.products })
             }
             return updated
          })
      } else if (data.type === "error") {
        setError(data.message || "An error occurred")
        setIsTyping(false)
      } else if (data.type === "done") {
        setIsTyping(false)
        // Persist the assistant's full response to history
        const currentMsgs = messagesRef.current
        const lastMsg = currentMsgs[currentMsgs.length - 1]
        // Only add if it's an assistant message and hasn't been added yet (we can check simple dupes or just append)
        // Since we are appending to storage, we just need the Content.
        // But wait, addMessage({ role: "assistant", content... }) adds a NEW message to storage.
        if (lastMsg?.role === "assistant") {
           // We need to be careful not to duplicate if we reload history.
           // addMessage appends to the list in storage.
           addMessage(lastMsg)
        }
      }
    }

    return () => ws.close()
  }, [])

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  const handleSend = async () => {
    if ((!input.trim() && !selectedImage) || isTyping) return

    setError(null)
    const userMessage = input.trim()
    setMessages((prev) => [...prev, { role: "user", content: userMessage, image: selectedImage || undefined }])
    
    // Store image temp before clearing
    const imageToSend = selectedImage
    setInput("")
    setSelectedImage(null)
    setIsTyping(true)

    if (!currentSession) await createSession()
    // Changed: pass image to history
    await addMessage({ role: "user", content: userMessage, image: imageToSend || undefined })

    wsRef.current?.send(JSON.stringify({
      message: userMessage,
      image: imageToSend,
      session_id: generateSessionId(),
      llm_config: {
        provider: llmConfig.provider,
        model: llmConfig.model,
        api_key: llmConfig.apiKey,
        temperature: llmConfig.temperature
      },
      user_context: getSummary()
    }))
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setSelectedImage(ev.target?.result as string)
      }
      reader.readAsDataURL(e.target.files[0])
    }
  }

  const handleClear = async () => {
    setMessages([])
    await clearHistory()
  }

  const handleSaveConfig = async (updates: Partial<LLMConfig>) => {
    await setConfig({ ...llmConfig, ...updates })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const currentProvider = LLM_PROVIDERS.find(p => p.value === llmConfig.provider)

  // Settings View
  if (view === "settings") {
    return (
      <div className="flex flex-col h-[600px] w-[400px] bg-[var(--bg-primary)]">
        <header className="glass-strong px-4 py-3 flex items-center gap-3">
          <button onClick={() => setView("chat")} className="btn-icon">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-headline">Settings</h1>
          {saved && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="ml-auto flex items-center gap-1 text-[var(--success)] text-sm">
              <Check className="w-4 h-4" /> Saved
            </motion.div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Provider */}
          <div className="space-y-2">
            <label className="text-label">AI Provider</label>
            <div className="grid grid-cols-2 gap-2">
              {LLM_PROVIDERS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => handleSaveConfig({ provider: p.value as LLMConfig["provider"], model: p.models[0] })}
                  className={`p-3 rounded-xl text-sm font-medium transition-all border ${llmConfig.provider === p.value
                    ? "bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--accent)]"
                    : "bg-[var(--bg-secondary)] border-transparent"
                    }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Model */}
          <div className="space-y-2">
            <label className="text-label">Model</label>
            <select
              value={llmConfig.model}
              onChange={(e) => handleSaveConfig({ model: e.target.value })}
              className="input-field"
            >
              {currentProvider?.models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* API Key */}
          <div className="space-y-2">
            <label className="text-label flex items-center gap-2">
              <Key className="w-4 h-4" /> API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={llmConfig.apiKey}
                onChange={(e) => handleSaveConfig({ apiKey: e.target.value })}
                placeholder="Enter your API key..."
                className="input-field pr-10"
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-caption text-xs">Stored locally, never sent to our servers</p>
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <label className="text-label flex justify-between">
              <span>Temperature</span>
              <span className="text-[var(--text-primary)]">{llmConfig.temperature}</span>
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={llmConfig.temperature || 0.7}
              onChange={(e) => handleSaveConfig({ temperature: parseFloat(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      </div>
    )
  }

  // Chat View
  return (
    <div className="flex flex-col h-[600px] w-[400px] bg-[var(--bg-primary)]">
      {/* Header */}
      <header className="glass-strong px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <motion.div animate={{ rotate: connected ? 360 : 0 }} transition={{ duration: 3, repeat: Infinity, ease: "linear" }}>
            <Sparkles className="w-5 h-5 text-[var(--accent)]" />
          </motion.div>
          <div className="flex flex-col">
            <h1 className="text-headline">Interio</h1>
            <div className="flex items-center gap-2">
                <p className="text-caption text-xs">{llmConfig.apiKey ? `Using ${llmConfig.provider}` : "No API key"}</p>
                <button 
                  onClick={async () => {
                     try {
                        // @ts-ignore
                        const currentWindow = await chrome.windows.getCurrent();
                        if (currentWindow.id) {
                            // @ts-ignore
                            await chrome.sidePanel.open({ windowId: currentWindow.id });
                            window.close(); // Close popup
                        }
                     } catch (e) {
                        console.error("Failed to open visualizer:", e);
                        // Fallback: Instructions or alert
                        alert("To open the Visualizer, please click the side panel icon in your browser toolbar.");
                     }
                  }}
                  className="text-[10px] font-bold text-[var(--accent)] hover:underline flex items-center gap-0.5"
                >
                  Visualizer <ArrowUp className="w-2.5 h-2.5 rotate-45" />
                </button>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className={`status-dot ${connected ? "status-online" : "status-offline"}`} />
          <button onClick={() => setView("settings")} className="btn-icon" title="Settings">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="px-4 py-2 bg-red-500/10 text-red-500 text-sm text-center">
          {error.includes("429") || error.includes("quota") ? "API limit reached. Switching models or waiting..." : error}
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
        {messages.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="w-14 h-14 rounded-3xl bg-[var(--accent-subtle)] flex items-center justify-center mb-4">
              <Sparkles className="w-7 h-7 text-[var(--accent)]" />
            </div>
            <h2 className="text-headline mb-2">How can I help?</h2>
            <p className="text-caption text-sm mb-4">Describe what you're looking for or upload a room photo</p>
            {!llmConfig.apiKey && (
              <button onClick={() => setView("settings")} className="btn-primary text-sm">
                Configure API Key
              </button>
            )}
          </motion.div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {messages.map((msg: any, idx) => (
                <motion.div key={idx} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`flex flex-col gap-2 ${msg.role === "user" ? "items-end" : "items-start"}`}>
                    {msg.role === "user" && msg.image && (
                      <img src={msg.image} alt="User upload" className="max-w-[200px] rounded-3xl border border-[var(--border)]" />
                    )}
                    {msg.content && (
                      <div className={msg.role === "user" ? "bubble-user" : "bubble-assistant"}>
                        {msg.role === "assistant" ? (
                          <div className="markdown-content text-sm leading-relaxed">
                             <ReactMarkdown 
                               remarkPlugins={[remarkGfm]}
                               components={{
                                 p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                                 ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                                 ol: ({node, ...props}) => <ol className="list-decimal pl-4 mb-2 space-y-1" {...props} />,
                                 li: ({node, ...props}) => <li className="pl-1" {...props} />,
                                 a: ({node, ...props}) => <a className="text-[var(--accent)] hover:underline font-medium" target="_blank" rel="noopener noreferrer" {...props} />,
                                 strong: ({node, ...props}) => <strong className="font-bold text-[var(--text-primary)]" {...props} />,
                                 code: ({node, ...props}) => <code className="bg-[var(--bg-secondary)] px-1 py-0.5 rounded text-xs font-mono" {...props} />,
                               }}
                             >
                               {msg.content}
                             </ReactMarkdown>
                          </div>
                        ) : (
                          msg.content
                        )}
                      </div>
                    )}
                    {msg.role === "assistant" && msg.image && (
                      <img src={msg.image} alt="AI Generation" className="max-w-[240px] rounded-3xl border border-[var(--border)] shadow-md mt-1" />
                    )}
                    {msg.role === "assistant" && msg.products && msg.products.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto max-w-[320px] pb-2 pt-1 -mx-1 px-1 snap-x scrollbar-none">
                            {msg.products.map((product: any) => (
                                <div key={product.id} className="min-w-[140px] snap-start">
                                    <ProductCard 
                                        product={product} 
                                        onLike={() => {}} 
                                        onAddToCart={() => {
                                            if (product.purchase_url) window.open(product.purchase_url, '_blank')
                                        }} 
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {isTyping && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-1.5 px-4 py-3 bg-[var(--bg-secondary)] rounded-2xl w-fit">
                <span className="w-2 h-2 bg-[var(--text-tertiary)] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-[var(--text-tertiary)] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-[var(--text-tertiary)] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </motion.div>
            )}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="glass-strong px-4 py-4">
        {selectedImage && (
            <div className="mb-3 relative w-fit">
                <img src={selectedImage} alt="Selected" className="h-16 rounded-xl border border-[var(--border)]" />
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="absolute -top-2 -right-2 w-5 h-5 bg-[var(--bg-primary)] rounded-full border border-[var(--border)] flex items-center justify-center shadow-sm"
                >
                    <X className="w-3 h-3" />
                </button>
            </div>
        )}
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button onClick={handleClear} className="btn-icon text-[var(--error)]" title="Clear">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          
          <div className="flex-1 relative flex items-center gap-2 bg-[var(--bg-secondary)] rounded-3xl p-1.5 border border-[var(--border)] focus-within:border-[var(--accent)] transition-colors">
            <button 
                onClick={() => document.getElementById('chat-image-upload')?.click()}
                className="btn-icon shrink-0"
                title="Upload Image"
            >
                <ImageIcon className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
            <input 
                type="file" 
                id="chat-image-upload" 
                className="hidden" 
                accept="image/*"
                onChange={handleImageSelect}
            />

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder={selectedImage ? "Ask about this image..." : "What are you looking for?"}
              className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-[var(--text-tertiary)] px-1"
              disabled={isTyping || !llmConfig.apiKey}
            />
            
            <button
              onClick={handleSend}
              disabled={(!input.trim() && !selectedImage) || isTyping || !llmConfig.apiKey}
              className="w-8 h-8 rounded-full bg-[var(--accent)] text-white flex items-center justify-center disabled:opacity-40 shrink-0"
            >
              {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
