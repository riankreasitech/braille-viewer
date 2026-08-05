import { useCallback, useEffect, useRef, useState } from 'react'

export type RemoteFeedStatus = 'idle' | 'connecting' | 'connected' | 'error'

interface RemoteMessage {
  type?: string
  dots?: number[]
  text?: string
}

interface UseRemoteFeed {
  status: RemoteFeedStatus
  dots: number[]
  history: string[]
  connect: (address: string) => void
  disconnect: () => void
}

const HISTORY_LIMIT = 50

function toWsUrl(address: string): string {
  return address.startsWith('ws://') || address.startsWith('wss://') ? address : `ws://${address}`
}

export function useRemoteFeed(): UseRemoteFeed {
  const [status, setStatus] = useState<RemoteFeedStatus>('idle')
  const [dots, setDots] = useState<number[]>([])
  const [history, setHistory] = useState<string[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const hadErrorRef = useRef(false)

  const disconnect = useCallback(() => {
    wsRef.current?.close()
  }, [])

  const connect = useCallback((address: string) => {
    wsRef.current?.close()
    hadErrorRef.current = false
    setStatus('connecting')

    const ws = new WebSocket(toWsUrl(address))
    wsRef.current = ws

    ws.onopen = () => setStatus('connected')
    ws.onerror = () => {
      hadErrorRef.current = true
      setStatus('error')
    }
    ws.onclose = () => {
      setStatus(hadErrorRef.current ? 'error' : 'idle')
      wsRef.current = null
    }
    ws.onmessage = (event: MessageEvent) => {
      let msg: RemoteMessage
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      if (msg.type === 'braille_output' && Array.isArray(msg.dots)) {
        setDots(msg.dots)
      } else if (msg.type === 'braille_text' && typeof msg.text === 'string') {
        const text = msg.text
        setHistory((prev) => [text, ...prev].slice(0, HISTORY_LIMIT))
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      wsRef.current?.close()
    }
  }, [])

  return { status, dots, history, connect, disconnect }
}
