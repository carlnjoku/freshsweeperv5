import { Platform } from 'react-native';
import { AppState } from 'react-native';

let ws = null;
let reconnectAttempts = 0;
const MAX_RECONNECT = 20;
let reconnectTimeout = null;
let messageHandlers = [];
let pendingMessages = [];
let currentUserId = null;
let currentToken = null;
let onConnectCallback = null;
let onDisconnectCallback = null;
let heartbeatInterval = null;
let isClosing = false;
let connectionStatus = 'disconnected';
let appStateSubscription = null;
let forcedClose = false;

// ============================================================
// SAFE SEND
//
// Always sends through the socket you pass in — never the
// mutable module-level `ws`. Guards against:
//  - socket is null / replaced
//  - socket is CLOSING or CLOSED
//  - ws.send throwing after close
// ============================================================

const safeSend = (socket, payload) => {
  if (!socket) return false;

  if (socket.readyState !== WebSocket.OPEN) {
    return false;
  }

  try {
    socket.send(
      typeof payload === 'string' ? payload : JSON.stringify(payload)
    );
    return true;
  } catch (err) {
    console.warn('⚠️ safeSend failed:', err?.message || err);
    return false;
  }
};

// ============================================================
// HEARTBEAT
// ============================================================

const startHeartbeat = () => {
  if (heartbeatInterval) clearInterval(heartbeatInterval);

  heartbeatInterval = setInterval(() => {
    if (
      ws &&
      ws.readyState === WebSocket.OPEN &&
      !isClosing &&
      connectionStatus === 'open'
    ) {
      console.log('💓 Sending ping');
      safeSend(ws, { type: 'ping' });
    }
  }, 25000);
};

const stopHeartbeat = () => {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
};

// ============================================================
// APP STATE
// ============================================================

const setupAppStateListener = () => {
  if (appStateSubscription) return;

  appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
    if (nextAppState === 'active' && currentUserId && !forcedClose) {
      console.log('📱 App came to foreground, checking WebSocket connection...');
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.log('🔄 Reconnecting WebSocket...');
        connectWebSocket(
          currentToken,
          currentUserId,
          onConnectCallback,
          onDisconnectCallback
        );
      }
    }
  });
};

const cleanupAppStateListener = () => {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
};

// ============================================================
// CONNECT
// ============================================================

export const connectWebSocket = (
  token,
  userId,
  onConnect = null,
  onDisconnect = null
) => {
  if (!userId) {
    console.error('❌ Cannot connect WebSocket: No user ID provided');
    return;
  }

  currentUserId = userId;
  currentToken = token;
  onConnectCallback = onConnect;
  onDisconnectCallback = onDisconnect;
  forcedClose = false;

  if (ws && ws.readyState === WebSocket.OPEN) {
    console.log('✅ WebSocket already open for user:', userId);
    if (onConnectCallback) onConnectCallback();
    return;
  }

  if (ws && ws.readyState === WebSocket.CONNECTING) {
    console.log('⏳ WebSocket connection already in progress');
    return;
  }

  if (ws) {
    try {
      ws.close();
    } catch (err) {
      console.error('Error closing existing WebSocket:', err);
    }
    ws = null;
  }

  const wsUrl = `wss://www.freshsweeper.com/ws/chat?debug_user_id=${userId}`;
  console.log(`🔌 Connecting WebSocket for user: ${userId}`);

  try {
    const socket = new WebSocket(wsUrl);
    ws = socket;

    isClosing = false;
    connectionStatus = 'connecting';

    socket.onopen = () => {
      // If we've already been replaced, don't clobber state.
      if (ws !== socket) {
        console.log('⚠️ Ignoring open event from an old WebSocket');
        return;
      }

      console.log('✅ WebSocket connected successfully');
      connectionStatus = 'open';
      reconnectAttempts = 0;

      if (reconnectTimeout) clearTimeout(reconnectTimeout);

      startHeartbeat();
      setupAppStateListener();

      if (pendingMessages.length > 0) {
        console.log(`📦 Sending ${pendingMessages.length} pending messages...`);
        const messagesToSend = [...pendingMessages];
        pendingMessages = [];
        for (const msg of messagesToSend) {
          setTimeout(() => {
            sendWebSocketMessage(
              msg.recipientId,
              msg.text,
              msg.conversationId,
              msg.image
            );
          }, 100);
        }
      }

      if (onConnectCallback) onConnectCallback();
    };

    socket.onmessage = (event) => {
      // Drop messages from sockets we've already replaced.
      if (ws !== socket) {
        return;
      }

      let data;
      try {
        data = JSON.parse(event.data);
      } catch (err) {
        console.error('WebSocket parse error:', err, event.data);
        return;
      }

      console.log('📨 Received:', JSON.stringify(data));

      if (data.type === 'ping') {
        // ⚠️ Reply on `socket` — NOT the module-level `ws`.
        // The module-level `ws` may already be null (during
        // disconnect) or a different socket (during reconnect).
        // safeSend() also verifies readyState === OPEN.
        safeSend(socket, { type: 'pong' });
        return;
      }

      if (data.type === 'pong') {
        return;
      }

      if (data.type === 'auth_success') {
        console.log('✅ Authentication successful');
        return;
      }

      if (data.type === 'error') {
        console.error('❌ Server error:', data.message);
        messageHandlers.forEach((handler) => {
          try {
            handler({ type: 'error', message: data.message });
          } catch (err) {
            console.error('Error in error handler:', err);
          }
        });
        return;
      }

      if (data.conversation_id || data.message) {
        console.log('💬 Processing message:', data);
      }

      messageHandlers.forEach((handler) => {
        try {
          handler(data);
        } catch (err) {
          console.error('Error in message handler:', err);
        }
      });
    };

    socket.onerror = (error) => {
      console.error('❌ WebSocket error:', error);
      connectionStatus = 'error';
    };

    socket.onclose = (event) => {
      // Ignore close events from stale sockets.
      if (ws !== socket) {
        console.log('⚠️ Ignoring close event from an old WebSocket');
        return;
      }

      console.log(
        `🔌 WebSocket closed: ${event.code} - ${event.reason || 'No reason'}`
      );

      connectionStatus = 'closed';
      stopHeartbeat();

      if (onDisconnectCallback && !forcedClose) onDisconnectCallback();

      if (
        !forcedClose &&
        reconnectAttempts < MAX_RECONNECT &&
        currentUserId
      ) {
        const delay = Math.min(
          30000,
          1000 * Math.pow(1.5, reconnectAttempts)
        );

        console.log(
          `🔄 Reconnecting in ${delay}ms (attempt ${
            reconnectAttempts + 1
          }/${MAX_RECONNECT})...`
        );

        if (reconnectTimeout) clearTimeout(reconnectTimeout);

        reconnectTimeout = setTimeout(() => {
          reconnectAttempts++;
          connectWebSocket(
            currentToken,
            currentUserId,
            onConnectCallback,
            onDisconnectCallback
          );
        }, delay);
      } else if (!forcedClose) {
        console.log('❌ Max reconnection attempts reached, will retry on app focus');
        reconnectAttempts = 0;
      }
    };
  } catch (error) {
    console.error('Error creating WebSocket:', error);
    connectionStatus = 'error';
  }
};

// ============================================================
// DISCONNECT
// ============================================================

export const disconnectWebSocket = () => {
  console.log('🔌 Disconnecting WebSocket...');

  forcedClose = true;
  isClosing = true;
  connectionStatus = 'closing';

  stopHeartbeat();
  cleanupAppStateListener();

  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }

  if (ws) {
    try {
      ws.close(1000, 'Normal closure');
    } catch (err) {
      console.error('Error closing WebSocket:', err);
    }
    ws = null;
  }

  currentUserId = null;
  currentToken = null;
  onConnectCallback = null;
  onDisconnectCallback = null;
  connectionStatus = 'disconnected';
  reconnectAttempts = 0;

  console.log('✅ WebSocket disconnected');
};

// ============================================================
// SEND MESSAGE
// ============================================================

export const sendWebSocketMessage = (
  recipientId,
  text,
  conversationId = null,
  image = null
) => {
  console.log('📤 Sending message:', {
    recipientId,
    text: text?.substring(0, 50),
    conversationId,
    hasImage: !!image,
    wsState: ws?.readyState,
    connectionStatus,
    currentUserId,
  });

  if (!currentUserId) {
    console.error('❌ Cannot send: No user ID');
    return false;
  }

  if (!recipientId) {
    console.error('❌ Cannot send: No recipient ID');
    return false;
  }

  if (!conversationId) {
    console.error('❌ Cannot send: No conversation ID');
    return false;
  }

  const message = {
    to: recipientId,
    text: text || '',
    conversation_id: conversationId,
  };

  if (image) {
    message.image = image;
  }

  if (
    ws &&
    ws.readyState === WebSocket.OPEN &&
    connectionStatus === 'open'
  ) {
    if (safeSend(ws, message)) {
      console.log('✅ Message sent successfully');
      return true;
    }

    console.error('❌ Error sending message, queueing');
    pendingMessages.push({ recipientId, text, conversationId, image });
    return false;
  }

  console.warn(
    `⚠️ WebSocket not open (state: ${ws?.readyState}), queueing message`
  );
  pendingMessages.push({ recipientId, text, conversationId, image });

  if (
    connectionStatus !== 'connecting' &&
    (!ws || ws.readyState !== WebSocket.CONNECTING) &&
    currentUserId &&
    !forcedClose
  ) {
    console.log('🔄 Attempting immediate reconnect...');
    connectWebSocket(
      currentToken,
      currentUserId,
      onConnectCallback,
      onDisconnectCallback
    );
  }

  return false;
};

// ============================================================
// HANDLERS
// ============================================================

export const addMessageHandler = (handler) => {
  if (typeof handler !== 'function') return;

  if (messageHandlers.includes(handler)) {
    console.log('⚠️ Message handler already registered');
    return;
  }

  messageHandlers.push(handler);

  console.log(
    `➕ Message handler added (total: ${messageHandlers.length})`
  );
};

export const removeMessageHandler = (handler) => {
  const initialLength = messageHandlers.length;

  messageHandlers = messageHandlers.filter(
    (existingHandler) => existingHandler !== handler
  );

  console.log(
    `➖ Message handler removed (${
      initialLength - messageHandlers.length
    } removed, ${messageHandlers.length} remaining)`
  );
};

// ============================================================
// STATE / UTILS
// ============================================================

export const isWebSocketConnected = () => {
  return ws && ws.readyState === WebSocket.OPEN && connectionStatus === 'open';
};

export const getConnectionStatus = () => connectionStatus;

export const clearPendingMessages = () => {
  const count = pendingMessages.length;
  pendingMessages = [];
  console.log(`🧹 Cleared ${count} pending messages`);
  return count;
};

export const getConnectionStats = () => ({
  isConnected: isWebSocketConnected(),
  status: connectionStatus,
  readyState: ws?.readyState,
  pendingMessages: pendingMessages.length,
  reconnectAttempts,
  handlersCount: messageHandlers.length,
  currentUserId,
});

export const sendRawWebSocketMessage = (message) => {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    console.warn('⚠️ Cannot send raw message: WebSocket not open');
    return false;
  }

  if (safeSend(ws, message)) {
    console.log('✅ Raw message sent:', message);
    return true;
  }

  console.error('Error sending raw message');
  return false;
};



// import { Platform } from 'react-native';
// import { AppState } from 'react-native';

// let ws = null;
// let reconnectAttempts = 0;
// const MAX_RECONNECT = 20;
// let reconnectTimeout = null;
// let messageHandlers = [];
// let pendingMessages = [];
// let currentUserId = null;
// let currentToken = null;
// let onConnectCallback = null;
// let onDisconnectCallback = null;
// let heartbeatInterval = null;
// let isClosing = false;
// let connectionStatus = 'disconnected';
// let appStateSubscription = null;
// let forcedClose = false;

// const startHeartbeat = () => {
//   if (heartbeatInterval) clearInterval(heartbeatInterval);
//   heartbeatInterval = setInterval(() => {
//     if (ws && ws.readyState === WebSocket.OPEN && !isClosing && connectionStatus === 'open') {
//       console.log('💓 Sending ping');
//       try {
//         ws.send(JSON.stringify({ type: 'ping' }));
//       } catch (err) {
//         console.error('Error sending ping:', err);
//       }
//     }
//   }, 25000);
// };

// const stopHeartbeat = () => {
//   if (heartbeatInterval) {
//     clearInterval(heartbeatInterval);
//     heartbeatInterval = null;
//   }
// };

// // Handle app state changes
// const setupAppStateListener = () => {
//   if (appStateSubscription) return;
  
//   appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
//     if (nextAppState === 'active' && currentUserId && !forcedClose) {
//       console.log('📱 App came to foreground, checking WebSocket connection...');
//       if (!ws || ws.readyState !== WebSocket.OPEN) {
//         console.log('🔄 Reconnecting WebSocket...');
//         connectWebSocket(currentToken, currentUserId, onConnectCallback, onDisconnectCallback);
//       }
//     }
//   });
// };

// const cleanupAppStateListener = () => {
//   if (appStateSubscription) {
//     appStateSubscription.remove();
//     appStateSubscription = null;
//   }
// };

// export const connectWebSocket = (token, userId, onConnect = null, onDisconnect = null) => {
//   if (!userId) {
//     console.error('❌ Cannot connect WebSocket: No user ID provided');
//     return;
//   }
  
//   currentUserId = userId;
//   currentToken = token;
//   onConnectCallback = onConnect;
//   onDisconnectCallback = onDisconnect;
//   forcedClose = false;
  
//   // Check if already connected
//   if (ws && ws.readyState === WebSocket.OPEN) {
//     console.log('✅ WebSocket already open for user:', userId);
//     if (onConnectCallback) onConnectCallback();
//     return;
//   }
  
//   // Check if connection is in progress
//   if (ws && ws.readyState === WebSocket.CONNECTING) {
//     console.log('⏳ WebSocket connection already in progress');
//     return;
//   }
  
//   // Close existing connection
//   if (ws) {
//     try {
//       ws.close();
//     } catch (err) {
//       console.error('Error closing existing WebSocket:', err);
//     }
//     ws = null;
//   }

//   // Connect with debug_user_id
//   const wsUrl = `wss://www.freshsweeper.com/ws/chat?debug_user_id=${userId}`;
//   console.log(`🔌 Connecting WebSocket for user: ${userId}`);

//   try {
//     // ws = new WebSocket(wsUrl);

//     const socket = new WebSocket(wsUrl);
//     ws = socket;

//     isClosing = false;
//     connectionStatus = 'connecting';

//     ws.onopen = () => {
//       console.log('✅ WebSocket connected successfully');
//       connectionStatus = 'open';
//       reconnectAttempts = 0;
//       if (reconnectTimeout) clearTimeout(reconnectTimeout);
//       startHeartbeat();
//       setupAppStateListener();
      
//       // Send authentication
//       // const authMessage = {
//       //   type: 'auth',
//       //   user_id: currentUserId
//       // };
//       // try {
//       //   ws.send(JSON.stringify(authMessage));
//       //   console.log('🔐 Authentication sent');
//       // } catch (err) {
//       //   console.error('Error sending auth:', err);
//       // }
      
//       // Send any pending messages
//       if (pendingMessages.length > 0) {
//         console.log(`📦 Sending ${pendingMessages.length} pending messages...`);
//         const messagesToSend = [...pendingMessages];
//         pendingMessages = [];
//         for (const msg of messagesToSend) {
//           setTimeout(() => {
//             sendWebSocketMessage(msg.recipientId, msg.text, msg.conversationId, msg.image);
//           }, 100);
//         }
//       }
      
//       if (onConnectCallback) onConnectCallback();
//     };

//     ws.onmessage = (event) => {
//       try {
//         const data = JSON.parse(event.data);
//         console.log('📨 Received:', JSON.stringify(data));
        
//         // Handle different message types
//         if (data.type === 'ping') {
//           try {
//             ws.send(JSON.stringify({ type: 'pong' }));
//           } catch (err) {
//             console.error('Error sending pong:', err);
//           }
//           return;
//         }
//         if (data.type === 'pong') {
//           return;
//         }
//         if (data.type === 'auth_success') {
//           console.log('✅ Authentication successful');
//           return;
//         }
//         if (data.type === 'error') {
//           console.error('❌ Server error:', data.message);
//           // Broadcast error to handlers
//           messageHandlers.forEach(handler => {
//             try {
//               handler({ type: 'error', message: data.message });
//             } catch (err) {
//               console.error('Error in error handler:', err);
//             }
//           });
//           return;
//         }
        
//         // Handle regular messages
//         if (data.conversation_id || data.message) {
//           console.log('💬 Processing message:', data);
//         }
        
//         // Notify all handlers
//         messageHandlers.forEach(handler => {
//           try {
//             handler(data);
//           } catch (err) {
//             console.error('Error in message handler:', err);
//           }
//         });
        
//       } catch (err) {
//         console.error('WebSocket parse error:', err, event.data);
//       }
//     };

//     ws.onerror = (error) => {
//       console.error('❌ WebSocket error:', error);
//       connectionStatus = 'error';
//       // Don't disconnect on error, let onclose handle it
//     };

//     ws.onclose = (event) => {

//       // Ignore events from an old or replaced WebSocket.
//       if (ws !== socket) {
//         console.log('⚠️ Ignoring close event from an old WebSocket');
//         return;
//       }
//       console.log(`🔌 WebSocket closed: ${event.code} - ${event.reason || 'No reason'}`);
//       connectionStatus = 'closed';
//       stopHeartbeat();
      
//       if (onDisconnectCallback && !forcedClose) onDisconnectCallback();
      
//       // Attempt to reconnect if not manually closed
//       if (!forcedClose && reconnectAttempts < MAX_RECONNECT && currentUserId) {
//         const delay = Math.min(30000, 1000 * Math.pow(1.5, reconnectAttempts));
//         console.log(`🔄 Reconnecting in ${delay}ms (attempt ${reconnectAttempts + 1}/${MAX_RECONNECT})...`);
        
//         if (reconnectTimeout) clearTimeout(reconnectTimeout);
//         reconnectTimeout = setTimeout(() => {
//           reconnectAttempts++;
//           connectWebSocket(currentToken, currentUserId, onConnectCallback, onDisconnectCallback);
//         }, delay);
//       } else if (!forcedClose) {
//         console.log('❌ Max reconnection attempts reached, will retry on app focus');
//         reconnectAttempts = 0;
//       }
//     };
//   } catch (error) {
//     console.error('Error creating WebSocket:', error);
//     connectionStatus = 'error';
//   }
// };

// export const disconnectWebSocket = () => {
//   console.log('🔌 Disconnecting WebSocket...');
//   forcedClose = true;
//   isClosing = true;
//   connectionStatus = 'closing';
//   stopHeartbeat();
//   cleanupAppStateListener();
  
//   if (reconnectTimeout) {
//     clearTimeout(reconnectTimeout);
//     reconnectTimeout = null;
//   }
  
//   if (ws) {
//     try {
//       ws.close(1000, 'Normal closure');
//     } catch (err) {
//       console.error('Error closing WebSocket:', err);
//     }
//     ws = null;
//   }
  
//   currentUserId = null;
//   currentToken = null;
//   onConnectCallback = null;
//   onDisconnectCallback = null;
//   connectionStatus = 'disconnected';
//   reconnectAttempts = 0;
//   console.log('✅ WebSocket disconnected');
// };

// export const sendWebSocketMessage = (recipientId, text, conversationId = null, image = null) => {
//   console.log('📤 Sending message:', { 
//     recipientId, 
//     text: text?.substring(0, 50), 
//     conversationId, 
//     hasImage: !!image,
//     wsState: ws?.readyState,
//     connectionStatus,
//     currentUserId
//   });
  
//   if (!currentUserId) {
//     console.error('❌ Cannot send: No user ID');
//     return false;
//   }
  
//   if (!recipientId) {
//     console.error('❌ Cannot send: No recipient ID');
//     return false;
//   }
  
//   if (!conversationId) {
//     console.error('❌ Cannot send: No conversation ID');
//     return false;
//   }
  
//   const message = {
//     to: recipientId,
//     text: text || '',
//     conversation_id: conversationId
//   };
  
//   if (image) {
//     message.image = image;
//   }
  
//   // Try to send immediately if connected
//   if (ws && ws.readyState === WebSocket.OPEN && connectionStatus === 'open') {
//     try {
//       const messageStr = JSON.stringify(message);
//       ws.send(messageStr);
//       console.log('✅ Message sent successfully');
//       return true;
//     } catch (error) {
//       console.error('❌ Error sending message:', error);
//       // Queue the message on error
//       pendingMessages.push({ recipientId, text, conversationId, image });
//       return false;
//     }
//   } else {
//     console.warn(`⚠️ WebSocket not open (state: ${ws?.readyState}), queueing message`);
//     pendingMessages.push({ recipientId, text, conversationId, image });
    
//     // Try to reconnect immediately
//     if (connectionStatus !== 'connecting' && (!ws || ws.readyState !== WebSocket.CONNECTING) && currentUserId && !forcedClose) {
//       console.log('🔄 Attempting immediate reconnect...');
//       connectWebSocket(currentToken, currentUserId, onConnectCallback, onDisconnectCallback);
//     }
//     return false;
//   }
// };

// // export const addMessageHandler = (handler) => {
// //   if (typeof handler === 'function') {
// //     messageHandlers.push(handler);
// //     console.log(`➕ Message handler added (total: ${messageHandlers.length})`);
// //   }
// // };

// // export const removeMessageHandler = (handler) => {
// //   const initialLength = messageHandlers.length;
// //   messageHandlers = messageHandlers.filter(h => h !== handler);
// //   console.log(`➖ Message handler removed (${initialLength - messageHandlers.length} removed, ${messageHandlers.length} remaining)`);
// // };

// export const addMessageHandler = (handler) => {
//   if (typeof handler !== 'function') return;

//   if (messageHandlers.includes(handler)) {
//       console.log('⚠️ Message handler already registered');
//       return;
//   }

//   messageHandlers.push(handler);

//   console.log(
//       `➕ Message handler added (total: ${messageHandlers.length})`
//   );
// };

// export const removeMessageHandler = (handler) => {
//   const initialLength = messageHandlers.length;

//   messageHandlers = messageHandlers.filter(
//       existingHandler => existingHandler !== handler
//   );

//   console.log(
//       `➖ Message handler removed (${initialLength - messageHandlers.length} removed, ${messageHandlers.length} remaining)`
//   );
// };

// export const isWebSocketConnected = () => {
//   return ws && ws.readyState === WebSocket.OPEN && connectionStatus === 'open';
// };

// export const getConnectionStatus = () => connectionStatus;

// export const clearPendingMessages = () => {
//   const count = pendingMessages.length;
//   pendingMessages = [];
//   console.log(`🧹 Cleared ${count} pending messages`);
//   return count;
// };

// export const getConnectionStats = () => ({
//   isConnected: isWebSocketConnected(),
//   status: connectionStatus,
//   readyState: ws?.readyState,
//   pendingMessages: pendingMessages.length,
//   reconnectAttempts,
//   handlersCount: messageHandlers.length,
//   currentUserId
// });

// export const sendRawWebSocketMessage = (message) => {
//   if (!ws || ws.readyState !== WebSocket.OPEN) {
//     console.warn('⚠️ Cannot send raw message: WebSocket not open');
//     return false;
//   }
  
//   try {
//     const messageStr = JSON.stringify(message);
//     ws.send(messageStr);
//     console.log('✅ Raw message sent:', message);
//     return true;
//   } catch (error) {
//     console.error('Error sending raw message:', error);
//     return false;
//   }
// };