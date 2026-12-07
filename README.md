# LifeSolve AI — Intelligent WhatsApp Problem-Solving Assistant

LifeSolve AI is a production-ready conversational problem-solving assistant operating through the official **WhatsApp Business Platform Cloud API**, paired with a dark-themed **React + TypeScript Admin Console**.

## Key Capabilities

- **Intelligent Questioning Engine**: Auto-detects 10+ problem categories, tracks collected facts & questions asked, avoids repetition, and asks one focused question at a time until enough context is gathered.
- **Structured Solution Generation**: Delivers personalized solutions separating *Verified Facts*, *Assumptions*, *Step-by-Step Action Plan*, *Resources*, *Risks & Limitations*, and *Alternatives*.
- **3-Level Memory Architecture**: Short-term session context, consent-gated long-term user preferences (`/consent yes|no`, `/memory`, `/forget`), and problem history.
- **Official WhatsApp Cloud API Integration**: Webhook verification (`GET /webhook/whatsapp`), `X-Hub-Signature-256` HMAC validation, event deduplication, delivery status tracking, retry with exponential backoff, and a local mock/simulator mode.
- **Privacy-First Admin Dashboard**: Overview KPIs, AI usage & cost tracking, conversation monitoring (user transcripts masked by default unless consented), user data erasure, AI/prompt/category configuration, and an interactive WhatsApp Simulator.

## Documentation

- [Local Setup Guide](docs/LOCAL_SETUP.md)
- [WhatsApp Cloud API Setup](docs/WHATSAPP_SETUP.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)
