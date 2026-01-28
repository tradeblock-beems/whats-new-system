// /src/components/whats-new/WhatsNewProvider.tsx
// Client wrapper that handles show/hide logic and tracking

'use client';

import { useState, useEffect } from 'react';
import { WhatsNewModal } from './WhatsNewModal';
import type { Update } from '@/lib/updates/types';

interface WhatsNewProviderProps {
  latestUpdate: Update | null;
  userLastSeenVersion: string | null;
}

// ADAPT: Change this key to be unique to your app
const LOCAL_STORAGE_KEY = 'lastSeenUpdateVersion';

export function WhatsNewProvider({
  latestUpdate,
  userLastSeenVersion,
}: WhatsNewProviderProps) {
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!latestUpdate) return;

    // Check localStorage first for instant feedback (no network delay)
    const localLastSeen = localStorage.getItem(LOCAL_STORAGE_KEY);

    // Use database value if available, fall back to localStorage
    const lastSeen = userLastSeenVersion || localLastSeen;

    // Compare versions - string comparison works for ISO dates
    // "2024-02-01" > "2024-01-15" evaluates to true
    if (!lastSeen || latestUpdate.version > lastSeen) {
      setShowModal(true);
    }
  }, [latestUpdate, userLastSeenVersion]);

  const handleMarkSeen = async (version: string) => {
    // Update localStorage immediately for instant feedback
    localStorage.setItem(LOCAL_STORAGE_KEY, version);

    // Update database for cross-device persistence
    try {
      // ADAPT: Change this endpoint to match your API route
      await fetch('/api/user/seen-update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version }),
      });
    } catch (error) {
      // Log but don't block - localStorage already updated
      console.error('Failed to mark update as seen:', error);
    }

    setShowModal(false);
  };

  // Don't render anything if no update or already dismissed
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
