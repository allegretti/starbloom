import { useEffect, useState, useRef } from 'react';
import { TechConfig } from '@/config/techIcons';
import { emit } from '@/lib/starbloomEvents';

// Type para o payload que o servidor envia
export interface LiveScanPayload {
  type: 'scan-updated';
  data: Record<string, TechConfig>; // mesmo formato do /api/git/scan
}

// Type para eventos do WebSocket
export interface LiveScanEventMap {
  connect: Event;
  disconnect: Event;
  error: Event;
  scanupdated: LiveScanPayload;
}

const MAX_RECONNECT_ATTEMPTS = 5;

export function getWebSocketUrl(fallbackPort: number): string {
  if (typeof window === 'undefined') {
    return `ws://127.0.0.1:${fallbackPort}/`;
  }
  const isSecure = window.location.protocol === 'https:';
  const protocol = isSecure ? 'wss:' : 'ws:';
  const host = window.location.host || `127.0.0.1:${fallbackPort}`;
  return `${protocol}//${host}/`;
}

/**
 * Hook que gerencia a conexão WebSocket com o servidor StarBloom.
 *
 * Conecta em `ws://{host}/` e ouve eventos `scan-updated`.
 * Reconexão automática com backoff exponencial suave e teto de tentativas.
 *
 * Retorna:
 * - connected: boolean
 * - lastScan: Record<string, TechConfig> | null (último scan recebido)
 * - error: string | null
 * - retryCount: number
 */
export function useLiveScan(port: number = 3042) {
  const [connected, setConnected] = useState(false);
  const [lastScan, setLastScan] = useState<Record<string, TechConfig> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const retryCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    isUnmountedRef.current = false;

    // Não tentar conexão WebSocket no SSR ou ambientes sem WebSocket nativo
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return;
    }

    const connect = () => {
      if (isUnmountedRef.current) return;
      if (retryCountRef.current >= MAX_RECONNECT_ATTEMPTS) {
        return;
      }

      // Limpa conexão anterior se houver
      if (wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onclose = null;
          wsRef.current.onerror = null;
          wsRef.current.onmessage = null;
          if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
            wsRef.current.close();
          }
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      const wsUrl = getWebSocketUrl(port);
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setError('Erro de conexão WebSocket');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) return;
        setConnected(true);
        setError(null);
        retryCountRef.current = 0;
        setRetryCount(0);
      };

      ws.onmessage = (event) => {
        if (isUnmountedRef.current) return;
        try {
          const data = JSON.parse(event.data) as LiveScanPayload;
          if (data && data.type === 'scan-updated' && data.data) {
            setLastScan(data.data);
            emit('starbloom:livescandata', data.data);
          }
        } catch {
          // Ignora mensagens não-JSON
        }
      };

      ws.onclose = () => {
        if (isUnmountedRef.current) return;
        setConnected(false);

        if (retryCountRef.current < MAX_RECONNECT_ATTEMPTS) {
          const attempt = retryCountRef.current;
          retryCountRef.current += 1;
          setRetryCount(retryCountRef.current);

          const delay = Math.min(2000 * 2 ** attempt, 30000);
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
          }
          reconnectTimerRef.current = setTimeout(() => {
            if (!isUnmountedRef.current) {
              connect();
            }
          }, delay);
        }
      };

      ws.onerror = () => {
        if (isUnmountedRef.current) return;
        setError('Erro de conexão WebSocket');
      };
    };

    connect();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onclose = null;
          wsRef.current.onerror = null;
          wsRef.current.onmessage = null;
          if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
            wsRef.current.close();
          }
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [port]);

  return { connected, lastScan, error, retryCount };
}
