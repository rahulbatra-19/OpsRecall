// Legacy singular endpoint: use the same session guard and scoped query.
import { GET as getDocuments } from "../documents/route";

export async function GET(request: Request) {
  return getDocuments(request);
}
