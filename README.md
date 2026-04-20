# Clear Policy

**Clear Policy** is an AI-powered web app that takes long, confusing Terms & Conditions and Privacy Policies and turns them into clear, simple summaries — in English or Arabic.

---

## Features

- **Three input modes** — search by app name, paste a direct URL, or upload a PDF/TXT file
- **AI summaries** — powered by Groq's LLM API, returning bullet points, key clauses, and red flags
- **Risk badge** — automatically rates the policy as Low, Medium, or High risk based on the number of warnings
- **Bilingual** — full English and Arabic (RTL) support with a one-click language toggle
- **Recent searches** — last 5 searches saved locally for quick re-runs
- **Export** — copy the full summary to clipboard or download it as a `.txt` file
- **Login wall** — simple email-based session stored in `localStorage`
- **Popular service shortcuts** — one-click buttons for YouTube, Instagram, Netflix, TikTok, Snapchat, Spotify, X, Absher, and OpenAI

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router) |
| UI | [React 19](https://react.dev) + [Tailwind CSS 4](https://tailwindcss.com) |
| AI | [Groq API](https://groq.com) — `llama-3.3-70b-versatile` |
| PDF parsing | [pdf-parse](https://www.npmjs.com/package/pdf-parse) |
| Validation | [Zod](https://zod.dev) |
| Language | TypeScript |

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env.local
```

Then open `.env.local` and add your Groq API key:

```
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

You can get a free API key at [console.groq.com](https://console.groq.com).

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Build for production

```bash
npm run build && npm run start
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Your Groq API key from [console.groq.com/keys](https://console.groq.com/keys) |
| `GROQ_MODEL` | No | Groq model to use. Defaults to `llama-3.1-8b-instant` if not set |

> **Note:** `.env.local` is gitignored and will never be committed. Never share your API key publicly.

### Recommended Models (by token throughput)

| Model | Tokens/Min | Tokens/Day |
|---|---|---|
| `llama-3.3-70b-versatile` | 12K | 100K |
| `meta-llama/llama-4-scout-17b-16e-instruct` | 30K | 500K |
| `llama-3.1-8b-instant` | 6K | 500K (fallback) |

---

## Project Structure

```
├── app/
│   ├── api/
│   │   ├── auth/         # Login / session API
│   │   └── summarize/    # Main summarization API route
│   ├── login/            # Login page
│   ├── providers.tsx     # Language/locale context (EN/AR)
│   ├── globals.css       # Global styles and CSS variables
│   └── page.tsx          # Main app page
├── components/           # Shared UI components
├── lib/
│   ├── llm.ts            # Groq API integration & summarization logic
│   ├── extract.ts        # Text extraction (URL scraping, PDF parsing)
│   ├── appSearch.ts      # App name → policy URL lookup
│   └── i18n/             # Translation strings (EN + AR)
├── public/               # Static assets (logo, fonts)
└── .env.example          # Environment variable template
```

---

## How It Works

1. User picks an input mode (app name, URL, or file) and submits
2. The `/api/summarize` route extracts the policy text from the source
3. The text is trimmed and sent to the Groq API with a structured prompt
4. The AI returns a JSON object with `summaryBullets`, `keyClauses`, and `warnings`
5. The frontend renders the summary with a risk badge and export options

---

## License

MIT
