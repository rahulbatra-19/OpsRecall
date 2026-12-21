import { ChatRequestSchema } from "@/lib/schemas/chat";
import { askQuestion } from "@/lib/chat";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Invalid chat request" }, { status: 400 });
  }

  try {
    const result = await askQuestion(parsed.data);

    return Response.json(result);
  } catch (error) {
    console.error("Chat request failed:", error);

    return Response.json(
      { error: "Failed to generate answer" },
      { status: 500 },
    );
  }
}
