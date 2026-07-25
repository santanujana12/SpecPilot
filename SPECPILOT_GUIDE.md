# SpecPilot — Complete Guide

---

## 🗺️ 1. System Architecture Diagram

```mermaid
flowchart TD
    subgraph Browser["🖥️ Browser (User's Machine)"]
        direction TB
        UI["React SPA\n(Vite + TailwindCSS)"]
        Redux["Redux Store\n• jiraAuth\n• repo\n• ticketWorkflow"]
        FSA["File System Access API\n(reads local codebase files\nwithout uploading to server)"]
        FileStore["fileHandleStore.ts\n(module-level Map —\nnot in Redux because\nFileHandle is not serializable)"]

        UI <--> Redux
        UI --> FSA
        FSA --> FileStore
    end

    subgraph Backend["⚙️ Backend (Node.js + Express)"]
        direction TB
        Main["main.ts\n(CORS, JSON, port)"]
        JiraRouter["/api/jira routes"]
        CodexRouter["/api/codex routes"]
        HealthRouter["/api/health"]
        JiraAuth["jiraAuth middleware\n(validates X-Jira-* headers)"]
        AsyncHandler["asyncHandler\n(catches async errors → next())"]
        ErrorHandler["errorHandler\n(central error formatter)"]
        JiraService["jiraService.ts\n(calls Jira REST API v3)"]
        CodexService["codexService.ts\n(builds prompts, calls OpenAI)"]

        Main --> JiraRouter
        Main --> CodexRouter
        Main --> HealthRouter
        JiraRouter --> JiraAuth --> JiraService
        CodexRouter --> AsyncHandler --> CodexService
        JiraRouter --> AsyncHandler
        JiraService --> ErrorHandler
        CodexService --> ErrorHandler
    end

    subgraph SharedLib["📦 libs/shared-types"]
        Types["TypeScript interfaces\n(JiraTicket, RepoFile,\nGenerateTestsResponse, etc.)\n+ JIRA_HEADER_* constants"]
    end

    subgraph ExternalAPIs["🌐 External Services"]
        JiraAPI["Jira REST API v3\n(Atlassian Cloud)\n• POST /search/jql\n• GET /issue/:id/transitions\n• POST /issue/:id/transitions"]
        OpenAI["OpenAI API\nPOST /v1/chat/completions\n(json_object response_format)"]
    end

    UI -- "fetch() with\nX-Jira-* headers" --> Backend
    UI -- "fetch() with\nfile context in body" --> Backend
    Backend --> SharedLib
    UI --> SharedLib
    JiraService --> JiraAPI
    CodexService --> OpenAI
```

### How Data Flows — Step by Step

**Connect to Jira:**
1. User fills in domain, email, API token → `JiraConnectForm`
2. Frontend calls `POST /api/jira/my-tickets` with credentials in custom headers
3. Backend's `jiraAuth` middleware extracts + validates headers, builds a Basic Auth header
4. `jiraService` calls Jira's `/search/jql` API → maps raw response to `JiraTicket[]`
5. On success → Redux stores credentials (`jiraAuthSlice`) → `App` renders `TicketDashboard`

**Connect Codebase:**
1. User clicks "Connect Codebase" → browser shows native folder picker
2. `RepoConnector` walks the directory tree recursively using the File System Access API
3. File handles are stored in `fileHandleStore.ts` (a `Map`); only `{path, size}` metadata goes to Redux
4. Files never leave the browser at this step

**Generate Tests:**
1. User clicks "Generate Tests" on a ticket
2. `FileSelectionDialog` auto-suggests files by keyword-matching ticket text against file paths
3. User selects files → `readSelectedFilesContent()` reads them from the File System API
4. Frontend sends `POST /api/codex/generate-tests` with ticket text + file contents
5. `codexService` builds a structured prompt, calls OpenAI with `response_format: json_object`
6. Backend parses the JSON response → returns `{testFileName, testFileContent, assumptions}`
7. Redux stores the result (`ticketWorkflowSlice`) → `CodeViewer` displays it

**Generate Implementation:**
1. Same dialog, after tests exist
2. Sends `POST /api/codex/generate-implementation` with the test file + repo files
3. Backend builds a "make these tests pass" prompt → OpenAI → returns implementation file

---

## 💬 2. Interview Questions You Can Get Asked

### React & Frontend Architecture

| Question | What They're Testing |
|---|---|
| Why did you use Redux Toolkit instead of React Context? | Global state vs local state trade-offs |
| What is `useOptimistic` and why did you use it here? | React 19 concurrent features |
| What is `useTransition`? How does it differ from `startTransition`? | Concurrent rendering |
| Why is `FileSystemFileHandle` not stored in Redux? | Redux serialization constraint |
| How does `useActionState` replace a traditional `onSubmit` handler? | React 19 Forms API |
| How do you prevent a flash of wrong theme on page load? | FOUC, blocking scripts, localStorage |
| What is an AbortController and when do you use it? | Fetch cancellation, memory leaks |
| What is a lazy fetch pattern? How did you implement it in `useTransitions`? | Performance optimization |
| Why is `ErrorBoundary` a class component and not a function component? | React lifecycle limits |
| What does `useCallback` do and why does `refetch` need it? | Memoization, dependency arrays |

### Backend & API Design

| Question | What They're Testing |
|---|---|
| What is the `asyncHandler` pattern and why is it needed in Express? | Async error propagation |
| How does Express error handling middleware differ from regular middleware? | 4-argument signature |
| Why do you pass Jira credentials in request headers instead of the request body? | REST conventions, security |
| How do you prevent SSRF (server-side request forgery) in `jiraAuth`? | The domain regex validation |
| What is ADF (Atlassian Document Format) and how did you parse it? | Jira-specific knowledge |
| Why does `transitionTicket` return `void` instead of throwing on failure? | Error propagation design |
| What does `response_format: json_object` do in the OpenAI API? | Structured output |
| How do you prevent prompt injection from user inputs? | AI security awareness |

### Monorepo & Architecture

| Question | What They're Testing |
|---|---|
| What is an NX monorepo and why did you use it? | Tooling knowledge |
| What problem does `libs/shared-types` solve? | DRY, type safety across apps |
| How does Vite handle environment variables differently from webpack? | `VITE_` prefix |
| What is CORS and how did you configure it here? | Web security basics |
| What is the File System Access API? What are its browser limitations? | Modern browser APIs |

### Deeper / Senior-Level

| Question | What They're Testing |
|---|---|
| How would you add authentication (OAuth) to this instead of API tokens? | Auth architecture |
| If 100 users hit "Generate Tests" simultaneously, what breaks and how do you fix it? | Rate limiting, queue design |
| How would you store generated tests so they survive page refresh? | Persistence strategies |
| What would change if you migrated from REST to GraphQL? | API design trade-offs |
| This app sends full file contents to OpenAI. What are the privacy risks? | Data security awareness |
| How would you add tests to `codexService.ts`? | Testability of external APIs |

### Your Personal Angle (Practice These Verbally)
- "Walk me through what happens when a user clicks Generate Tests."
- "Why did you use `useOptimistic` instead of just refetching after the transition?"
- "What was the hardest engineering decision you made in this project?"

---

## 💰 3. Can You Monetize This?

### What You Have That Is Sellable
- AI code generation from real Jira tickets
- Context-aware — reads the actual codebase
- Full TDD loop: ticket → tests → implementation
- No competitor does exactly this with Jira + local file context

### Monetization Models (Easiest to Hardest)

**Tier 1 — Start here:**

| Model | How | Revenue Potential |
|---|---|---|
| **API cost passthrough** | Charge per generation (e.g. ₹5–₹20/generation) | Immediate, needs payment infra |
| **Freemium** | 5 free generations/month, then paid plan | Best for SaaS growth |
| **One-time license** | Sell to individual devs at ₹499–₹999 | Simple, Gumroad-friendly |

**Tier 2 — Serious SaaS:**

| Model | How |
|---|---|
| **Team subscription** | ₹999/user/month, team seat management |
| **Enterprise plan** | Self-hosted + support SLA for companies |
| **White-label** | Sell via Atlassian Forge marketplace |

### The Key Numbers
GPT-4.1 costs roughly $0.002–$0.01 per generation depending on file size.
At ₹20/generation you are profitable. The most realistic first step: deploy on Railway,
add Razorpay/Stripe, offer 5 free uses, then ₹499/month.

---

## 🚂 4. Deploying on Railway

The entire app can deploy on Railway + Vercel together.

### Backend → Railway.app

1. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub repo
2. Select the `AIDrivenTDDAgent` repo
3. Set **build command**: `npm install && npx nx build backend`
4. Set **start command**: `node dist/apps/backend/main.js`
5. Add environment variables:
   - `PORT` = 4000 (Railway overrides this with its own port — use `process.env.PORT`)
   - `OPENAI_API_KEY` = your real key
   - `OPENAI_MODEL` = gpt-4.1
   - `FRONTEND_ORIGIN` = your Vercel frontend URL

### Frontend → Vercel

Vite SPAs are better on Vercel/Netlify. Railway can host it, but Vercel is free and instant.

1. Vercel → New Project → import repo
2. Set build command: `npx nx build frontend`
3. Set output directory: `dist/apps/frontend`
4. Set env var: `VITE_API_BASE_URL` = your Railway backend URL

---

## 🏷️ 5. The SpecPilot Rename — Files to Change

Renaming from `ticket-tdd` / `TicketTDD` to `SpecPilot` touches:

| File | What to Change |
|---|---|
| `README.md` | Title, all references ✅ Done |
| `package.json` | `"name": "@ticket-tdd/source"` → `"@specpilot/source"` |
| `libs/shared-types/package.json` | `"name": "@ticket-tdd/shared-types"` → `"@specpilot/shared-types"` |
| `tsconfig.base.json` | `@ticket-tdd/shared-types` path alias |
| `apps/frontend/index.html` | `<title>TicketTDD</title>` → `<title>SpecPilot</title>` |
| `apps/frontend/src/components/TicketDashboard.tsx` | `<h1>TicketTDD</h1>` → `<h1>SpecPilot</h1>` |
| `apps/frontend/src/hooks/useTheme.ts` | localStorage key `ticket-tdd-theme` → `specpilot-theme` |
| `apps/frontend/index.html` (anti-FOUC script) | localStorage key in the inline script |

---

## 🛡️ 6. IP & Trademark Protection

### Can Someone Trademark SpecPilot After Seeing Your LinkedIn Post?

No — and your public post actually protects you.

- **Prior Use**: In India, the person who proves first use of a name in commerce has legal standing.
  Your LinkedIn post, GitHub commits, and README timestamps are all evidence of prior use.
- **Registration is not automatic**: Someone cannot "steal" a trademark just by filing.
  If you used the name publicly before them, you can oppose their application.

### What to Do Now

1. **Search the name**: [ipindia.gov.in](https://ipindia.gov.in/tmrpublicsearch/frm_main.aspx) and Google *"SpecPilot software"*
2. **Claim the domain**: Buy `specpilot.io` or `specpilot.dev` (~₹800–₹1,500/year)
3. **Claim social handles**: Twitter/X `@SpecPilot`, LinkedIn page, GitHub org
4. **Register trademark** (if serious): File with IP India under Class 42 — ~₹4,500 for individuals

---

## 📢 7. LinkedIn Strategy to Gain Traction

### Post Formula That Works for Developer Tools

```
[Pain point story — 1-2 sentences]

[What I built — 1 sentence, no jargon]

[How it works — 3 bullet points, concrete]

[What it does NOT do — builds trust]

[Call to action — GitHub link or "comment X for access"]

[Short demo video or GIF — most important element]
```

### Example Hook
> "Every time I got a Jira ticket, I'd spend 20 minutes figuring out where to write the tests.
> I built something that does it for me."

### Content That Gets Reach

| Format | Expected Reach |
|---|---|
| Screen recording GIF (30 sec, no audio) — full flow | 🔥 Highest |
| Before/After: "Without SpecPilot vs With SpecPilot" | 🔥 High |
| Thread: "How I built an AI TDD agent" | Medium |
| Static screenshot only | Low |

### Tags
`#buildinpublic` `#devtools` `#softwaredevelopment` `#jira` `#tdd` `#openai` `#react`

### Other Communities
- Reddit: r/ExperiencedDevs, r/reactjs, r/node
- Hacker News: "Show HN: SpecPilot — AI TDD agent for Jira tickets"
- Product Hunt: submit as a product launch

---

## 📄 8. Resume — Which Project Should This Replace?

**This project should replace "Entertainment Genie" on your resume.**

| | Entertainment Genie | SpecPilot (this project) |
|---|---|---|
| Stack | React, Redux, Firebase, ChatGPT | React, Redux Toolkit, Express, OpenAI, NX |
| AI usage | Recommendations | Code generation (TDD) |
| Complexity | Medium | Higher — monorepo, Jira API, File System API, prompt engineering |
| Professional relevance | Low (streaming platform) | Very high — developer tooling, agentic AI |
| Shows backend skills? | No (Firebase handles it) | Yes — Express, middleware, routes, services |

**Keep JobScrapper** only if the dating app stack is too basic.
Replace JobScrapper with the dating app if it shows: Auth + real-time + Next.js or GraphQL.

### Suggested Bullet Points for SpecPilot on Resume
- Built an AI-driven TDD agent: connects to Jira, fetches assigned tickets, and uses OpenAI to generate test files and implementation code matched to the codebase context
- Architected a full-stack NX monorepo with a React/Vite frontend and Express backend sharing TypeScript types via a shared `libs` package
- Used the browser File System Access API to index local codebases client-side and send relevant file context to OpenAI prompts — without uploading files to a server
