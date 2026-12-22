import { getSupabaseClient } from "@/lib/supabase";
import { requireSession, sessionErrorResponse, NO_STORE } from "@/lib/session";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sessionId = await requireSession(request);
    const { id } = await params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return Response.json({ error: "Invalid document id" }, { status: 400, headers: NO_STORE });
    }

    // Delete only an owned document. The verified cascading FK deletes chunks.
    const { data, error } = await getSupabaseClient()
      .from("documents")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return Response.json({ error: "Document not found" }, { status: 404, headers: NO_STORE });
    }
    return Response.json({ id, deleted: true }, { headers: NO_STORE });
  } catch (error) {
    const response = sessionErrorResponse(error);
    if (response) return response;
    console.error("Failed to delete document:", error);
    return Response.json(
      { error: "Failed to delete document" },
      { status: 500, headers: NO_STORE },
    );
  }
}
