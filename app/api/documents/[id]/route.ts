import { getSupabaseClient } from "@/lib/supabase";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id) {
    return Response.json({ error: "Document id is required" }, { status: 400 });
  }

  try {
    const supabase = getSupabaseClient();

    const { data: existing, error: lookupError } = await supabase
      .from("documents")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      return Response.json({ error: lookupError.message }, { status: 500 });
    }

    if (!existing) {
      return Response.json({ error: "Document not found" }, { status: 404 });
    }

    const { error: chunkError } = await supabase
      .from("document_chunks")
      .delete()
      .eq("document_id", id);

    if (chunkError) {
      return Response.json({ error: chunkError.message }, { status: 500 });
    }

    const { error: documentError } = await supabase
      .from("documents")
      .delete()
      .eq("id", id);

    if (documentError) {
      return Response.json({ error: documentError.message }, { status: 500 });
    }

    return Response.json({ id, deleted: true });
  } catch (error) {
    console.error("Failed to delete document:", error);

    return Response.json(
      { error: "Failed to delete document" },
      { status: 500 },
    );
  }
}
