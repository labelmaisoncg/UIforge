# UIForge

Visual UI editor for React/Next.js + Tailwind applications. Connect a GitHub repo, click any element, edit spacing/colors/typography visually, and commit polished Tailwind classes back to your codebase.

---

## Tech Stack

- **Frontend**: Next.js 14, React, Tailwind CSS, TypeScript
- **Editor**: Monaco Editor (code viewer), Zustand (state)
- **Backend**: Next.js API Routes
- **GitHub**: Octokit REST
- **Auth**: NextAuth.js + GitHub OAuth
- **AI**: Anthropic Claude (AI Improve feature)
- **Database**: PostgreSQL + Prisma

---

## Quick Start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL database
- GitHub OAuth App
- Anthropic API key

### 2. Clone & Install

```bash
cd uiforge
npm install
```

### 3. Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/uiforge"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="$(openssl rand -base64 32)"
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
ANTHROPIC_API_KEY="your-anthropic-api-key"
```

### 4. GitHub OAuth App

1. Go to GitHub → Settings → Developer settings → OAuth Apps → New OAuth App
2. Set **Homepage URL**: `http://localhost:3000`
3. Set **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Copy Client ID and Client Secret into `.env.local`

### 5. Database Setup

```bash
npm run db:generate   # Generate Prisma client
npm run db:push       # Push schema to database
```

### 6. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## How It Works

### Workflow

1. **Sign in** with GitHub OAuth
2. **Connect a repo** from your GitHub account (needs React/Next.js + Tailwind)
3. **Browse files** in the left file tree
4. **Click a className** in the code view to select an element
5. **Edit properties** in the right inspector panel (spacing, colors, typography, layout)
6. Changes are **written into the source code** (only `className` attributes)
7. **Commit** directly to GitHub with one click

### Safety Guarantees

The parser ONLY modifies `className="..."` attribute values.

- Business logic → never touched
- React hooks → never touched
- API calls → never touched
- Event handlers → never touched
- Type definitions → never touched

### AI Improve

Select any element and click **AI Improve** in the top bar. Claude will:
1. Analyze the current Tailwind classes
2. Suggest improvements (better spacing, transitions, visual polish)
3. Apply them to the source code instantly

---

## Project Structure

```
uiforge/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]/   # NextAuth GitHub OAuth
│   │   ├── projects/             # Project CRUD
│   │   ├── github/
│   │   │   ├── repos/            # List GitHub repos
│   │   │   ├── branches/         # List branches
│   │   │   ├── files/            # Get file tree & content
│   │   │   └── commit/           # Commit changes to GitHub
│   │   └── ai/improve/           # Claude AI improvement
│   ├── dashboard/                # Projects list
│   └── editor/[projectId]/       # Main editor page
├── components/
│   ├── TopBar.tsx                # Save, Commit, AI Improve, Undo/Redo
│   ├── FileTree.tsx              # Left sidebar file browser
│   ├── PreviewCanvas.tsx         # Center: code view with clickable classNames
│   ├── InspectorPanel.tsx        # Right: visual property editor
│   ├── CodeViewer.tsx            # Bottom: Monaco Editor
│   └── ConnectRepoDialog.tsx     # Repo connection modal
├── hooks/
│   └── useEditorStore.ts         # Zustand store (editor state + undo history)
├── lib/
│   ├── tailwindParser.ts         # Class parsing, category detection, applying changes
│   ├── reactParser.ts            # Component detection, file tree building
│   ├── github.ts                 # Octokit wrappers
│   ├── auth.ts                   # NextAuth config
│   └── db.ts                     # Prisma client
├── prisma/
│   └── schema.prisma             # User, Account, Session, Project, Edit
└── demo-project/                 # Example SaaS dashboard to test with
    ├── app/page.tsx
    └── components/
        ├── Button.tsx
        └── Card.tsx
```

---

## Demo Project

The `demo-project/` folder contains a simple AI-generated SaaS dashboard.

Push it to a GitHub repo, connect it in UIForge, and start editing visually.

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `⌘Z` / `Ctrl+Z` | Undo last class change |
| `⌘⇧Z` / `Ctrl+Y` | Redo |

---

## Production Deployment

### Vercel (recommended)

```bash
npm install -g vercel
vercel
```

Set environment variables in Vercel dashboard.

Update GitHub OAuth callback URL to your production domain:
`https://yourdomain.com/api/auth/callback/github`

### Database

Use any PostgreSQL provider:
- [Neon](https://neon.tech) (free tier)
- [Supabase](https://supabase.com)
- [Railway](https://railway.app)
- [PlanetScale](https://planetscale.com) (use `mysql` driver)

---

## Roadmap

- [ ] Live iframe rendering (Vite/Webpack dev server integration)
- [ ] Component-level preview (render individual components in isolation)
- [ ] Variant system (hover, focus, dark mode class editing)
- [ ] Design tokens from `tailwind.config.js`
- [ ] AI full-page redesign mode
- [ ] Team collaboration (shared projects)
- [ ] Version history with visual diff
