# PivotPath — AI-Powered Career Transition Coach

> **Track 3: Economic Empowerment & Education** | Claude Hackathon x UVICHacks 2026

## The Problem

Automation is displacing millions of workers, and those most affected are often least equipped to navigate retraining on their own. Career transition is overwhelming — where do you start when your job no longer exists?

## Our Solution

PivotPath is an AI-powered career transition coach that takes your existing skills, work history, and real-life constraints (time, money, location) and maps out realistic upskilling paths with **free resources**, **timelines**, and **job targets**.

### Features

- **Skills Assessment** — Multi-step intake form that captures your background, skills, constraints, and goals
- **AI-Powered Analysis** — Claude AI identifies your transferable skills and generates 3 personalized career paths
- **Visual Career Pathways** — Interactive charts comparing automation risk, salary, demand, and match scores
- **Free Resource Curation** — Every milestone comes with real, free courses from Coursera, edX, Google Certificates, and more
- **Job Market Insights** — Automation risk scores, salary ranges, and demand trends for each path
- **AI Follow-Up Coach** — Ask questions about your plan and get real-time personalized guidance

## Tech Stack

- **Frontend**: React, Recharts (data visualization)
- **Backend**: Node.js, Express
- **AI**: Anthropic Claude API (claude-sonnet-4-20250514)

## Quick Start

```bash
# 1. Install dependencies
cd server && npm install
cd ../client && npm install

# 2. Set your API key
cd ../server
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# 3. Start the backend
npm start

# 4. In another terminal, start the frontend
cd client
npm start
```

The app will be running at `http://localhost:3000` with the API at `http://localhost:3001`.

## Why This Matters

The people most hurt by AI displacement are often:
- Working in roles with high automation risk
- Lacking access to career counseling
- Unable to afford expensive retraining programs
- Unsure which of their skills transfer to new fields

PivotPath meets them where they are — with empathy, realism, and a concrete plan built around their actual life constraints.

## Ethical Considerations

- We prioritize **free resources** so cost is never a barrier
- We show **automation risk** transparently, so users don't transition into another vulnerable role
- We respect **individual constraints** — a single parent with 2 hours/week gets a different plan than a full-time learner
- The AI is designed to be **encouraging but honest** — no false promises about overnight transformations

---

Built with ❤️ for UVICHacks 2026 | Powered by Claude AI
