// /src/lib/updates/types.ts
// Type definitions for the What's New system

export interface UpdateSummaryItem {
  id: string;           // Generated from title (kebab-case)
  title: string;        // Bold text from bullet
  summary: string;      // Text after the dash
  details: string;      // Markdown content from Details section
}

export interface Update {
  version: string;      // "2024-01-15" (ISO date format)
  title: string;        // Modal header title
  published: boolean;   // false = hidden/draft
  items: UpdateSummaryItem[];
}
