import { ChatRequestSchema } from "@/lib/schemas/chat";
import { askQuestion } from "@/lib/chat";
import { requireWorkspace, workspaceErrorResponse, NO_STORE } from "@/lib/workspace";

export async function POST(request: Request) {
  try {
    const workspaceId = requireWorkspace(request);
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

    // The workspace key is derived from the private browser ID, never from the body.
    return Response.json(await askQuestion(parsed.data, workspaceId), { headers: NO_STORE });
  } catch (error) {
    const response = workspaceErrorResponse(error);
    if (response) return response;
    console.error("Chat request failed:", error);
    return Response.json(
      { error: "Failed to generate answer" },
      { status: 500, headers: NO_STORE },
    );
  }
}
