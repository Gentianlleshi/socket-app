#!/bin/bash

# TipTop Socket.IO Server Deployment Script for EC2
# Run this script on your EC2 instance

echo "🚀 Starting TipTop Socket.IO Server Deployment..."

# Update system
echo "📦 Updating system packages..."
sudo apt update

# Install Node.js 18+
echo "📦 Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
echo "📦 Installing PM2..."
sudo npm install -g pm2

# Install Nginx
echo "📦 Installing Nginx..."
sudo apt install -y nginx

# Clone repository (replace with your actual repo URL)
echo "📦 Cloning repository..."
git clone https://github.com/your-username/tiptop.git
cd tiptop/socket-app

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Set up environment variables
echo "🔧 Setting up environment variables..."
export NODE_ENV=production
export SOCKET_PORT=3001
export NEXTAUTH_URL=https://main.d2ugy4lzh9knjp.amplifyapp.com

# Create environment file
cat > .env << EOF
NODE_ENV=production
SOCKET_PORT=3001
NEXTAUTH_URL=https://main.d2ugy4lzh9knjp.amplifyapp.com
EOF

# Configure Nginx for Socket.IO
echo "🔧 Configuring Nginx..."
sudo tee /etc/nginx/sites-available/socket-io > /dev/null << 'EOF'
server {
    listen 80;
    server_name _;

    # Socket.IO
    location /socket.io/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API endpoint for event emission
    location /emit {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable the site
sudo ln -sf /etc/nginx/sites-available/socket-io /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test and restart Nginx
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx

# Start Socket.IO server with PM2
echo "🚀 Starting Socket.IO server..."
pm2 start server.js --name tiptop-socket

# Set up PM2 to start on boot
pm2 startup
pm2 save

echo "✅ Deployment complete!"
echo "📡 Socket.IO server is running on port 3001"
echo "🌐 Nginx is proxying requests to the server"
echo "📊 Use 'pm2 monit' to monitor the server"
echo "📝 Use 'pm2 logs tiptop-socket' to view logs"

# Show status
pm2 status