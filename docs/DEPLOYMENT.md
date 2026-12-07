# Production Deployment Guide

## Option A: One-Click Render Blueprint (Permanent HTTPS URL + PostgreSQL)

This repository includes a [render.yaml](../render.yaml) Blueprint that provisions:
- **PostgreSQL** (`lifesolve-db`)
- **Backend Web Service** (`lifesolve-backend`) with automatic Prisma migrations
- **Frontend Admin Dashboard** (`lifesolve-frontend`)

Steps:
1. Go to [Render Dashboard](https://dashboard.render.com/) -> **New +** -> **Blueprint**.
2. Connect your GitHub repository: `varikutirushiswar11-creator/whatsapp-AI`.
3. Render will detect `render.yaml` and prompt you for your secret values (such as `ADMIN_PASSWORD`, and optional `AI_API_KEY` / WhatsApp credentials).
4. Click **Apply**. Once deployed, you will get permanent HTTPS URLs for both the Admin Dashboard and `/webhook/whatsapp`.

## Option B: Docker Compose (PostgreSQL + Backend + Frontend)

1. Create a production `.env` from `.env.example`:
   - Set strong `JWT_SECRET` (64+ random chars)
   - Set `ADMIN_PASSWORD_HASH` (bcrypt hash) and remove plaintext `ADMIN_PASSWORD`
   - Set `AI_PROVIDER=openai` (or `openrouter`/`custom`), `AI_API_KEY`, `AI_MODEL`
   - Set `WHATSAPP_MODE=live` and Meta Cloud API credentials
   - Set `CORS_ORIGIN=https://your-admin-domain.com`

2. Launch services:
   ```bash
   docker compose up -d --build
   ```
   The backend container automatically runs `npx prisma migrate deploy` on startup against PostgreSQL.

## Remaining Configuration Checklist Before Going Live

- [ ] Replace `JWT_SECRET` and `ADMIN_PASSWORD_HASH`
- [ ] Configure `AI_API_KEY` and `AI_MODEL` for live LLM responses
- [ ] Configure `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, and `WHATSAPP_VERIFY_TOKEN`
- [ ] Put HTTPS/TLS (e.g., Nginx, Caddy, or Cloudflare) in front of `/webhook/whatsapp` (required by Meta)
- [ ] Optionally configure `SEARCH_PROVIDER=tavily` and `SEARCH_API_KEY` for live web search
