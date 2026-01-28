// /src/lib/updates/index.ts
// Main exports for the updates system

import fs from 'fs';
import path from 'path';
import { parseUpdateMarkdown } from './parser';
import type { Update } from './types';

// In-memory cache for parsed updates
let cachedUpdates: Update[] | null = null;

/**
 * Gets all published updates, sorted by version (most recent first)
 * Results are cached in memory after first read
 *
 * IMPORTANT: This function uses Node.js fs module and can only be
 * called from Server Components or API routes.
 */
export function getAllUpdates(): Update[] {
  if (cachedUpdates) return cachedUpdates;

  // ADAPT: Change this path if your updates folder is elsewhere
  const updatesDir = path.join(process.cwd(), 'updates');

  if (!fs.existsSync(updatesDir)) {
    return [];
  }

  const files = fs.readdirSync(updatesDir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse(); // Most recent first (assumes date-prefixed filenames)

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
 * Returns null if no updates exist
 */
export function getLatestUpdate(): Update | null {
  const updates = getAllUpdates();
  return updates[0] ?? null;
}

// Re-export types for convenience
export type { Update, UpdateSummaryItem } from './types';
