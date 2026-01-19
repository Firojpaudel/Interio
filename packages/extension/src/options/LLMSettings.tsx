import { motion } from "framer-motion"
import { Check, Eye, EyeOff, Key, Sparkles } from "lucide-react"
import { useState } from "react"

import { useLLMConfig, type LLMConfig } from "@/hooks/storage"

const LLM_PROVIDERS = [
  {
    value: "gemini",
    label: "Google Gemini",
    models: ["gemini/gemini-2.0-flash", "gemini/gemini-1.5-pro"],
    placeholder: "AIza..."
  },
  {
    value: "openai",
    label: "OpenAI",
    models: ["gpt-4o", "gpt-4-turbo", "gpt-3.5-turbo"],
    placeholder: "sk-..."
  },
  {
    value: "anthropic",
    label: "Anthropic Claude",
    models: ["claude-3-5-sonnet-20241022", "claude-3-opus-20240229"],
    placeholder: "sk-ant-..."
  },
  {
    value: "deepseek",
    label: "DeepSeek",
    models: ["deepseek/deepseek-chat", "deepseek/deepseek-coder"],
    placeholder: "sk-..."
  },
  {
    value: "ollama",
    label: "Ollama (Local)",
    models: ["ollama/llama3.1:70b", "ollama/mistral", "ollama/mixtral"],
    placeholder: "http://localhost:11434"
  }
] as const

export function LLMSettings() {
  const { config, setConfig } = useLLMConfig()
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const [customModel, setCustomModel] = useState("")

  const currentProvider = LLM_PROVIDERS.find(p => p.value === config.provider)

  const handleSave = async (updates: Partial<LLMConfig>) => {
    await setConfig({ ...config, ...updates })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleProviderChange = async (provider: string) => {
    const newProvider = LLM_PROVIDERS.find(p => p.value === provider)
    await handleSave({
      provider: provider as LLMConfig["provider"],
      model: newProvider?.models[0] || ""
    })
  }

  return (
    <div className="p-6 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[var(--accent-subtle)] flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-[var(--accent)]" />
        </div>
        <div>
          <h1 className="text-headline">AI Settings</h1>
          <p className="text-caption">Configure your AI provider and API key</p>
        </div>
      </div>

      {/* Provider Selection */}
      <div className="space-y-3">
        <label className="text-label">Provider</label>
        <div className="grid grid-cols-1 gap-2">
          {LLM_PROVIDERS.map((provider) => (
            <motion.button
              key={provider.value}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleProviderChange(provider.value)}
              className={`
                p-4 rounded-xl text-left transition-all border
                ${config.provider === provider.value
                  ? "bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--accent)]"
                  : "bg-[var(--bg-secondary)] border-transparent hover:border-[var(--border-subtle)]"
                }
              `}
            >
              <span className="font-medium">{provider.label}</span>
              {provider.value === "ollama" && (
                <span className="ml-2 text-xs text-[var(--text-tertiary)]">Free</span>
              )}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Model Selection */}
      <div className="space-y-3">
        <label className="text-label">Model</label>
        <select
          value={config.model}
          onChange={(e) => handleSave({ model: e.target.value })}
          className="input-field"
        >
          {currentProvider?.models.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </select>
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={customModel}
            onChange={(e) => setCustomModel(e.target.value)}
            placeholder="Or enter custom model..."
            className="input-field text-sm"
          />
          <button
            onClick={() => {
              if (customModel.trim()) {
                handleSave({ model: customModel.trim() })
                setCustomModel("")
              }
            }}
            disabled={!customModel.trim()}
            className="btn-secondary text-sm whitespace-nowrap"
          >
            Use Custom
          </button>
        </div>
      </div>

      {/* API Key / Base URL */}
      <div className="space-y-3">
        <label className="text-label flex items-center gap-2">
          <Key className="w-4 h-4" />
          {config.provider === "ollama" ? "Base URL" : "API Key"}
        </label>
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={config.provider === "ollama" ? (config.apiBase || "") : config.apiKey}
            onChange={(e) => {
              if (config.provider === "ollama") {
                handleSave({ apiBase: e.target.value })
              } else {
                handleSave({ apiKey: e.target.value })
              }
            }}
            placeholder={currentProvider?.placeholder}
            className="input-field pr-12"
          />
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
        <p className="text-caption text-xs">
          {config.provider === "ollama"
            ? "Make sure Ollama is running locally"
            : "Your API key is stored locally and never sent to our servers"}
        </p>
      </div>

      {/* Temperature */}
      <div className="space-y-3">
        <label className="text-label flex items-center justify-between">
          <span>Temperature</span>
          <span className="text-[var(--text-primary)] font-medium">{config.temperature}</span>
        </label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={config.temperature || 0.7}
          onChange={(e) => handleSave({ temperature: parseFloat(e.target.value) })}
          className="w-full accent-[var(--accent)]"
        />
        <div className="flex justify-between text-xs text-[var(--text-tertiary)]">
          <span>Precise</span>
          <span>Creative</span>
        </div>
      </div>

      {/* Status */}
      <motion.div
        initial={false}
        animate={{ opacity: saved ? 1 : 0, y: saved ? 0 : 10 }}
        className="flex items-center gap-2 text-[var(--success)] text-sm"
      >
        <Check className="w-4 h-4" />
        Settings saved automatically
      </motion.div>

      {/* Footer */}
      <div className="pt-4 border-t border-[var(--border-subtle)]">
        <p className="text-caption text-xs text-center">
          Changes are saved automatically and applied immediately to your next chat.
        </p>
      </div>
    </div>
  )
}
