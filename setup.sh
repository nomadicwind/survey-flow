#!/bin/bash
set -e

echo "🚀 SurveyFlow 一键启动"

# Generate .env if not exists
if [ ! -f .env ]; then
    cp .env.example .env
    if command -v openssl &> /dev/null; then
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sed -i '' "s/DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 16)/" .env
            sed -i '' "s/JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
        else
            sed -i "s/DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 16)/" .env
            sed -i "s/JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
        fi
    fi
    echo "✅ .env 已生成"
fi

# Build frontend
echo "📦 构建前端..."
cd frontend
npm install
npm run build
cd ..

# Copy frontend dist to docker volume path
echo "🐳 启动 Docker Compose..."
docker compose up -d --build

# Copy frontend build to nginx container
docker compose cp frontend/dist/. nginx:/usr/share/nginx/html/

echo ""
echo "✅ SurveyFlow 已启动!"
echo "🌐 访问: http://localhost"
echo "👤 默认账号: admin / admin123"
