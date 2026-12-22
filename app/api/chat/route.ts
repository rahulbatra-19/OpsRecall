import { ChatRequestSchema } from "@/lib/schemas/chat";
import { askQuestion } from "@/lib/chat";
import { requireSession, sessionErrorResponse, NO_STORE } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const sessionId = await requireSession(request);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
    }

    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid chat request" }, { status: 400, headers: NO_STORE });
    }

    // The session ID is obtained from the validated token, never from the body.
    return Response.json(await askQuestion(parsed.data, sessionId), { headers: NO_STORE });
  } catch (error) {
    const response = sessionErrorResponse(error);
    if (response) return response;
    console.error("Chat request failed:", error);
    return Response.json(
      { error: "Failed to generate answer" },
      { status: 500, headers: NO_STORE },
    );
  }
}
