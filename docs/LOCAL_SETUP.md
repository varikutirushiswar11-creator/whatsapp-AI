# Local Setup Guide

## 1. Configure Environment

Copy `.env.example` to `.env` at the project root:

```bash
cp .env.example .env
```

By default, `AI_PROVIDER=mock` and `WHATSAPP_MODE=mock` are enabled so you can run and test the entire system locally without external API keys.

## 2. Backend Setup (Local SQLite Dev Mode)

```bash
cd backend
npm install
```

Generate the Prisma client and push the local SQLite schema:

```bash
# PowerShell
$env:DATABASE_URL="file:./dev.db"
npx prisma generate --schema=prisma/schema.local.prisma
npx prisma db push --schema=prisma/schema.local.prisma
```

Start the backend server:

```bash
npm run dev
```

The API will run at `http://localhost:4000` (`GET /health`).

## 3. Frontend Admin Dashboard

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and sign in with:
- **Username**: `admin` (or `ADMIN_USERNAME` from `.env`)
- **Password**: `change-me-in-production` (or `ADMIN_PASSWORD` from `.env`)

Use the **WhatsApp Simulator** tab in the dashboard to test full multi-turn conversations and `/help`, `/summary`, `/reset`, `/stop`, `/continue`, `/memory` commands.

## 4. Running Tests

```bash
cd backend
npm test
```
