/**
 * Client-side WebSocket Connection Manager
 * For use in React components
 */

// WebSocket Events
export enum WS_EVENTS {
  // Client -> Server
  SUBSCRIBE_SYNC = 'subscribe_sync',
  UNSUBSCRIBE_SYNC = 'unsubscribe_sync',
  REQUEST_SYNC_STATUS = 'request_sync_status',
  
  // Server -> Client  
  SYNC_PROGRESS = 'sync_progress',
  SYNC_STATUS_UPDATE = 'sync_status_update',
  CONNECTION_STATUS = 'connection_status',
  ERROR = 'error',
}

// Connection status for client tracking
export interface ConnectionStatus {
  connected: boolean;
  clientId: string;
  connectedAt: Date;
  lastPing: Date;
  subscribedToSync: boolean;
}

/**
 * Client-side WebSocket Connection Manager
 * For use in React components
 */
export class ClientWebSocketManager {
  private socket: any = null; // socket.io-client type
  private connected: boolean = false;
  private subscribedToSync: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private reconnectDelay: number = 1000;
  private listeners: Map<string, Function[]> = new Map();

  /**
   * Connect to WebSocket server
   */
  async connect(url: string = ''): Promise<boolean> {
    try {
      // Dynamic import for client-side only
      const { io } = await import('socket.io-client');
      
      this.socket = io(url || 'http://localhost:3001', {
        transports: ['websocket', 'polling'],
        timeout: 3000, // Reduced timeout to prevent hanging
        reconnection: false, // Disable reconnection to prevent hanging
        autoConnect: true,
      });

      this.setupClientEventHandlers();
      
      return new Promise((resolve) => {
        let resolved = false;
        
        const handleConnect = () => {
          if (resolved) return;
          resolved = true;
          this.connected = true;
          this.reconnectAttempts = 0;
          console.log('🔌 Connected to WebSocket server');
          resolve(true);
        };

        const handleError = (error: any) => {
          if (resolved) return;
          resolved = true;
          console.warn('⚠️ WebSocket connection failed (continuing without real-time updates):', error?.message || 'Connection timeout');
          resolve(false);
        };

        this.socket.on('connect', handleConnect);
        this.socket.on('connect_error', handleError);

        // Shorter timeout to prevent hanging
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            console.warn('⚠️ WebSocket connection timeout (sync will work without real-time updates)');
            if (this.socket) {
              this.socket.disconnect();
            }
            resolve(false);
          }
        }, 3000);
      });

    } catch (error) {
      console.warn('⚠️ Failed to initialize WebSocket client (continuing without real-time updates):', error);
      return false;
    }
  }

  /**
   * Setup client-side event handlers
   */
  private setupClientEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.connected = true;
      this.reconnectAttempts = 0;
      this.emit('connection_status_change', { connected: true });
    });

    this.socket.on('disconnect', (reason: string) => {
      this.connected = false;
      this.subscribedToSync = false;
      console.log(`📱 Disconnected from WebSocket server: ${reason}`);
      this.emit('connection_status_change', { connected: false, reason });
      
      // Auto-reconnect logic
      if (reason !== 'io client disconnect' && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.attemptReconnect();
      }
    });

    // Sync progress updates
    this.socket.on(WS_EVENTS.SYNC_PROGRESS, (progress: any) => {
      this.emit('sync_progress', progress);
    });

    // Sync status updates
    this.socket.on(WS_EVENTS.SYNC_STATUS_UPDATE, (status: any) => {
      this.emit('sync_status_update', status);
    });

    // Connection status updates
    this.socket.on(WS_EVENTS.CONNECTION_STATUS, (status: ConnectionStatus) => {
      this.subscribedToSync = status.subscribedToSync;
      this.emit('connection_status', status);
    });

    // Error messages
    this.socket.on(WS_EVENTS.ERROR, (error: any) => {
      this.emit('error', error);
    });
  }

  /**
   * Attempt reconnection with exponential backoff
   */
  private attemptReconnect(): void {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`🔄 Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
    
    setTimeout(() => {
      if (this.socket && !this.connected) {
        this.socket.connect();
      }
    }, delay);
  }

  /**
   * Subscribe to sync progress updates
   */
  subscribeToSync(): void {
    if (this.socket && this.connected) {
      this.socket.emit(WS_EVENTS.SUBSCRIBE_SYNC);
      console.log('🔔 Subscribed to sync progress');
    }
  }

  /**
   * Unsubscribe from sync progress updates
   */
  unsubscribeFromSync(): void {
    if (this.socket && this.connected) {
      this.socket.emit(WS_EVENTS.UNSUBSCRIBE_SYNC);
      console.log('🔕 Unsubscribed from sync progress');
    }
  }

  /**
   * Request current sync status
   */
  requestSyncStatus(): void {
    if (this.socket && this.connected) {
      this.socket.emit(WS_EVENTS.REQUEST_SYNC_STATUS);
    }
  }

  /**
   * Add event listener
   */
  on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  /**
   * Remove event listener
   */
  off(event: string, callback: Function): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      const index = eventListeners.indexOf(callback);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    }
  }

  /**
   * Emit event to listeners
   */
  private emit(event: string, data: any): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`❌ Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Check connection status
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Check if subscribed to sync
   */
  isSubscribedToSync(): boolean {
    return this.subscribedToSync;
  }

  /**
   * Disconnect from server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      this.subscribedToSync = false;
    }
  }
}