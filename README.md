# Fiona · Free Paper Trading & Market Simulation Platform

A high-performance, real-time paper trading and educational financial market simulation platform for Indian markets (NSE, BSE, MCX). Built with React, Vite/esbuild, and zero-latency WebSocket/REST market data feeds.

Phase 1 provides **₹10,00,000 virtual capital** per account with **tick-by-tick real market data**, full options chain with Black-Scholes Greeks, interactive charting terminal, thematic investment baskets, and a dedicated Knowledge Academy. **100% Free forever. No Demat or KYC required.**

---

## Key Highlights

- **Multi-Asset Simulation**: Trade Equities (NSE/BSE), F&O Options & Futures (NIFTY, BANKNIFTY, FINNIFTY), and MCX Commodities (Gold, Silver, Crude Oil, Natural Gas).
- **Interactive Trading Suite**:
  - *Opinion-Led Paper Trading Desk*: Form directional market theses on real-world industry catalysts (EV, Defence, Green Hydrogen, IT Services).
  - *Active Traders Pro Suite*: 1-second live tick stream, customizable multi-depth order execution (Market, Limit, Stop Loss), and quick-scalp terminal.
  - *Investor's Edge*: Systematic thematic baskets and superstar investor tracking for risk-free long-term portfolio practice.
  - *Full Analytics Engine*: Real-time portfolio P&L, risk drawdowns, win-rate metrics, and automated trade journaling.
- **Knowledge Academy**: Structured, interactive course tracks covering Equity Foundations, Options & Derivatives, Risk Management, and MCX Evening Commodity Setups.
- **100% Risk-Free**: No PAN, no Aadhaar, no bank account details required.

---

## Architecture & Technology Stack

- **Frontend**: React 18, React Router (lightweight hash router), React Icons, native Canvas charting engine.
- **Styling**: Modern, responsive, high-contrast fintech aesthetic with light commercial theme.
- **Backend & Verification**: Lightweight Node.js server (`backend/server.js`) providing OTP verification over SMS/Email, Angel One SmartAPI live ticks (`backend/angel.js`), and rate-limited endpoints.
- **Build System**: `node build.mjs` (fast esbuild bundler) generating production assets to `dist/`.

---

## Local Development & Setup

### Prerequisites
- Node.js (v18+ recommended)
- npm

### Installation
```bash
# Clone the repository
git clone https://github.com/Avinashdev2011/Finora.git
cd Finora

# Install dependencies
npm install
```

### Environment Configuration
Copy `.env.example` to `.env` and set optional credentials:
```bash
cp .env.example .env
```

### Run Locally
```bash
# 1. Build and watch frontend assets (port 5173)
node build.mjs --watch

# 2. Start backend server (port 8787)
node backend/server.js

# 3. Run test suite
node backend/test.js
```

---

## Deployment

The static frontend in `dist/` can be deployed on Vercel, Cloudflare Pages, Netlify, or GitHub Pages. The backend runs on any standard Node.js environment or VPS.

---

## Legal & Compliance

Fiona is strictly a financial market educational simulation and paper trading platform. Virtual capital carries zero real monetary value. No real orders are ever routed to any exchange or broker.
