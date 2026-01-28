# What's New System - Implementation Guide

A complete guide for implementing the What's New update notifications system in your Next.js application.

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Phase 1: Database Setup](#phase-1-database-setup)
4. [Phase 2: Core Library](#phase-2-core-library)
5. [Phase 3: UI Components](#phase-3-ui-components)
6. [Phase 4: API Endpoint](#phase-4-api-endpoint)
7. [Phase 5: Layout Integration](#phase-5-layout-integration)
8. [Phase 6: Create Your First Update](#phase-6-create-your-first-update)
9. [Testing Checklist](#testing-checklist)
10. [Customization Guide](#customization-guide)
11. [Troubleshooting](#troubleshooting)

---

## Overview

### What This System Does

When you release new features, users see a modal popup on their next login showing what's new. The modal has:
- A title and sparkle icon header
- Collapsible accordion items (summary → expandable details)
- A "Got it!" button to dismiss
- Tracking so users only see each update once

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Markdown files** | No CMS needed, updates ship with code, version controlled |
| **ISO date versions** | String comparison works (`"2024-02-01" > "2024-01-15"`) |
| **Dual storage** | localStorage for instant UX, database for cross-device |
| **Server-side file reading** | Updates loaded at request time, no build step needed |
| **Client component wrapper** | Modal logic needs hooks, but layout can stay Server Component |

### Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                         YOUR PROJECT                                │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  updates/                          ← Markdown files live here       │
│    ├── 2024-01-15-initial.md                                       │
│    └── 2024-02-01-february.md                                      │
│                                                                     │
│  src/lib/updates/                  ← Parsing logic                  │
│    ├── types.ts                                                    │
│    ├── parser.ts                                                   │
│    └── index.ts                                                    │
│                                                                     │
│  src/components/whats-new/         ← UI components                  │
│    ├── WhatsNewModal.tsx                                           │
│    ├── WhatsNewProvider.tsx                                        │
│    └── index.ts                                                    │
│                                                                     │
│  src/app/api/user/seen-update/     ← API endpoint                   │
│    └── route.ts                                                    │
│                                                                     │
│  src/app/(dashboard)/layout.tsx    ← Integration point              │
│                                                                     │
│  prisma/schema.prisma              ← Add lastSeenUpdateVersion      │
│                                                                     │
└────────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

### Required Dependencies

```bash
npm install gray-matter framer-motion react-markdown
```

### Required Stack

- Next.js 14+ with App Router
- React 18+
- TypeScript
- Prisma (or equivalent ORM)
- Tailwind CSS (or adapt styles)
- Authentication system with User model

### Assumed Project Structure

```
your-project/
├── src/
│   ├── app/
│   │   ├── api/
│   │   └── (dashboard)/
│   │       └── layout.tsx      ← Where you'll integrate
│   ├── components/
│   └── lib/
├── prisma/
│   └── schema.prisma
└── updates/                    ← Create this folder
```

---

## Phase 1: Database Setup

### Add Field to User Model

Add this field to your Prisma User model:

```prisma
model User {
  // ... existing fields ...

  lastSeenUpdateVersion String?   // ISO date: "2024-01-15"
}
```

### Run Migration

```bash
npx prisma migrate dev --name add-last-seen-update-version
```

### Alternative: Direct Push (Dev Only)

```bash
npx prisma db push
```

---

## Phase 2: Core Library

### 2.1 Create Types File

**File:** `src/lib/updates/types.ts`

```typescript
export interface UpdateSummaryItem {
  id: string;           // Generated from title (kebab-case)
  title: string;        // Bold text from bullet
  summary: string;      // Text after the dash
  details: string;      // Markdown content from Details section
}

export interface Update {
  version: string;      // "2024-01-15" (ISO date)
  title: string;        // Modal header title
  published: boolean;   // false = hidden/draft
  items: UpdateSummaryItem[];
}
```

### 2.2 Create Parser

**File:** `src/lib/updates/parser.ts`

```typescript
import matter from 'gray-matter';
import type { Update, UpdateSummaryItem } from './types';

/**
 * Converts a string to kebab-case for use as IDs
 */
function toKebabCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

/**
 * Parses summary bullets from the Summary section
 * Format: - **Title** - Description
 */
function parseSummaryBullets(summaryContent: string): Omit<UpdateSummaryItem, 'details'>[] {
  const bulletRegex = /^- \*\*(.+?)\*\* - (.+)$/gm;
  const items: Omit<UpdateSummaryItem, 'details'>[] = [];

  let match;
  while ((match = bulletRegex.exec(summaryContent)) !== null) {
    const title = match[1] ?? '';
    const summary = match[2] ?? '';
    items.push({
      id: toKebabCase(title),
      title,
      summary,
    });
  }

  return items;
}

/**
 * Parses H3 headings and their content from the Details section
 * Returns a map of heading title -> content
 */
function parseDetailsHeadings(detailsContent: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const headingRegex = /### (.+)\n([\s\S]*?)(?=### |$)/g;

  let match;
  while ((match = headingRegex.exec(detailsContent)) !== null) {
    const heading = match[1];
    const content = match[2];
    if (heading && content) {
      sections[heading] = content.trim();
    }
  }

  return sections;
}

/**
 * Parses a markdown update file into a structured Update object
 */
export function parseUpdateMarkdown(markdown: string): Update {
  const { data, content } = matter(markdown);

  // Extract summary items from ## Summary section
  const summaryMatch = content.match(/## Summary\n([\s\S]*?)(?=## Details|$)/);
  const detailsMatch = content.match(/## Details\n([\s\S]*?)$/);

  const summaryItems = parseSummaryBullets(summaryMatch?.[1] || '');
  const detailsMap = parseDetailsHeadings(detailsMatch?.[1] || '');

  // Match summary items with their details
  const items: UpdateSummaryItem[] = summaryItems.map(item => ({
    ...item,
    details: detailsMap[item.title] || '',
  }));

  return {
    version: data.version || 'unknown',
    title: data.title || 'Untitled Update',
    published: data.published ?? false,
    items,
  };
}
```

### 2.3 Create Main Export

**File:** `src/lib/updates/index.ts`

```typescript
import fs from 'fs';
import path from 'path';
import { parseUpdateMarkdown } from './parser';
import type { Update } from './types';

let cachedUpdates: Update[] | null = null;

/**
 * Gets all published updates, sorted by version (most recent first)
 * Results are cached in memory after first read
 */
export function getAllUpdates(): Update[] {
  if (cachedUpdates) return cachedUpdates;

  const updatesDir = path.join(process.cwd(), 'updates');

  if (!fs.existsSync(updatesDir)) {
    return [];
  }

  const files = fs.readdirSync(updatesDir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse(); // Most recent first (date-prefixed filenames)

  cachedUpdates = files
    .map(filename => {
      const content = fs.readFileSync(path.join(updatesDir, filename), 'utf-8');
      try {
        return parseUpdateMarkdown(content);
      } catch {
        console.warn(`Failed to parse update: ${filename}`);
        return null;
      }
    })
    .filter((u): u is Update => u !== null && u.published);

  return cachedUpdates;
}

/**
 * Gets the most recent published update
 */
export function getLatestUpdate(): Update | null {
  const updates = getAllUpdates();
  return updates[0] ?? null;
}

// Re-export types for convenience
export type { Update, UpdateSummaryItem } from './types';
```

---

## Phase 3: UI Components

### 3.1 Create Modal Component

**File:** `src/components/whats-new/WhatsNewModal.tsx`

```typescript
'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ChevronRight, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Update, UpdateSummaryItem } from '@/lib/updates/types';

interface WhatsNewModalProps {
  update: Update;
  isOpen: boolean;
  onClose: () => void;
  onMarkSeen: (version: string) => Promise<void>;
}

interface AccordionItemProps {
  item: UpdateSummaryItem;
  isExpanded: boolean;
  onToggle: () => void;
}

function AccordionItem({ item, isExpanded, onToggle }: AccordionItemProps) {
  return (
    <div className="border-b border-white/10 last:border-b-0">
      <button
        onClick={onToggle}
        className="w-full flex items-start gap-3 py-3 text-left hover:bg-white/5 transition-colors rounded-lg px-2 -mx-2"
      >
        <motion.div
          initial={false}
          animate={{ rotate: isExpanded ? 90 : 0 }}
          transition={{ duration: 0.2 }}
          className="mt-0.5 text-gold-primary"
        >
          {isExpanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </motion.div>
        <div className="flex-1">
          <span className="font-semibold text-white">{item.title}</span>
          <span className="text-muted-foreground ml-1">- {item.summary}</span>
        </div>
      </button>
      <AnimatePresence initial={false}>
        {isExpanded && item.details && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-9 pb-3 pr-2">
              <div className="bg-secondary/50 rounded-lg p-4 text-sm text-muted-foreground prose prose-sm prose-invert max-w-none">
                <ReactMarkdown>{item.details}</ReactMarkdown>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function WhatsNewModal({
  update,
  isOpen,
  onClose,
  onMarkSeen,
}: WhatsNewModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = async () => {
    if (isClosing) return;
    setIsClosing(true);
    await onMarkSeen(update.version);
    onClose();
    setIsClosing(false);
  };

  const handleToggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[500px] bg-secondary border-white/10">
        <DialogHeader className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-gold-primary" />
            <span className="text-sm font-medium text-gold-primary">
              What&apos;s New
            </span>
          </div>
          <DialogTitle className="text-xl">{update.title}</DialogTitle>
        </DialogHeader>

        <div className="py-4 max-h-[60vh] overflow-y-auto">
          {update.items.map((item) => (
            <AccordionItem
              key={item.id}
              item={item}
              isExpanded={expandedId === item.id}
              onToggle={() => handleToggle(item.id)}
            />
          ))}
        </div>

        <DialogFooter>
          <Button
            onClick={handleClose}
            disabled={isClosing}
            className="w-full sm:w-auto bg-gold-primary hover:bg-gold-light text-black font-semibold"
          >
            Got it!
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 3.2 Create Provider Component

**File:** `src/components/whats-new/WhatsNewProvider.tsx`

```typescript
'use client';

import { useState, useEffect } from 'react';
import { WhatsNewModal } from './WhatsNewModal';
import type { Update } from '@/lib/updates/types';

interface WhatsNewProviderProps {
  latestUpdate: Update | null;
  userLastSeenVersion: string | null;
}

const LOCAL_STORAGE_KEY = 'lastSeenUpdateVersion';

export function WhatsNewProvider({
  latestUpdate,
  userLastSeenVersion,
}: WhatsNewProviderProps) {
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!latestUpdate) return;

    // Check localStorage first for instant feedback
    const localLastSeen = localStorage.getItem(LOCAL_STORAGE_KEY);
    const lastSeen = userLastSeenVersion || localLastSeen;

    // Compare versions (string comparison works for ISO dates)
    if (!lastSeen || latestUpdate.version > lastSeen) {
      setShowModal(true);
    }
  }, [latestUpdate, userLastSeenVersion]);

  const handleMarkSeen = async (version: string) => {
    // Update localStorage immediately for instant feedback
    localStorage.setItem(LOCAL_STORAGE_KEY, version);

    // Update database
    try {
      await fetch('/api/user/seen-update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version }),
      });
    } catch (error) {
      console.error('Failed to mark update as seen:', error);
    }

    setShowModal(false);
  };

  if (!latestUpdate || !showModal) return null;

  return (
    <WhatsNewModal
      update={latestUpdate}
      isOpen={showModal}
      onClose={() => handleMarkSeen(latestUpdate.version)}
      onMarkSeen={handleMarkSeen}
    />
  );
}
```

### 3.3 Create Barrel Export

**File:** `src/components/whats-new/index.ts`

```typescript
export { WhatsNewModal } from './WhatsNewModal';
export { WhatsNewProvider } from './WhatsNewProvider';
```

---

## Phase 4: API Endpoint

**File:** `src/app/api/user/seen-update/route.ts`

```typescript
import { NextResponse } from 'next/server';
// ADAPT: Import your auth helper
import { getServerUser } from '@/lib/auth';
// ADAPT: Import your database client
import { prisma } from '@/lib/db';

// ISO date format regex: YYYY-MM-DD
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function PATCH(request: Request) {
  // ADAPT: Get authenticated user using your auth system
  const user = await getServerUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { version } = body;

    // Validate version format
    if (!version || typeof version !== 'string' || !ISO_DATE_REGEX.test(version)) {
      return NextResponse.json(
        { error: 'Invalid version format. Expected YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenUpdateVersion: version },
      select: { lastSeenUpdateVersion: true },
    });

    return NextResponse.json({
      success: true,
      lastSeenUpdateVersion: updatedUser.lastSeenUpdateVersion,
    });
  } catch (error) {
    console.error('Error updating lastSeenUpdateVersion:', error);
    return NextResponse.json(
      { error: 'Failed to update seen version' },
      { status: 500 }
    );
  }
}
```

---

## Phase 5: Layout Integration

Add the provider to your dashboard/authenticated layout:

**File:** `src/app/(dashboard)/layout.tsx`

```typescript
// Add these imports
import { getLatestUpdate } from '@/lib/updates';
import { WhatsNewProvider } from '@/components/whats-new';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ADAPT: Get your authenticated user with lastSeenUpdateVersion
  const user = await getAuthenticatedUser();

  // Get latest update (server-side, cached)
  const latestUpdate = getLatestUpdate();

  return (
    <div>
      {/* Your existing layout */}
      {children}

      {/* Add the What's New provider */}
      <WhatsNewProvider
        latestUpdate={latestUpdate}
        userLastSeenVersion={user?.lastSeenUpdateVersion ?? null}
      />
    </div>
  );
}
```

---

## Phase 6: Create Your First Update

### Create Updates Folder

```bash
mkdir updates
```

### Create Your First Update File

**File:** `updates/2024-01-15-initial-release.md`

```markdown
---
version: "2024-01-15"
title: "Welcome to Our App!"
published: true
---

## Summary

- **Feature One** - A brief description of this amazing feature
- **Feature Two** - Another great thing you can now do
- **Getting Started** - Quick tips to help you get up and running

## Details

### Feature One

Here's a more detailed explanation of Feature One. You can use full markdown here:

- Bullet points work
- **Bold** and *italic* text
- Code blocks too

This section expands when users click on the summary item.

### Feature Two

Explain Feature Two in detail here. Users will see this when they expand the accordion.

### Getting Started

Give users some tips to get started with your app:

1. First, do this
2. Then try this
3. Finally, explore this feature

We're excited to have you on board!
```

### Update File Format Rules

```markdown
---
version: "YYYY-MM-DD"     # REQUIRED: ISO date, used for comparison
title: "Update Title"      # REQUIRED: Shown in modal header
published: true            # REQUIRED: false = hidden/draft
---

## Summary

- **Feature Title** - Brief one-line description (shown collapsed)
- **Another Feature** - Keep summaries under 100 characters

## Details

### Feature Title

Full markdown explanation. This title MUST match the Summary bullet exactly.
Supports all markdown: lists, bold, code blocks, etc.

### Another Feature

Another detailed explanation matching the second summary bullet.
```

**Critical Rules:**
1. Filename must be `YYYY-MM-DD-slug.md` (ensures sort order)
2. Version in frontmatter must be `YYYY-MM-DD` format
3. Summary bullet titles **must exactly match** Details H3 headings
4. Set `published: false` to hide draft updates

---

## Testing Checklist

### Manual Testing

- [ ] Create an update file with `published: true`
- [ ] Log in as a user who hasn't seen the update
- [ ] Modal appears automatically
- [ ] Accordion items expand/collapse correctly
- [ ] ReactMarkdown renders details properly
- [ ] "Got it!" button dismisses modal
- [ ] Refresh page - modal does NOT reappear
- [ ] Clear localStorage, refresh - modal reappears (falls back to DB)
- [ ] Log in on different device - modal does NOT appear (DB tracked)

### Edge Cases

- [ ] No updates exist - no error, no modal
- [ ] Update with `published: false` - not shown
- [ ] Malformed markdown file - logged warning, skipped
- [ ] User with no `lastSeenUpdateVersion` (new user) - sees modal
- [ ] Multiple updates - only latest shown

---

## Customization Guide

### Change Accent Color

In `WhatsNewModal.tsx`, replace `text-gold-primary` and `bg-gold-primary` with your brand color:

```typescript
// Before
<Sparkles className="h-5 w-5 text-gold-primary" />
<Button className="bg-gold-primary hover:bg-gold-light">

// After (example: blue)
<Sparkles className="h-5 w-5 text-blue-500" />
<Button className="bg-blue-600 hover:bg-blue-500">
```

### Change Storage Key

In `WhatsNewProvider.tsx`:

```typescript
const LOCAL_STORAGE_KEY = 'myApp_lastSeenUpdateVersion';
```

### Change Updates Folder Location

In `src/lib/updates/index.ts`:

```typescript
const updatesDir = path.join(process.cwd(), 'content/updates');
```

### Add Light Theme Support

The modal uses dark theme classes. For light theme, adjust:

```typescript
// In WhatsNewModal.tsx
<DialogContent className="sm:max-w-[500px] bg-white border-gray-200">
  {/* Update text colors */}
  <span className="text-gray-900">{item.title}</span>
  <span className="text-gray-600">{item.summary}</span>
```

### Disable Animations

Remove Framer Motion usage:

```typescript
// Replace motion.div with regular div
// Remove AnimatePresence wrapper
// Remove animate/initial/exit props
```

---

## Troubleshooting

### Modal Not Appearing

1. Check `published: true` in frontmatter
2. Check version format is `YYYY-MM-DD`
3. Check file is in `updates/` folder at project root
4. Check filename ends with `.md`
5. Clear localStorage: `localStorage.removeItem('lastSeenUpdateVersion')`

### Accordion Not Expanding

1. Check Summary bullet title matches Details H3 heading exactly
2. Check for extra spaces or different punctuation

### Database Not Updating

1. Check API route path matches fetch URL
2. Check authentication is working in API route
3. Check Prisma migration ran successfully

### Server Error: "fs not found"

The `lib/updates/index.ts` uses Node.js `fs` module. Ensure:
1. It's only imported in Server Components
2. `WhatsNewProvider` receives data as props (not importing directly)

### Hydration Mismatch

If you see hydration errors:
1. Ensure `WhatsNewProvider` has `'use client'` directive
2. localStorage check is inside `useEffect`, not during render

---

## Quick Reference

| Task | Location |
|------|----------|
| Add new update | Create `updates/YYYY-MM-DD-slug.md` |
| Hide update | Set `published: false` in frontmatter |
| Change colors | `src/components/whats-new/WhatsNewModal.tsx` |
| Change storage key | `src/components/whats-new/WhatsNewProvider.tsx` |
| Change API route | `src/app/api/user/seen-update/route.ts` |
| Debug parsing | Add `console.log` in `lib/updates/parser.ts` |

---

## Support

Questions? Check the code comments or reach out to the original implementer.
