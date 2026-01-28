// /src/app/api/user/seen-update/route.ts
// API endpoint to mark an update as seen (saves to database)

import { NextResponse } from 'next/server';
// ADAPT: Import your authentication helper
// Example with Supabase:
// import { createServerSupabaseClient } from '@/lib/supabase/server';
// Example with NextAuth:
// import { getServerSession } from 'next-auth';
// import { authOptions } from '@/lib/auth';

// ADAPT: Import your database client
// import { prisma } from '@/lib/db';

// ISO date format regex: YYYY-MM-DD
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function PATCH(request: Request) {
  // ============================================================
  // ADAPT: Replace this section with your auth implementation
  // ============================================================

  // Example with Supabase:
  // const supabase = await createServerSupabaseClient();
  // const { data: { user } } = await supabase.auth.getUser();

  // Example with NextAuth:
  // const session = await getServerSession(authOptions);
  // const user = session?.user;

  // Placeholder - replace with your auth
  const user = null; // await getAuthenticatedUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ============================================================
  // Main logic (usually no changes needed)
  // ============================================================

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

    // ============================================================
    // ADAPT: Replace this section with your database implementation
    // ============================================================

    // Example with Prisma:
    // const updatedUser = await prisma.user.update({
    //   where: { id: user.id },
    //   data: { lastSeenUpdateVersion: version },
    //   select: { lastSeenUpdateVersion: true },
    // });

    // Example with Drizzle:
    // await db.update(users)
    //   .set({ lastSeenUpdateVersion: version })
    //   .where(eq(users.id, user.id));

    // Placeholder - replace with your database call
    const updatedUser = { lastSeenUpdateVersion: version };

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
