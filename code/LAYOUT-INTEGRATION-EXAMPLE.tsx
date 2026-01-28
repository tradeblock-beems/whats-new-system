// Example layout integration
// This shows how to add the WhatsNewProvider to your dashboard layout

// ============================================================
// /src/app/(dashboard)/layout.tsx
// ============================================================

import { getLatestUpdate } from '@/lib/updates';
import { WhatsNewProvider } from '@/components/whats-new';
// ADAPT: Import your auth helpers and database client
// import { getServerUser } from '@/lib/auth';
// import { prisma } from '@/lib/db';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ============================================================
  // ADAPT: Get authenticated user with lastSeenUpdateVersion
  // ============================================================

  // Example with Prisma + custom auth:
  // const authUser = await getServerUser();
  // const dbUser = authUser ? await prisma.user.findUnique({
  //   where: { id: authUser.id },
  //   select: { lastSeenUpdateVersion: true }
  // }) : null;

  // Example with NextAuth + Prisma:
  // const session = await getServerSession(authOptions);
  // const dbUser = session?.user?.id ? await prisma.user.findUnique({
  //   where: { id: session.user.id },
  //   select: { lastSeenUpdateVersion: true }
  // }) : null;

  // Placeholder - replace with your auth
  const dbUser = null as { lastSeenUpdateVersion: string | null } | null;

  // ============================================================
  // Get latest update (server-side, cached in memory)
  // ============================================================
  const latestUpdate = getLatestUpdate();

  // ============================================================
  // Render layout with WhatsNewProvider
  // ============================================================
  return (
    <div className="min-h-screen">
      {/* Your existing layout structure */}
      <header>{/* Your header */}</header>

      <main>
        {children}
      </main>

      {/* Add WhatsNewProvider at the end of your layout */}
      {/* It renders a modal, so position doesn't matter much */}
      <WhatsNewProvider
        latestUpdate={latestUpdate}
        userLastSeenVersion={dbUser?.lastSeenUpdateVersion ?? null}
      />
    </div>
  );
}

// ============================================================
// KEY POINTS:
// ============================================================
//
// 1. This is a SERVER Component (async function)
//    - getLatestUpdate() uses fs.readFileSync (server-only)
//    - Database queries happen server-side
//
// 2. WhatsNewProvider is a CLIENT Component
//    - It receives data as props from the server
//    - Handles modal state, localStorage, and API calls client-side
//
// 3. The provider returns null if:
//    - No updates exist
//    - User has already seen the latest update
//
// 4. When user dismisses the modal:
//    - localStorage updated immediately (instant UX)
//    - API called to update database (cross-device sync)
