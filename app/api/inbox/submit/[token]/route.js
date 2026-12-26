import { NextResponse } from "next/server";
import { COCKPIT_INTERNAL_API_URL, COCKPIT_API_KEY } from "@/config/cockpit";

const TOKEN_PATTERN = /^[a-zA-Z0-9_-]+$/;

export async function POST(request, context) {
  const { token } = await context.params;

  if (!token || !TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ error: "Invalid form token" }, { status: 400 });
  }

  if (!COCKPIT_INTERNAL_API_URL) {
    return NextResponse.json({ error: "Missing COCKPIT_API_URL configuration" }, { status: 500 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    const fetchOptions = {
      method: "POST",
      headers: {
        "api-key": COCKPIT_API_KEY,
      },
    };

    if (contentType.includes("application/json")) {
      const json = await request.json();
      fetchOptions.body = JSON.stringify(json);
      fetchOptions.headers["Content-Type"] = "application/json";
    } else {
      // Re-route the multipart/form-data or urlencoded fields
      const formData = await request.formData();
      fetchOptions.body = formData;
      // Do not manually set Content-Type for FormData, browser/fetch handles the boundary.
    }

    const targetUrl = `${COCKPIT_INTERNAL_API_URL}/inbox/submit/${encodeURIComponent(token)}`;
    const response = await fetch(targetUrl, fetchOptions);

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Inbox submit proxy error:", error);
    return NextResponse.json({ error: "Failed to submit form to inbox" }, { status: 500 });
  }
}
