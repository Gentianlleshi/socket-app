const { Server } = require('socket.io');
const http = require('http');
const https = require('https');
const fs = require('fs');

// Setup environment variables
const setupSocketEnv = () => {
  if (!process.env.SOCKET_PORT) {
    process.env.SOCKET_PORT = '3001';
  }
  if (!process.env.NEXTAUTH_URL) {
    process.env.NEXTAUTH_URL = 'https://main.d2ugy4lzh9knjp.amplifyapp.com';
  }
};

setupSocketEnv();

// Create HTTPS server with SSL certificates
let server;
try {
  // Try to load SSL certificates
  const privateKey = fs.readFileSync('/home/ubuntu/ssl/privkey.pem', 'utf8');
  const certificate = fs.readFileSync('/home/ubuntu/ssl/fullchain.pem', 'utf8');
  
  const credentials = { key: privateKey, cert: certificate };
  server = https.createServer(credentials);
  console.log('🔒 HTTPS server created with SSL certificates');
} catch (error) {
  // Fallback to HTTP if certificates not found
  console.log('⚠️  SSL certificates not found, using HTTP server');
  server = http.createServer();
}
const io = new Server(server, {
  cors: {
    origin: [
      "https://main.d2ugy4lzh9knjp.amplifyapp.com",
      "http://main.d2ugy4lzh9knjp.amplifyapp.com",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://3.66.189.145"
    ],
    methods: ["GET", "POST"],
    credentials: true,
    allowedHeaders: ["*"]
  },
  allowEIO3: true
});

// Add a separate HTTP server for API routes to emit events
const apiServer = http.createServer();
const API_PORT = parseInt(process.env.SOCKET_PORT || '3001') + 1; // Use port 3002

apiServer.on('request', (req, res) => {
  if (req.method === 'POST' && req.url === '/emit') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        const { event, data } = JSON.parse(body);
        
        // Emit the event to the appropriate rooms
        switch (event) {
          case 'order_status_changed':
            const { orderId, businessId, newStatus, oldStatus, tableId, orderData } = data;
            
            // Emit to business room
            io.to(`business_${businessId}`).emit('order_status_changed', {
              orderId,
              newStatus,
              oldStatus,
              tableId,
              orderData,
              timestamp: new Date().toISOString()
            });

            // Emit to specific table room if available
            if (tableId) {
              io.to(`table_${tableId}`).emit('table_order_update', {
                orderId,
                newStatus,
                oldStatus,
                orderData,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'order_created':
            const { orderId: newOrderId, businessId: newBusinessId, tableId: newTableId, orderData: newOrderData } = data;
            
            // Emit to business room
            io.to(`business_${newBusinessId}`).emit('order_created', {
              orderId: newOrderId,
              tableId: newTableId,
              orderData: newOrderData,
              timestamp: new Date().toISOString()
            });

            // Emit to specific table room if available
            if (newTableId) {
              io.to(`table_${newTableId}`).emit('table_new_order', {
                orderId: newOrderId,
                orderData: newOrderData,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'notification':
            const { userId, businessId: notifBusinessId, notification } = data;
            
            // Emit to specific user
            io.to(`user_${userId}`).emit('new_notification', {
              notification,
              timestamp: new Date().toISOString()
            });

            // Also emit to business room for admin notifications
            if (notification.type === 'subscription_payment' || notification.type === 'cash_orders_payment') {
              io.to(`business_${notifBusinessId}`).emit('admin_notification', {
                notification,
                timestamp: new Date().toISOString()
              });
            }
            break;

          default:
        }
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (error) {
        console.error('API server: Error processing emit request:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Failed to process request' }));
      }
    });
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

// Start the API server
apiServer.listen(API_PORT, () => {
  console.log(`API server running on port ${API_PORT}`);
});

// Store connected users and their roles
const connectedUsers = new Map();

// Socket.IO event handlers
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Handle authentication
  socket.on('authenticate', (data) => {
    const { userId, businessId, role } = data;
    
    if (!userId || !businessId || !role) {
      socket.emit('auth_error', { message: 'Missing authentication data' });
      return;
    }

    // Store user info
    connectedUsers.set(socket.id, { userId, businessId, role });
    
    // Join role-based rooms
    socket.join(`business_${businessId}`);
    socket.join(`role_${role.toLowerCase()}`);
    socket.join(`user_${userId}`);

    socket.emit('authenticated', { 
      message: 'Successfully authenticated',
      userId,
      businessId,
      role
    });
  });

  // Handle joining table rooms
  socket.on('join_table', (data) => {
    const { tableId } = data;
    socket.join(`table_${tableId}`);
  });

  // Handle leaving table rooms
  socket.on('leave_table', (data) => {
    const { tableId } = data;
    socket.leave(`table_${tableId}`);
  });

  // Handle disconnect
  socket.on('disconnect', (reason) => {
    const userInfo = connectedUsers.get(socket.id);
    if (userInfo) {
      connectedUsers.delete(socket.id);
    }
  });

  // Handle errors
  socket.on('error', (error) => {
    console.error(`Socket error:`, error);
  });
});

io.engine.on('connection_error', (err) => {
  console.error('Connection error:', err.message);
});

const PORT = process.env.SOCKET_PORT || 3001;

server.listen(PORT, () => {
  const protocol = server instanceof https.Server ? 'HTTPS' : 'HTTP';
  console.log(`🔌 Socket.IO server running on ${protocol} port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  server.close(() => {
  });
});

process.on('SIGINT', () => {
  server.close(() => {
  });
});

module.exports = { io, server, apiServer };