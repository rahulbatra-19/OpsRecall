import { getSupabaseClient } from "@/lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("documents").select("*");

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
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
