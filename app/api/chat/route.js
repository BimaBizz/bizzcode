import { COCKPIT_INTERNAL_API_URL, COCKPIT_API_KEY } from "@/config/cockpit";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;
const UID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const ALLOWED_ROLES = new Set(["user", "assistant", "system"]);

export async function POST(req) {
  try {
    const body = await req.json();
    const rawMessages = body?.messages;
    const rawUid = body?.uid;

    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
      return new Response(JSON.stringify({ error: "Invalid messages payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const messages = rawMessages.map((msg) => {
      if (
        !msg ||
        typeof msg !== "object" ||
        !ALLOWED_ROLES.has(msg.role) ||
        typeof msg.content !== "string" ||
        msg.content.length > MAX_MESSAGE_LENGTH
      ) {
        return null;
      }
      return { role: msg.role, content: msg.content };
    });

    if (messages.some((m) => m === null)) {
      return new Response(JSON.stringify({ error: "Invalid message format" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const uid = typeof rawUid === "string" && UID_PATTERN.test(rawUid) ? rawUid : undefined;

    const response = await fetch(`${COCKPIT_INTERNAL_API_URL}/autopilot/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": COCKPIT_API_KEY,
      },
      body: JSON.stringify({ messages, uid, useTools: true }),
    });

    if (!response.ok) {
      return new Response("Failed to fetch from Cockpit", { status: response.status });
    }

    // Proxy the stream back to the client
    return new Response(response.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("Error in Next.js chat proxy route:", error);
    return new Response(JSON.stringify({ error: "Chat request failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
