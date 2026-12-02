import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

// Serves everything saveUploadedFile() writes to public/uploads/** through a
// real route instead of Next's built-in public-folder static serving.
//
// Next's standalone server resolves public/ file paths once and doesn't
// revisit that resolution later — a file saved to public/uploads/* AFTER
// the server process started 404s for the rest of that process's life, no
// matter how long it's actually been sitting on disk. Every upload feature
// (customer photos, gift card receipts, product images) writes at runtime,
// long after boot, so this isn't an edge case — it's every upload. A plain
// route handler reads the file fresh from disk on every request instead,
// which sidesteps that stale resolution entirely.
const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(_request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;

  // Each segment must be a plain filename/dirname component — no traversal.
  if (segments.length === 0 || segments.some((s) => !s || s === "." || s === ".." || s.includes("/") || s.includes("\\"))) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const ext = path.extname(segments[segments.length - 1]).toLowerCase();
  const contentType = CONTENT_TYPE_BY_EXTENSION[ext];
  if (!contentType) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const filePath = path.join(process.cwd(), "public", "uploads", ...segments);
  try {
    const data = await readFile(filePath);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("No encontrado", { status: 404 });
  }
}
