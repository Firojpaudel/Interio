import { useEffect, useRef, useState } from "react"

const WS_URL = "ws://127.0.0.1:8000/api/ws/chat/00000000-0000-0000-0000-000000000000"

type WSMessage =
  | { type: "token"; content: string }
  | { type: "products"; products: any[] }
  | { type: "done" }
  | null

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const [lastMessage, setLastMessage] = useState<WSMessage>(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => setConnected(false)
    ws.onmessage = (event) => setLastMessage(JSON.parse(event.data))

    return () => {
      ws.close()
    }
  }, [])

  const sendMessage = (payload: { message: string; session_id: string }) => {
    wsRef.current?.send(JSON.stringify(payload))
  }

  return { sendMessage, lastMessage, connected }
}
