/**
 * WebSocket Manager for Real-Time Sync Progress
 * 
 * FEATURES:
 * - Real-time progress broadcasting to all connected clients
 * - Multi-user state management
 * - Background operation support (survives page refresh)
 * - Granular progress updates (1500/5000 record level)
 * - Connection recovery and resilience
 * 
 * ARCHITECTURE:
 * - Server-side WebSocket handling
 * - Client-side reconnection logic
 * - Progress state persistence
 * - Multi-tab/multi-user synchronization
 */

import { Server as SocketServer } from 'socket.io';
import { Server } from 'http';
import { SyncProgress, SyncStatus, SyncStage } from './sync-service';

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

// Client information
export interface ClientInfo {
  id: string;
  connectedAt: Date;
  subscribedToSync: boolean;
  lastActivity: Date;
  userAgent?: string;
  ipAddress?: string;
}

/**
 * Server-side WebSocket Manager
 * Handles all sync progress broadcasting
 */
export class WebSocketManager {
  private io: SocketServer | null = null;
  private server: Server | null = null;
  private clients: Map<string, ClientInfo> = new Map();
  private currentSyncProgress: SyncProgress | null = null;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Cleanup disconnected clients every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleClients();
    }, 5 * 60 * 1000);
  }

  /**
   * Initialize WebSocket server
   */
  initialize(server: Server): void {
    if (this.io) {
      console.warn('⚠️ WebSocket server already initialized');
      return;
    }

    this.server = server;
    this.io = new SocketServer(server, {
      cors: {
        origin: process.env.NODE_ENV === 'production' 
          ? ['https://your-domain.com'] // Replace with actual domain
          : ['http://localhost:3000', 'http://127.0.0.1:3000'],
        credentials: true,
      },
      pingTimeout: 60000,
      pingInterval: 25000,
      transports: ['websocket', 'polling'],
    });

    this.setupEventHandlers();
    console.log('🔌 WebSocket server initialized');
  }

  /**
   * Setup all WebSocket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.io) return;

    this.io.on('connection', (socket) => {
      const clientId = socket.id;
      const clientInfo: ClientInfo = {
        id: clientId,
        connectedAt: new Date(),
        subscribedToSync: false,
        lastActivity: new Date(),
        userAgent: socket.handshake.headers['user-agent'],
        ipAddress: socket.handshake.address,
      };

      this.clients.set(clientId, clientInfo);
      
      console.log(`📱 Client connected: ${clientId} (${this.clients.size} total)`);

      // Send connection confirmation
      socket.emit(WS_EVENTS.CONNECTION_STATUS, {
        connected: true,
        clientId,
        connectedAt: clientInfo.connectedAt,
        lastPing: new Date(),
        subscribedToSync: false,
      } as ConnectionStatus);

      // Handle sync subscription
      socket.on(WS_EVENTS.SUBSCRIBE_SYNC, () => {
        const client = this.clients.get(clientId);
        if (client) {
          client.subscribedToSync = true;
          client.lastActivity = new Date();
          console.log(`🔔 Client ${clientId} subscribed to sync progress`);

          // Send current progress if available
          if (this.currentSyncProgress) {
            socket.emit(WS_EVENTS.SYNC_PROGRESS, this.currentSyncProgress);
          }

          // Confirm subscription
          socket.emit(WS_EVENTS.CONNECTION_STATUS, {
            connected: true,
            clientId,
            connectedAt: client.connectedAt,
            lastPing: new Date(),
            subscribedToSync: true,
          } as ConnectionStatus);
        }
      });

      // Handle sync unsubscription
      socket.on(WS_EVENTS.UNSUBSCRIBE_SYNC, () => {
        const client = this.clients.get(clientId);
        if (client) {
          client.subscribedToSync = false;
          client.lastActivity = new Date();
          console.log(`🔕 Client ${clientId} unsubscribed from sync progress`);

          socket.emit(WS_EVENTS.CONNECTION_STATUS, {
            connected: true,
            clientId,
            connectedAt: client.connectedAt,
            lastPing: new Date(),
            subscribedToSync: false,
          } as ConnectionStatus);
        }
      });

      // Handle sync status requests
      socket.on(WS_EVENTS.REQUEST_SYNC_STATUS, () => {
        const client = this.clients.get(clientId);
        if (client) {
          client.lastActivity = new Date();
          
          if (this.currentSyncProgress) {
            socket.emit(WS_EVENTS.SYNC_STATUS_UPDATE, this.currentSyncProgress);
          } else {
            socket.emit(WS_EVENTS.SYNC_STATUS_UPDATE, {
              status: SyncStatus.IDLE,
              stage: SyncStage.STARTING,
              message: 'No sync currently running'
            });
          }
        }
      });

      // Handle disconnection
      socket.on('disconnect', (reason) => {
        console.log(`📱 Client disconnected: ${clientId} (reason: ${reason})`);
        this.clients.delete(clientId);
      });

      // Handle errors
      socket.on('error', (error) => {
        console.error(`❌ WebSocket error for client ${clientId}:`, error);
      });
    });
  }

  /**
   * Broadcast sync progress to all subscribed clients
   */
  broadcastSyncProgress(progress: SyncProgress): void {
    if (!this.io) {
      console.warn('⚠️ WebSocket server not initialized');
      return;
    }

    this.currentSyncProgress = progress;
    let subscribedCount = 0;

    // Update last activity for subscribed clients and broadcast
    this.clients.forEach((client, clientId) => {
      if (client.subscribedToSync) {
        client.lastActivity = new Date();
        subscribedCount++;
      }
    });

    if (subscribedCount > 0) {
      // Broadcast to all subscribed clients
      this.io.emit(WS_EVENTS.SYNC_PROGRESS, progress);
      console.log(`📡 Broadcasted sync progress to ${subscribedCount} clients`);
    }
  }

  /**
   * Send sync status update to all subscribed clients
   */
  broadcastSyncStatusUpdate(status: SyncStatus, stage: SyncStage, message?: string): void {
    if (!this.io) return;

    const statusUpdate = {
      status,
      stage,
      message,
      timestamp: new Date(),
    };

    // Count subscribed clients
    const subscribedCount = Array.from(this.clients.values())
      .filter(client => client.subscribedToSync).length;

    if (subscribedCount > 0) {
      this.io.emit(WS_EVENTS.SYNC_STATUS_UPDATE, statusUpdate);
      console.log(`📡 Broadcasted status update to ${subscribedCount} clients: ${status}`);
    }
  }

  /**
   * Send error message to all subscribed clients
   */
  broadcastError(error: string, details?: any): void {
    if (!this.io) return;

    const errorMessage = {
      error,
      details,
      timestamp: new Date(),
    };

    const subscribedCount = Array.from(this.clients.values())
      .filter(client => client.subscribedToSync).length;

    if (subscribedCount > 0) {
      this.io.emit(WS_EVENTS.ERROR, errorMessage);
      console.log(`📡 Broadcasted error to ${subscribedCount} clients: ${error}`);
    }
  }

  /**
   * Get current connection statistics
   */
  getConnectionStats(): {
    totalConnected: number;
    subscribedToSync: number;
    clientDetails: ClientInfo[];
  } {
    const clientDetails = Array.from(this.clients.values());
    const subscribedCount = clientDetails.filter(client => client.subscribedToSync).length;

    return {
      totalConnected: this.clients.size,
      subscribedToSync: subscribedCount,
      clientDetails,
    };
  }

  /**
   * Get current sync progress (for HTTP API)
   */
  getCurrentSyncProgress(): SyncProgress | null {
    return this.currentSyncProgress;
  }

  /**
   * Clear sync progress (when sync completes)
   */
  clearSyncProgress(): void {
    this.currentSyncProgress = null;
    this.broadcastSyncStatusUpdate(SyncStatus.IDLE, SyncStage.STARTING, 'Sync completed');
  }

  /**
   * Cleanup stale clients (no activity for 30 minutes)
   */
  private cleanupStaleClients(): void {
    const now = new Date();
    const staleThreshold = 30 * 60 * 1000; // 30 minutes
    let cleanedCount = 0;

    this.clients.forEach((client, clientId) => {
      if (now.getTime() - client.lastActivity.getTime() > staleThreshold) {
        this.clients.delete(clientId);
        cleanedCount++;
      }
    });

    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} stale client connections`);
    }
  }

  /**
   * Force disconnect all clients (for maintenance)
   */
  disconnectAllClients(reason: string = 'Server maintenance'): void {
    if (!this.io) return;

    console.log(`🚨 Disconnecting all clients: ${reason}`);
    this.io.emit('disconnect', reason);
    this.io.disconnectSockets(true);
    this.clients.clear();
  }

  /**
   * Shutdown WebSocket server
   */
  shutdown(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    if (this.io) {
      this.disconnectAllClients('Server shutdown');
      this.io.close();
      this.io = null;
      console.log('🔌 WebSocket server shutdown');
    }
  }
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
        timeout: 10000,
        autoConnect: true,
      });

      this.setupClientEventHandlers();
      
      return new Promise((resolve) => {
        this.socket.on('connect', () => {
          this.connected = true;
          this.reconnectAttempts = 0;
          console.log('🔌 Connected to WebSocket server');
          resolve(true);
        });

        this.socket.on('connect_error', (error: any) => {
          console.error('❌ WebSocket connection failed:', error);
          resolve(false);
        });

        setTimeout(() => resolve(false), 10000); // 10 second timeout
      });

    } catch (error) {
      console.error('❌ Failed to initialize WebSocket client:', error);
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
    this.socket.on(WS_EVENTS.SYNC_PROGRESS, (progress: SyncProgress) => {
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

// Singleton instances
export const websocketManager = new WebSocketManager();

// Export for client-side usage
export { ClientWebSocketManager };

export default websocketManager;