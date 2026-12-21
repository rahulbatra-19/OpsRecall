import { getSupabaseClient } from "@/lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      // Older schemas may not have created_at; fall back to an unordered select.
      const fallback = await supabase.from("documents").select("*");

      if (fallback.error) {
        return Response.json({ error: fallback.error.message }, { status: 500 });
      }

      return Response.json(fallback.data ?? []);
    }

    return Response.json(data ?? []);
  } catch (error) {
    console.error("Failed to list documents:", error);

    return Response.json(
      { error: "Failed to load documents" },
      { status: 500 },
    );
  }
}
