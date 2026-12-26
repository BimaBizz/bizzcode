import { timingSafeEqual } from "crypto";
import { draftMode } from "next/headers";
import { NextResponse } from "next/server";
import { PREVIEW_SECRET } from "@/config/cockpit";

function safeSlug(slug) {
  if (!slug || typeof slug !== "string") return "/";
  if (!slug.startsWith("/")) return "/";
  if (slug.startsWith("//")) return "/";
  if (slug.includes("\\")) return "/";
  return slug;
}

function isSecretValid(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  const slug = safeSlug(searchParams.get("slug") || "/");

  if (!isSecretValid(secret, PREVIEW_SECRET)) {
    return Response.json({ ok: false, message: "Invalid preview secret" }, { status: 401 });
  }

  const draft = await draftMode();
  draft.enable();

  return NextResponse.redirect(new URL(slug, request.url));
}
