import { ingestDocument, IngestionError } from "@/lib/ingestion";
import { requireWorkspace, workspaceErrorResponse, NO_STORE } from "@/lib/workspace";

// export const runtime = "nodejs";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const workspaceId = requireWorkspace(request);
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: "Invalid form data" }, { status: 400, headers: NO_STORE });
    }

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ error: "A valid file is required" }, { status: 400, headers: NO_STORE });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: "File exceeds the 5 MB limit" }, { status: 413, headers: NO_STORE });
    }

    const result = await ingestDocument(file, workspaceId);
    return Response.json(result, { status: 201, headers: NO_STORE });
  } catch (error) {
    const response = workspaceErrorResponse(error);
    if (response) return response;
    if (error instanceof IngestionError) {
      return Response.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    console.error("Ingestion failed:", error);
    return Response.json({ error: "Document ingestion failed" }, { status: 500, headers: NO_STORE });
  }
}
