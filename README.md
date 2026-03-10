# SurveyFlow - 内部问卷系统

一套自部署的内部问卷调查系统，支持多题型、拖拽编辑、实时统计图表、华丽 UI。

## 技术栈

- **前端**: React 18 + Vite + Tailwind CSS + Framer Motion + ECharts
- **后端**: Go 1.22 + Gin + GORM
- **数据库**: PostgreSQL 16 + Redis 7
- **部署**: Docker Compose

## 快速启动

### Docker Compose（推荐）

```bash
chmod +x setup.sh
./setup.sh
```

访问 http://localhost，默认账号 `admin` / `admin123`

### 本地开发

```bash
# 1. 启动 PostgreSQL + Redis
docker compose up postgres redis -d

# 2. 启动后端
cd backend
go run . 

# 3. 启动前端（新终端）
cd frontend
npm install
npm run dev
```

访问 http://localhost:3000

## 架构

```
Browser → Nginx → React SPA (/) 
                → Go API (/api/*) → PostgreSQL + Redis
```

## 功能

- ✅ 5 种题型：单选、多选、文本、评分、矩阵
- ✅ 拖拽排序编辑器
- ✅ 实时统计图表（饼图/柱状图/趋势图）
- ✅ CSV/Excel 导出
- ✅ JWT 认证 + bcrypt
- ✅ 深色/浅色主题
- ✅ 玻璃拟态 UI + 微动效
- ✅ 响应式布局
- ✅ 防重复提交

## 默认账号

- 用户名: `admin`
- 密码: `admin123`
