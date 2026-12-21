import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      user_id: session.userId,
      full_name: session.fullName,
      role: session.role,
      is_submitted: session.isSubmitted,
      submitted_at: session.submittedAt,
    },
  });
}
