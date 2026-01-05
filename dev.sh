#!/bin/bash
echo "========================================="
echo "Zakia Mohamud Plugin Development"
echo "========================================="

# Build
echo "📦 Building plugin..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi
echo "✅ Build successful"

# Check build
echo ""
echo "📁 Build output:"
ls -la dist/

# Restart Docker
echo ""
echo "🐳 Restarting Docker..."
docker compose down 2>/dev/null
docker compose up -d

# Wait
echo ""
echo "⏳ Waiting for Grafana to start..."
sleep 8

# Check status
echo ""
echo "📊 Container status:"
docker compose ps

# Check logs
echo ""
echo "📋 Checking logs for plugin..."
docker compose logs grafana | grep -i "zakia\|plugin" | tail -10

# Test
echo ""
echo "🌐 Grafana URL: http://localhost:3000"
echo "👤 Login: admin / admin"
echo "========================================="
