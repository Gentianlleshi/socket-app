const express = require("express");
const { Server } = require("socket.io");
const http = require("http");

// Setup environment variables
const setupSocketEnv = () => {
  if (!process.env.SOCKET_PORT) {
    process.env.SOCKET_PORT =
      process.env.NODE_ENV === "production" ? "8080" : "3001";
  }
  if (!process.env.NEXTAUTH_URL) {
    process.env.NEXTAUTH_URL = "https://tiptopsrl.com";
  }
};

setupSocketEnv();

// On Render, TLS is terminated at the edge. Use Express + single HTTP server bound to PORT.
const app = express();
app.get("/", (_req, res) => res.status(200).send("Socket server is running"));
app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
app.post("/emit", express.json(), (req, res) => {
  try {
    const { event, data } = req.body || {};
    if (!event) {
      return res.status(400).json({ error: "Missing event" });
    }
    switch (event) {
      case "order_status_changed": {
        const {
          orderId,
          businessId,
          newStatus,
          oldStatus,
          tableId,
          orderData,
        } = data || {};
        io.to(`business_${businessId}`).emit("order_status_changed", {
          orderId,
          newStatus,
          oldStatus,
          tableId,
          orderData,
          timestamp: new Date().toISOString(),
        });
        if (tableId) {
          io.to(`table_${tableId}`).emit("table_order_update", {
            orderId,
            newStatus,
            oldStatus,
            orderData,
            timestamp: new Date().toISOString(),
          });
        }
        break;
      }
      case "order_created": {
        const {
          orderId: newOrderId,
          businessId: newBusinessId,
          tableId: newTableId,
          orderData: newOrderData,
        } = data || {};
        io.to(`business_${newBusinessId}`).emit("order_created", {
          orderId: newOrderId,
          tableId: newTableId,
          orderData: newOrderData,
          timestamp: new Date().toISOString(),
        });
        if (newTableId) {
          io.to(`table_${newTableId}`).emit("table_new_order", {
            orderId: newOrderId,
            orderData: newOrderData,
            timestamp: new Date().toISOString(),
          });
        }
        break;
      }
      case "notification": {
        const {
          userId,
          businessId: notifBusinessId,
          notification,
        } = data || {};
        io.to(`user_${userId}`).emit("new_notification", {
          notification,
          timestamp: new Date().toISOString(),
        });
        if (
          notification &&
          (notification.type === "subscription_payment" ||
            notification.type === "cash_orders_payment")
        ) {
          io.to(`business_${notifBusinessId}`).emit("admin_notification", {
            notification,
            timestamp: new Date().toISOString(),
          });
        }
        break;
      }
      case "order_item_ready": {
        const {
          userId,
          businessId,
          orderId,
          orderProductId,
          tableId,
          tableName,
          itemName,
          categoryName,
          isCustomDailyMenu,
          menuType,
        } = data || {};

        const readyPayload = {
          orderId,
          orderProductId,
          businessId,
          tableId,
          tableName,
          itemName,
          categoryName,
          isCustomDailyMenu,
          menuType,
          timestamp: new Date().toISOString(),
        };

        // Emit to specific waiter user
        if (userId) {
          io.to(`user_${userId}`).emit("item_ready_notification", readyPayload);
        }

        // Also emit to business room for real-time order updates
        if (businessId) {
          io.to(`business_${businessId}`).emit("order_item_ready", readyPayload);
        }
        break;
      }
      case "order_item_sent_kitchen": {
        const {
          userId: kitchenUserId,
          businessId: kitchenBusinessId,
          orderId: kitchenOrderId,
          orderProductId: kitchenOrderProductId,
          tableId: kitchenTableId,
          tableName: kitchenTableName,
          itemName: kitchenItemName,
          categoryName: kitchenCategoryName,
          isCustomDailyMenu: kitchenIsCustomDailyMenu,
          menuType: kitchenMenuType,
        } = data || {};

        const payload = {
          orderId: kitchenOrderId,
          orderProductId: kitchenOrderProductId,
          businessId: kitchenBusinessId,
          tableId: kitchenTableId,
          tableName: kitchenTableName,
          itemName: kitchenItemName,
          categoryName: kitchenCategoryName,
          isCustomDailyMenu: kitchenIsCustomDailyMenu,
          menuType: kitchenMenuType,
          timestamp: new Date().toISOString(),
        };

        if (kitchenUserId) {
          io.to(`user_${kitchenUserId}`).emit("order_item_sent_kitchen", payload);
        }
        break;
      }
      case "order_line_updated": {
        const {
          orderId: lineOrderId,
          businessId: lineBusinessId,
          tableId: lineTableId,
          orderData: lineOrderData,
          kitchenUserIds,
        } = data || {};
        const linePayload = {
          orderId: lineOrderId,
          tableId: lineTableId,
          orderData: lineOrderData,
          newStatus:
            lineOrderData && typeof lineOrderData === "object"
              ? lineOrderData.status
              : undefined,
          timestamp: new Date().toISOString(),
        };
        if (lineBusinessId) {
          io.to(`business_${lineBusinessId}`).emit(
            "order_line_updated",
            linePayload
          );
        }
        if (Array.isArray(kitchenUserIds)) {
          kitchenUserIds.forEach((userId) => {
            io.to(`user_${userId}`).emit("order_line_updated", linePayload);
          });
        }
        break;
      }
      case "waiter_assistance_request": {
        const {
          businessId: assistanceBusinessId,
          tableId: assistanceTableId,
          tableName,
          requestType,
          requestTypeLabel,
          comment,
          timestamp: assistanceTimestamp,
          waiterIds,
        } = data || {};

        console.log(
          `[Socket Server] Received waiter_assistance_request for ${
            waiterIds?.length || 0
          } waiter(s)`
        );

        // Emit to specific waiter users if provided
        if (waiterIds && Array.isArray(waiterIds) && waiterIds.length > 0) {
          waiterIds.forEach((waiterId) => {
            const notificationData = {
              type: "waiter_assistance_request",
              title: "Richiesta Assistenza Cliente",
              message: `Richiesta assistenza da Tavolo ${tableName}: ${requestTypeLabel}${
                comment ? ` - ${comment}` : ""
              }`,
              priority: "high",
              businessId: assistanceBusinessId,
              userId: waiterId,
              data: {
                tableId: assistanceTableId,
                tableName,
                requestType,
                requestTypeLabel,
                comment: comment || null,
                timestamp: assistanceTimestamp || new Date().toISOString(),
              },
              messageData: {
                tableId: assistanceTableId,
                tableName,
                requestType,
                requestTypeLabel,
                comment: comment || null,
                timestamp: assistanceTimestamp || new Date().toISOString(),
              },
            };

            console.log(
              `[Socket Server] Emitting new_notification to user_${waiterId}`,
              notificationData
            );

            io.to(`user_${waiterId}`).emit("new_notification", {
              notification: notificationData,
              timestamp: assistanceTimestamp || new Date().toISOString(),
            });
          });
        } else {
          console.log(
            `[Socket Server] No waiterIds provided, skipping user-specific emissions`
          );
        }

        // Also emit to business room for awareness (but waiters should only see if they're in waiterIds)
        if (assistanceBusinessId) {
          io.to(`business_${assistanceBusinessId}`).emit(
            "waiter_assistance_request",
            {
              tableId: assistanceTableId,
              tableName,
              requestType,
              requestTypeLabel,
              comment: comment || null,
              timestamp: assistanceTimestamp || new Date().toISOString(),
              waiterIds: waiterIds || [],
            }
          );
        }
        break;
      }
      default:
        return res.status(400).json({ error: "Unknown event" });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("API /emit error:", err);
    return res.status(500).json({ error: "Failed to process request" });
  }
});

const server = http.createServer(app);

// Get allowed CORS origins from environment or use defaults
const getAllowedOrigins = () => {
  const origins = [];

  // Add origins from environment variable (comma-separated)
  if (process.env.SOCKET_CORS_ORIGINS) {
    origins.push(
      ...process.env.SOCKET_CORS_ORIGINS.split(",").map((origin) =>
        origin.trim()
      )
    );
  }

  // Add NEXTAUTH_URL if set
  if (process.env.NEXTAUTH_URL) {
    origins.push(process.env.NEXTAUTH_URL);
  }

  // Add NEXT_PUBLIC_SOCKET_URL if set (for frontend URL)
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    // Extract the origin from the socket URL if it's a full URL
    try {
      const url = new URL(process.env.NEXT_PUBLIC_SOCKET_URL);
      // This is the socket URL itself, but we want the frontend URL
      // So we'll use NEXTAUTH_URL instead
    } catch (e) {
      // Not a valid URL, skip
    }
  }

  // Add production defaults if in production
  if (process.env.NODE_ENV === "production") {
    // Keep existing production domains as fallbacks
    if (!origins.includes("https://tiptopsrl.com")) {
      origins.push("https://tiptopsrl.com");
    }
    if (!origins.includes("https://main.d3iaxloumjpn2v.amplifyapp.com")) {
      origins.push("https://main.d3iaxloumjpn2v.amplifyapp.com");
    }
  }

  // Always add localhost for development
  if (process.env.NODE_ENV !== "production") {
    origins.push("http://localhost:3000", "http://127.0.0.1:3000");
  }

  // Remove duplicates
  return [...new Set(origins)];
};

const io = new Server(server, {
  cors: {
    origin: getAllowedOrigins(),
    methods: ["GET", "POST"],
    credentials: true,
    allowedHeaders: ["*"],
  },
  allowEIO3: true,
  transports: ["websocket"],
  allowUpgrades: false,
});

// Store connected users and their roles
const connectedUsers = new Map();

// Socket.IO event handlers
io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Handle authentication
  socket.on("authenticate", (data) => {
    const { userId, businessId, role } = data;

    if (!userId || !businessId || !role) {
      socket.emit("auth_error", { message: "Missing authentication data" });
      return;
    }

    // Store user info
    connectedUsers.set(socket.id, { userId, businessId, role });

    // Join role-based rooms
    socket.join(`business_${businessId}`);
    socket.join(`role_${role.toLowerCase()}`);
    socket.join(`user_${userId}`);

    socket.emit("authenticated", {
      message: "Successfully authenticated",
      userId,
      businessId,
      role,
    });
  });

  // Handle joining table rooms
  socket.on("join_table", (data) => {
    const { tableId } = data;
    socket.join(`table_${tableId}`);
  });

  // Handle leaving table rooms
  socket.on("leave_table", (data) => {
    const { tableId } = data;
    socket.leave(`table_${tableId}`);
  });

  // Handle disconnect
  socket.on("disconnect", (reason) => {
    const userInfo = connectedUsers.get(socket.id);
    if (userInfo) {
      connectedUsers.delete(socket.id);
    }
  });

  // Handle errors
  socket.on("error", (error) => {
    console.error(`Socket error:`, error);
  });
});

io.engine.on("connection_error", (err) => {
  console.error("Connection error:", err.message);
});

const PORT = process.env.PORT || process.env.SOCKET_PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🔌 Socket.IO server running on port ${PORT}`);
  console.log(`📡 CORS enabled for: ${getAllowedOrigins().join(", ")}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  server.close(() => {});
});

process.on("SIGINT", () => {
  server.close(() => {});
});

module.exports = { io, server };
