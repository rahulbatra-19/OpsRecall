import { getSupabaseClient } from "@/lib/supabase";
import { requireWorkspace, workspaceErrorResponse, NO_STORE } from "@/lib/workspace";

export async function GET(request: Request) {
  try {
    const workspaceId = requireWorkspace(request);
    const { data, error } = await getSupabaseClient()
      .from("documents")
      .select("id, filename, file_type, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return Response.json(data ?? [], { headers: NO_STORE });
  } catch (error) {
    const response = workspaceErrorResponse(error);
    if (response) return response;
    console.error("Failed to list documents:", error);
    return Response.json(
      { error: "Failed to load documents" },
      { status: 500, headers: NO_STORE },
    );
  }
}
