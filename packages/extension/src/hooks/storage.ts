import { useStorage } from "@plasmohq/storage/hook"
import { Storage } from "@plasmohq/storage"

// Types for LLM configuration
export interface LLMConfig {
    provider: "gemini" | "openai" | "anthropic" | "deepseek" | "ollama"
    model: string
    apiKey: string
    apiBase?: string
    temperature?: number
}

// Types for chat history
export interface ChatMessage {
    id: string
    role: "user" | "assistant"
    content: string
    image?: string // Base64 or URL
    timestamp: number
}

export interface ChatSession {
    id: string
    messages: ChatMessage[]
    createdAt: number
    updatedAt: number
}

// Types for user browsing context
export interface UserContext {
    recentSearches: string[]
    viewedProducts: { name: string; price?: string; url?: string }[]
    cartItems: string[]
    lastUpdated: number
}

// Default values
const DEFAULT_LLM_CONFIG: LLMConfig = {
    provider: "gemini",
    model: "gemini-2.5-flash-lite",
    apiKey: "",
    temperature: 0.7
}

const DEFAULT_USER_CONTEXT: UserContext = {
    recentSearches: [],
    viewedProducts: [],
    cartItems: [],
    lastUpdated: Date.now()
}

// Storage instance for non-hook access
export const storage = new Storage({ area: "local" })

// Hook for LLM settings
export function useLLMConfig() {
    const [config, setConfig] = useStorage<LLMConfig>("llm_config", DEFAULT_LLM_CONFIG)

    const updateConfig = async (updates: Partial<LLMConfig>) => {
        await setConfig({ ...config, ...updates })
    }

    return { config, updateConfig, setConfig }
}

// Hook for chat history
export function useChatHistory() {
    const [sessions, setSessions] = useStorage<ChatSession[]>("chat_sessions", [])
    const [currentSessionId, setCurrentSessionId] = useStorage<string>("current_session_id", "")

    const currentSession = sessions.find(s => s.id === currentSessionId) || null

    const createSession = async () => {
        const newSession: ChatSession = {
            id: crypto.randomUUID(),
            messages: [],
            createdAt: Date.now(),
            updatedAt: Date.now()
        }
        await setSessions([newSession, ...sessions].slice(0, 10)) // Keep last 10 sessions
        await setCurrentSessionId(newSession.id)
        return newSession
    }

    const addMessage = async (message: Omit<ChatMessage, "id" | "timestamp">) => {
        if (!currentSessionId || !currentSession) {
            const newSession = await createSession()
            currentSessionId === newSession.id
        }

        const newMessage: ChatMessage = {
            ...message,
            id: crypto.randomUUID(),
            timestamp: Date.now()
        }

        const updatedSessions = sessions.map(s => {
            if (s.id === currentSessionId) {
                return {
                    ...s,
                    messages: [...s.messages, newMessage].slice(-50), // Keep last 50 messages
                    updatedAt: Date.now()
                }
            }
            return s
        })

        await setSessions(updatedSessions)
        return newMessage
    }

    const clearHistory = async () => {
        await setSessions([])
        await setCurrentSessionId("")
    }

    return {
        sessions,
        currentSession,
        currentSessionId,
        createSession,
        addMessage,
        clearHistory,
        setCurrentSessionId
    }
}

// Hook for user browsing context
export function useUserContext() {
    const [context, setContext] = useStorage<UserContext>("user_context", DEFAULT_USER_CONTEXT)

    const addSearch = async (query: string) => {
        const searches = [query, ...context.recentSearches.filter(s => s !== query)].slice(0, 10)
        await setContext({ ...context, recentSearches: searches, lastUpdated: Date.now() })
    }

    const addViewedProduct = async (product: UserContext["viewedProducts"][0]) => {
        const products = [product, ...context.viewedProducts.filter(p => p.name !== product.name)].slice(0, 20)
        await setContext({ ...context, viewedProducts: products, lastUpdated: Date.now() })
    }

    const updateCartItems = async (items: string[]) => {
        await setContext({ ...context, cartItems: items, lastUpdated: Date.now() })
    }

    const getSummary = () => {
        const parts: string[] = []
        if (context.recentSearches.length > 0) {
            parts.push(`Recent searches: ${context.recentSearches.slice(0, 5).join(", ")}`)
        }
        if (context.viewedProducts.length > 0) {
            const products = context.viewedProducts.slice(0, 5).map(p => p.name).join(", ")
            parts.push(`Recently viewed: ${products}`)
        }
        if (context.cartItems.length > 0) {
            parts.push(`In cart: ${context.cartItems.join(", ")}`)
        }
        return parts.join(". ")
    }

    return { context, addSearch, addViewedProduct, updateCartItems, getSummary }
}
