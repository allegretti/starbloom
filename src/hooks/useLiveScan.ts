import { useEffect, useState, useRef, useCallback } from 'react';
import { TechConfig } from '@/config/techIcons';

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

/**
 * Hook que gerencia a conexão WebSocket com o servidor Node Grove.
 *
 * Conecta em `ws://localhost:{PORT}` e ouve eventos `scan-updated`.
 * Reconectação automática com backoff exponencial.
 *
 * Retorna:
 * - connected: boolean
 * - lastScan: Record<string, TechConfig> | null (último scan recebido)
 * - error: string | null
 * - retryCount: number
 * - ref: WebSocket | null
 */
export function useLiveScan(port: number = 3042) {
  const [connected, setConnected] = useState(false);
  const [lastScan, setLastScan] = useState<Record<string, TechConfig> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);

  // Cria a conexão WebSocket usando useCallback para evitar re-criação desnecessária
  const connect = useCallback(() => {
    const ws = new WebSocket(`ws://localhost:${port}/`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
      setRetryCount(0);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as LiveScanPayload;
        if (data.type === 'scan-updated') {
          setLastScan(data.data);
          // Dispatch CustomEvent para o restante da aplicação
          window.dispatchEvent(new CustomEvent('grove:livescandata', { detail: data }));
        }
      } catch (e) {
        // Ignora mensagens não-JSON
      }
    };

    ws.onclose = () => {
      setConnected(false);
      // Agenda reconexão após 1s, dobrando o timeout a cada falha
      const delay = Math.min(1000 * 2 ** retryCount, 30000);
      setTimeout(() => {
        setRetryCount((prev) => prev + 1);
        connect();
      }, delay);
    };

    ws.onerror = (event) => {
      setError('Erro de conexão WebSocket');
    };
  }, [port, retryCount]);

  useEffect(() => {
    connect();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { connected, lastScan, error, retryCount };
}
