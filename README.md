# TipTop Socket.IO Server

This is the Socket.IO server for TipTop's real-time features.

## Features

- Real-time order status updates
- New order notifications  
- User notifications
- Table-specific updates
- Role-based room management

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set environment variables:**
   ```bash
   export NODE_ENV=production
   export SOCKET_PORT=3001
   export NEXTAUTH_URL=https://main.d2ugy4lzh9knjp.amplifyapp.com
   ```

3. **Start server:**
   ```bash
   npm start
   ```

## Deployment to EC2

1. **Clone repository:**
   ```bash
   git clone git@github.com:Gentianlleshi/socket-app.git
   cd socket-app
   ```

2. **Run deployment script:**
   ```bash
   chmod +x deploy-ec2.sh
   ./deploy-ec2.sh
   ```

## PM2 Commands

- `npm run pm2:start` - Start server with PM2
- `npm run pm2:stop` - Stop server
- `npm run pm2:restart` - Restart server
- `npm run pm2:logs` - View logs

## Environment Variables

- `NODE_ENV`: production
- `SOCKET_PORT`: 3001
- `NEXTAUTH_URL`: Your Amplify app URL

## Architecture

This server handles:
- WebSocket connections from the main TipTop app
- Real-time event emission
- Room-based messaging (business, role, user, table)
- API endpoints for event emission from server actions