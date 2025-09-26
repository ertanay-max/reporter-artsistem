// WebSocket Server for Real-time Sync Updates
const { createServer } = require('http');
const { Server } = require('socket.io');

const PORT = 3001;

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:3002"],
    methods: ["GET", "POST"]
  }
});

console.log(`🔌 WebSocket Server starting on port ${PORT}...`);

// Track connected clients
let connectedClients = 0;
let syncSubscribers = new Set();

io.on('connection', (socket) => {
  connectedClients++;
  console.log(`✅ Client connected: ${socket.id} (Total: ${connectedClients})`);

  // Handle sync progress subscription
  socket.on('subscribe-sync-progress', () => {
    syncSubscribers.add(socket.id);
    console.log(`📊 Client ${socket.id} subscribed to sync progress`);
    
    // Send current status
    socket.emit('sync-status', {
      status: 'IDLE',
      message: 'WebSocket connected - ready for updates',
      timestamp: new Date().toISOString()
    });
  });

  // Handle sync progress updates (from API)
  socket.on('sync-progress-update', (data) => {
    console.log(`📈 Broadcasting sync progress:`, data);
    socket.broadcast.emit('sync-progress', data);
  });

  // Handle sync status updates
  socket.on('sync-status-update', (data) => {
    console.log(`📊 Broadcasting sync status:`, data);
    socket.broadcast.emit('sync-status', data);
  });

  // Handle client ping
  socket.on('ping', () => {
    socket.emit('pong', { timestamp: new Date().toISOString() });
  });

  // Handle disconnection
  socket.on('disconnect', (reason) => {
    connectedClients--;
    syncSubscribers.delete(socket.id);
    console.log(`❌ Client disconnected: ${socket.id} - ${reason} (Total: ${connectedClients})`);
  });
});

// Health check endpoint for monitoring
const healthCheck = () => {
  return {
    status: 'healthy',
    connectedClients,
    syncSubscribers: syncSubscribers.size,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  };
};

// Periodic health report
setInterval(() => {
  if (connectedClients > 0) {
    console.log(`💓 Health: ${connectedClients} clients, ${syncSubscribers.size} sync subscribers`);
  }
}, 30000);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 WebSocket Server shutting down...');
  io.close(() => {
    httpServer.close(() => {
      console.log('✅ WebSocket Server shutdown complete');
      process.exit(0);
    });
  });
});

httpServer.listen(PORT, () => {
  console.log(`🚀 WebSocket Server ready on ws://localhost:${PORT}`);
  console.log(`📊 Health endpoint: http://localhost:${PORT}/health`);
});

module.exports = { io, healthCheck };