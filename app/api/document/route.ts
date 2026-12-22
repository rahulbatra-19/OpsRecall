// Legacy singular endpoint: use the same workspace guard and scoped query.
import { GET as getDocuments } from "../documents/route";

export async function GET(request: Request) {
  return getDocuments(request);
}
