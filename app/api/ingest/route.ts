import { ingestDocument, IngestionError } from "@/lib/ingestion";


const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return Response.json(
      { error: "A valid file is required" },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return Response.json(
      { error: "File exceeds the 5 MB limit" },
      { status: 413 },
    );
  }

  try {
    const result = await ingestDocument(file);

    return Response.json(result, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof IngestionError) {
      return Response.json({ error: error.message }, { status: error.status });
    }

    console.error("Ingestion failed:", error);

    return Response.json(
      { error: "Document ingestion failed" },
      { status: 500 },
    );
  }
}
