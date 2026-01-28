# What's New Update Notifications System

A drop-in system for showing users a modal popup when new features are released. Updates are authored as simple markdown files - no CMS needed.

## Features

- Markdown-based updates (just create a file and deploy)
- Expandable accordion UI for feature details
- Dual-storage tracking (localStorage + database)
- Cross-device persistence
- Dark theme with customizable accent color
- Framer Motion animations
- Zero external CMS dependencies

## Quick Start

1. Add the database field to your User model
2. Copy the code files to your project
3. Integrate the provider into your layout
4. Create your first update markdown file
5. Deploy!

See **IMPLEMENTATION-GUIDE.md** for detailed instructions.

## File Structure

```
whats-new-system/
├── README.md                          # This file
├── IMPLEMENTATION-GUIDE.md            # Full implementation spec
├── code/
│   ├── lib/
│   │   └── updates/
│   │       ├── types.ts               # TypeScript interfaces
│   │       ├── parser.ts              # Markdown parsing logic
│   │       └── index.ts               # Main exports
│   ├── components/
│   │   └── whats-new/
│   │       ├── WhatsNewModal.tsx      # Modal UI component
│   │       ├── WhatsNewProvider.tsx   # Client wrapper + tracking logic
│   │       └── index.ts               # Barrel exports
│   └── api/
│       └── seen-update/
│           └── route.ts               # API endpoint (Next.js App Router)
├── examples/
│   └── updates/
│       ├── 2024-01-15-initial-release.md
│       └── 2024-02-01-february-updates.md
└── schema/
    └── prisma-addition.prisma         # Database field to add
```

## Tech Stack Requirements

- **Next.js 14+** (App Router)
- **React 18+**
- **TypeScript**
- **Prisma** (or adaptable to any ORM)
- **Framer Motion** (for animations)
- **gray-matter** (for frontmatter parsing)
- **react-markdown** (for rendering details)
- **Tailwind CSS** (or adaptable to any styling)

## Dependencies to Install

```bash
npm install gray-matter framer-motion react-markdown
```

## Customization Points

| Aspect | How to Customize |
|--------|------------------|
| Colors | Edit Tailwind classes in `WhatsNewModal.tsx` |
| Animation | Modify Framer Motion variants |
| Storage key | Change `LOCAL_STORAGE_KEY` in provider |
| Version format | Adjust `ISO_DATE_REGEX` in API route |
| Update folder | Change path in `lib/updates/index.ts` |

## How It Works

```
┌─────────────────────────────────────────────────────────────┐
│                     AUTHOR WORKFLOW                          │
├─────────────────────────────────────────────────────────────┤
│  1. Create markdown file: updates/YYYY-MM-DD-slug.md        │
│  2. Deploy (file goes with your code)                       │
│  3. Users see popup on next login                           │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     RUNTIME FLOW                             │
├─────────────────────────────────────────────────────────────┤
│  Server Component (Layout)                                   │
│    ├── Reads updates/ folder                                │
│    ├── Parses markdown → structured data                    │
│    ├── Gets user's lastSeenUpdateVersion from DB            │
│    └── Passes to <WhatsNewProvider>                         │
│                                                              │
│  Client Component (Provider)                                 │
│    ├── Checks localStorage (instant)                        │
│    ├── Falls back to DB value                               │
│    ├── Compares versions (string comparison)                │
│    └── Shows modal if update is newer                       │
│                                                              │
│  On Dismiss                                                  │
│    ├── Saves to localStorage (instant feedback)             │
│    └── PATCHes API to save to database (persistence)        │
└─────────────────────────────────────────────────────────────┘
```

## License

MIT - Use freely in your projects.
