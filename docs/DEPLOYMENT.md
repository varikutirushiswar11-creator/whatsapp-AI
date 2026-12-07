# Production Deployment Guide

## Option A: Docker Compose (PostgreSQL + Backend + Frontend)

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
