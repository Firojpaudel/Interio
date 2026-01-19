# Interio - Smart Shopping Assistant

[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-green?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.109-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Plasmo](https://img.shields.io/badge/Plasmo-0.90-purple?logo=google-chrome&logoColor=white)](https://docs.plasmo.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

An AI-powered browser extension that provides personalized shopping recommendations. Built with an optimized LangGraph agent backend and a modern React-based extension frontend.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [API Optimization](#api-optimization)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Loading the Extension](#loading-the-extension)
- [Supported LLM Providers](#supported-llm-providers)
- [Troubleshooting](#troubleshooting)

---

## Features

- **Multi-Model Intelligence**: Seamless support for Gemini 1.5/2.0, OpenAI GPT-4o, Claude 3.5, and DeepSeek.
- **Smart Shopping Vision**: "Sketch-to-Real" features and Room Analysis using vision-capable models.
- **Optimized Architecture**: Single-call agent design reduces API costs by 50% compared to traditional agents.
- **Privacy-First**: API keys are stored locally; no personal data mining.
- **Interactive UI**: Shared design system with polished "glassmorphism" aesthetic (Apple-style design).
- **AR Playground**: Visualize furniture placement directly in your room photos.
- **Real-time Tracking**: Context-aware product suggestions based on your browsing history.

---

## Architecture

```
interio/
├── packages/
│   ├── backend/          # FastAPI + LangGraph Agent
│   │   ├── app/
│   │   │   ├── agents/   # Vision & Shopping Agents
│   │   │   ├── api/      # WebSocket, Product, & Vision endpoints
│   │   │   ├── core/     # Logic router & DB Configuration 
│   │   │   └── services/ # Qdrant Vector Store & specialized tools
│   │   └── .env          # Secrets & API Keys
│   │
│   └── extension/        # Plasmo (React + Tailwind)
│       ├── src/
│       │   ├── popup/    # Main Chat Interface
│       │   ├── sidepanel/# Visualizer & AR Playground
│       │   ├── components/# Reusable UI (ProductCard, ImageUpload)
│       │   └── styles/   # Global Design System (iOS-like)
│       └── build/        # Production artifacts
```

---

## API Optimization & Quota Management

Interio uses a highly efficient **Single-Turn Agent** architecture. However, free-tier API keys (especially Gemini Flash Lite) have strict rate limits.

| Issue | Cause | Solution |
|-------|-------|----------|
| **429 Resource Exhausted** | Hitting the ~15 RPM limit on free tiers. | 1. Wait 30-60s.<br>2. Switch to `gemini-1.5-flash` in Settings.<br>3. Use a paid API key or local Ollama instance. |
| **Response Latency** | Vision analysis of high-res images. | We resize images client-side before upload to optimize speed. |

---

## Prerequisites

| Requirement | Version |
|-------------|---------|
| Node.js | 18.x or higher |
| pnpm | 8.x or higher |
| Python | 3.11 or higher |
| PostgreSQL | 14.x or higher |
| Redis | 7.x or higher (optional) |

---

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/interio.git
cd interio
```

### 2. Install Extension Dependencies

```bash
cd packages/extension
pnpm install
```

### 3. Install Backend Dependencies

```powershell
cd packages/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1    # Windows PowerShell
# source .venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
```

---

## Configuration

### Backend Environment Variables

Create a `.env` file in `packages/backend/`:

```env
# Database
DATABASE_URL=postgresql+asyncpg://dev:dev123@localhost:5432/shopping

# Redis (optional)
REDIS_URL=redis://localhost:6379/0

# Vector Database
QDRANT_URL=http://localhost:6333

# CORS
ALLOWED_ORIGINS=["http://localhost:3000","http://localhost:3001"]

# LLM API Keys (configure at least one)
GEMINI_API_KEY=your_gemini_key_here
OPENAI_API_KEY=your_openai_key_here
ANTHROPIC_API_KEY=your_anthropic_key_here
DEEPSEEK_API_KEY=your_deepseek_key_here
OLLAMA_API_BASE=http://localhost:11434
```

> **Note**: API keys can also be configured in the extension settings UI.

---

## Running the Application

### Start Infrastructure (Docker)

```bash
docker-compose up -d postgres redis qdrant
```

### Start the Backend

```powershell
cd packages/backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.

### Build the Extension

```bash
cd packages/extension
pnpm build
```

The built extension will be in `packages/extension/build/chrome-mv3-prod/`.

### Development Mode (Extension)

```bash
cd packages/extension
pnpm dev
```

---

## Loading the Extension

### Chrome / Edge

1. Open `chrome://extensions/` or `edge://extensions/`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select the folder: `packages/extension/build/chrome-mv3-prod`

### Configure API Key

1. Click the extension icon to open the popup
2. Click the settings gear icon
3. Select your LLM provider and enter your API key
4. Settings are saved automatically

---

## Supported LLM Providers

| Provider | Models | Free Tier |
|----------|--------|-----------|
| Google Gemini | gemini-2.5-flash-lite, gemini-2.0-flash | Yes (limited) |
| OpenAI | gpt-4o, gpt-4-turbo | No |
| Anthropic | claude-3-5-sonnet | No |
| DeepSeek | deepseek-chat | Yes |
| Ollama | llama3.1, mistral, mixtral | Yes (local) |

---

## Troubleshooting

### API Quota Exceeded (429 Error)

If you see `RESOURCE_EXHAUSTED` or `429 Too Many Requests`:

- Your API key has hit its rate limit
- Wait for the quota to reset (usually 1 minute for rate limits, 24 hours for daily limits)
- Create a new API key or switch to a different provider in settings

### Extension Not Loading

- Ensure the extension is built: `pnpm build`
- Reload the extension in `chrome://extensions/`
- Check the console for errors (right-click extension icon > Inspect)

### Backend Connection Failed

- Verify the backend is running: `http://localhost:8000/docs`
- Check that PostgreSQL and Qdrant are running
- Review backend logs for errors

### WebSocket Disconnects

- The backend must be running before opening the extension
- Check CORS configuration in `.env`

---

## License

MIT License. See [LICENSE](LICENSE) for details.
