import { io, Socket } from 'socket.io-client';

const SOCKET_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

type EventCallback = (...args: unknown[]) => void;

interface ExecutionUpdate {
  executionId: string;
  status: string;
  progress?: number;
  message?: string;
  data?: Record<string, unknown>;
}

interface SocketOptions {
  token?: string;
  autoConnect?: boolean;
}

class SocketClient {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<EventCallback>> = new Map();
  private url: string;

  constructor(url: string = SOCKET_URL) {
    this.url = url;
  }

  /**
   * Connect to the Socket.IO server with an auth token.
   */
  connect(options: SocketOptions = {}): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }

    this.socket = io(this.url, {
      auth: options.token ? { token: options.token } : undefined,
      autoConnect: options.autoConnect ?? true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket?.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error.message);
    });

    // Re-attach any existing listeners
    this.listeners.forEach((callbacks, event) => {
      callbacks.forEach((callback) => {
        this.socket?.on(event, callback);
      });
    });

    return this.socket;
  }

  /**
   * Disconnect from the server.
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  /**
   * Check if the socket is connected.
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  /**
   * Subscribe to execution updates for a specific execution.
   */
  subscribeToExecution(executionId: string): void {
    this.socket?.emit('subscribe:execution', { executionId });
  }

  /**
   * Unsubscribe from execution updates for a specific execution.
   */
  unsubscribeFromExecution(executionId: string): void {
    this.socket?.emit('unsubscribe:execution', { executionId });
  }

  /**
   * Listen to execution update events.
   */
  onExecutionUpdate(callback: (update: ExecutionUpdate) => void): () => void {
    return this.on('execution:update', callback as EventCallback);
  }

  /**
   * Listen to execution completion events.
   */
  onExecutionComplete(
    callback: (update: ExecutionUpdate) => void
  ): () => void {
    return this.on('execution:complete', callback as EventCallback);
  }

  /**
   * Listen to execution error events.
   */
  onExecutionError(
    callback: (update: ExecutionUpdate & { error: string }) => void
  ): () => void {
    return this.on('execution:error', callback as EventCallback);
  }

  /**
   * Listen to new lead notification events.
   */
  onNewLead(callback: (lead: Record<string, unknown>) => void): () => void {
    return this.on('lead:new', callback as EventCallback);
  }

  /**
   * Listen to general notification events.
   */
  onNotification(
    callback: (notification: { type: string; message: string; data?: unknown }) => void
  ): () => void {
    return this.on('notification', callback as EventCallback);
  }

  /**
   * Add an event listener and return an unsubscribe function.
   */
  on(event: string, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    this.socket?.on(event, callback);

    // Return unsubscribe function
    return () => {
      this.off(event, callback);
    };
  }

  /**
   * Remove an event listener.
   */
  off(event: string, callback: EventCallback): void {
    this.listeners.get(event)?.delete(callback);
    this.socket?.off(event, callback);
  }

  /**
   * Remove all listeners for an event, or all listeners if no event specified.
   */
  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
      this.socket?.removeAllListeners(event);
    } else {
      this.listeners.clear();
      this.socket?.removeAllListeners();
    }
  }

  /**
   * Emit a custom event with data.
   */
  emit(event: string, data?: unknown): void {
    this.socket?.emit(event, data);
  }
}

// Singleton instance
export const socketClient = new SocketClient();

// Export types and class for external use
export type { ExecutionUpdate, SocketOptions };
export { SocketClient };
