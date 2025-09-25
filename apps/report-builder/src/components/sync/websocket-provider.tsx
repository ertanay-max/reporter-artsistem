'use client';

import { createContext, useContext, useEffect, useRef, ReactNode, useState } from 'react';

interface WebSocketContextType {
  manager: any | null;
  isConnected: boolean;
  isSubscribed: boolean;
}

const WebSocketContext = createContext<WebSocketContextType>({
  manager: null,
  isConnected: false,
  isSubscribed: false,
});

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within WebSocketProvider');
  }
  return context;
};

interface WebSocketProviderProps {
  children: ReactNode;
  onSyncProgress?: (progress: any) => void;
  onSyncStatusUpdate?: (status: any) => void;
  onConnectionStatusChange?: (status: any) => void;
  onError?: (error: any) => void;
  autoConnect?: boolean;
  autoSubscribe?: boolean;
}

export const WebSocketProvider = ({
  children,
  onSyncProgress,
  onSyncStatusUpdate,
  onConnectionStatusChange,
  onError,
  autoConnect = true,
  autoSubscribe = true,
}: WebSocketProviderProps) => {
  const managerRef = useRef<any | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    // Initialize WebSocket manager dynamically (client-side only)
    const initializeManager = async () => {
      try {
        // Dynamic import to avoid server-side issues
        const { ClientWebSocketManager } = await import('@/lib/websocket-client');
        const manager = new ClientWebSocketManager();
        managerRef.current = manager;

        // Setup event listeners
        if (onSyncProgress) {
          manager.on('sync_progress', onSyncProgress);
        }

        if (onSyncStatusUpdate) {
          manager.on('sync_status_update', onSyncStatusUpdate);
        }

        if (onConnectionStatusChange) {
          manager.on('connection_status_change', (status) => {
            setIsConnected(status.connected);
            onConnectionStatusChange(status);
          });
        }

        if (onError) {
          manager.on('error', onError);
        }

        // Handle connection status
        manager.on('connection_status', (status) => {
          setIsSubscribed(status.subscribedToSync);
        });

        // Auto-connect if enabled
        if (autoConnect) {
          try {
            console.log('🔌 Connecting to WebSocket...');
            const connected = await manager.connect();
            
            if (connected) {
              console.log('✅ WebSocket connected successfully');
              setIsConnected(true);
              
              if (autoSubscribe) {
                manager.subscribeToSync();
                setIsSubscribed(true);
                console.log('🔔 Subscribed to sync progress updates');
              }
            } else {
              console.info('ℹ️ WebSocket unavailable (sync will work without real-time updates)');
              setIsConnected(false);
            }
          } catch (error) {
            console.info('ℹ️ WebSocket connection error (sync will work without real-time updates):', error);
            setIsConnected(false);
            if (onError) {
              onError({ error: 'Connection failed', details: error });
            }
          }
        }
      } catch (error) {
        console.info('ℹ️ WebSocket manager unavailable (sync will work without real-time updates):', error);
        if (onError) {
          onError({ error: 'Initialization failed', details: error });
        }
      }
    };

    initializeManager();

    // Cleanup function
    return () => {
      if (managerRef.current) {
        console.log('🔌 Disconnecting WebSocket...');
        managerRef.current.disconnect();
        managerRef.current = null;
        setIsConnected(false);
        setIsSubscribed(false);
      }
    };
  }, [onSyncProgress, onSyncStatusUpdate, onConnectionStatusChange, onError, autoConnect, autoSubscribe]);

  // Context value
  const contextValue: WebSocketContextType = {
    manager: managerRef.current,
    isConnected,
    isSubscribed,
  };

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
};