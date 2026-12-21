import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { fetchPanelPng } from "@/lib/panels";

export async function GET(
  _req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { itemId } = await context.params;
  if (!/^item_[a-zA-Z0-9_-]{4,40}$/.test(itemId)) {
    return NextResponse.json({ error: "Invalid panel identifier." }, { status: 400 });
  }

  try {
    const panel = await fetchPanelPng(itemId);
    if (!panel) {
      return NextResponse.json({ error: "Panel image not found." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(panel.buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(panel.buffer.length),
        "Cache-Control": "private, max-age=3600, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${panel.filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load panel image." }, { status: 500 });
  }
}
