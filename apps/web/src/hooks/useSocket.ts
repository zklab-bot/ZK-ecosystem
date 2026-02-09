"use client";

import { useEffect, useCallback, useRef, useState } from "react";
import { socketClient } from "@/lib/socket";
import type { ExecutionUpdate } from "@/lib/socket";

const TOKEN_KEY = "zk_token";

type UpdateCallback = (update: ExecutionUpdate) => void;

interface UseSocketReturn {
  subscribe: (executionId: string) => void;
  unsubscribe: (executionId: string) => void;
  onUpdate: (callback: UpdateCallback) => () => void;
  isConnected: boolean;
}

export function useSocket(): UseSocketReturn {
  const [isConnected, setIsConnected] = useState(false);
  const callbacksRef = useRef<Set<UpdateCallback>>(new Set());

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;

    socketClient.connect({ token });

    const unsubUpdate = socketClient.onExecutionUpdate((update) => {
      callbacksRef.current.forEach((cb) => cb(update));
    });

    const unsubComplete = socketClient.onExecutionComplete((update) => {
      callbacksRef.current.forEach((cb) =>
        cb({ ...update, status: "completed" })
      );
    });

    const unsubError = socketClient.onExecutionError((update) => {
      callbacksRef.current.forEach((cb) =>
        cb({ ...update, status: "failed" })
      );
    });

    // Track connection status
    const unsubConnect = socketClient.on("connect", () => {
      setIsConnected(true);
    });

    const unsubDisconnect = socketClient.on("disconnect", () => {
      setIsConnected(false);
    });

    setIsConnected(socketClient.isConnected());

    return () => {
      unsubUpdate();
      unsubComplete();
      unsubError();
      unsubConnect();
      unsubDisconnect();
      socketClient.disconnect();
    };
  }, []);

  const subscribe = useCallback((executionId: string) => {
    socketClient.subscribeToExecution(executionId);
  }, []);

  const unsubscribe = useCallback((executionId: string) => {
    socketClient.unsubscribeFromExecution(executionId);
  }, []);

  const onUpdate = useCallback((callback: UpdateCallback) => {
    callbacksRef.current.add(callback);
    return () => {
      callbacksRef.current.delete(callback);
    };
  }, []);

  return {
    subscribe,
    unsubscribe,
    onUpdate,
    isConnected,
  };
}
