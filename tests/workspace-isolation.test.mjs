// Run with Node 22.13+ or Node 24: node --test tests/workspace-isolation.test.mjs
// Tests actual TypeScript functions with dependency-injected browser/DB mocks.
// Live PostgreSQL checks are in supabase/tests/workspace_isolation.sql.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { createHash, randomUUID } from "node:crypto";

function load(path, dependencies, exports) {
  const source = readFileSync(new URL("../" + path, import.meta.url), "utf8")
    .replace(/^import\s+[\s\S]*?;\r?\n/gm, "")
    .replace(/^export\s+/gm, "");
  const js = stripTypeScriptTypes(source, { mode: "transform" });
  return new Function(...Object.keys(dependencies), js + "\nreturn { " + exports.join(",") + " };")(
    ...Object.values(dependencies),
  );
}

function fakeDatabase() {
  const rows = { documents: [], document_chunks: [] };
  let nextId = 0;

  class Query {
    constructor(table) { this.table = table; this.filters = []; this.action = "select"; }
    select() { return this; }
    order() { return this; }
    eq(key, val) { this.filters.push(row => row[key] === val); return this; }
    insert(values) { this.action = "insert"; this.values = values; return this; }
    delete() { this.action = "delete"; return this; }
    execute() {
      const table = rows[this.table];
      if (this.action === "insert") {
        const added = (Array.isArray(this.values) ? this.values : [this.values])
          .map(row => ({ id: "mock-" + ++nextId, ...row }));
        table.push(...added);
        return added;
      }
      const selected = table.filter(row => this.filters.every(f => f(row)));
      if (this.action === "delete") rows[this.table] = table.filter(row => !selected.includes(row));
      return selected;
    }
    async maybeSingle() { return { data: this.execute()[0] ?? null, error: null }; }
    async single() { return { data: this.execute()[0], error: null }; }
    then(resolve, reject) { return Promise.resolve({ data: this.execute(), error: null }).then(resolve, reject); }
  }

  return { rows, client: { from: table => new Query(table) } };
}

function serverSetup() {
  const db = fakeDatabase();
  const deps = { createHash, getSupabaseClient: () => db.client };
  const workspace = load("lib/workspace.ts", deps, [
    "requireWorkspace", "WorkspaceError", "workspaceErrorResponse", "NO_STORE",
  ]);
  return { db, workspace, deps, routeDeps: { ...deps, ...workspace } };
}

function request(id) {
  return new Request("https://opsrecall.test/api/documents", {
    headers: id ? { "x-opsrecall-workspace": id } : {},
  });
}

test("workspace IDs are validated, hashed, and never stored raw", () => {
  const { workspace } = serverSetup();
  const a = randomUUID();
  const b = randomUUID();
  const key = workspace.requireWorkspace(request(a));
  assert.equal(key, createHash("sha256").update(a).digest("hex"));
  assert.notEqual(key, a);
  assert.notEqual(key, workspace.requireWorkspace(request(b)));
  assert.throws(() => workspace.requireWorkspace(request()), workspace.WorkspaceError);
  assert.throws(() => workspace.requireWorkspace(request("wrong-id")), workspace.WorkspaceError);
});

test("documents are listed and deleted only under the validated workspace; legacy rows stay hidden", async () => {
  const { db, workspace, routeDeps } = serverSetup();
  const a = randomUUID();
  const b = randomUUID();
  const docA = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
  const docB = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
  db.rows.documents.push(
    { id: docA, filename: "A", workspace_id: workspace.requireWorkspace(request(a)) },
    { id: docB, filename: "B", workspace_id: workspace.requireWorkspace(request(b)) },
    { id: "legacy", filename: "old", workspace_id: null },
  );
  const { GET } = load("app/api/documents/route.ts", routeDeps, ["GET"]);
  const legacy = load("app/api/document/route.ts", { getDocuments: GET }, ["GET"]);
  const { DELETE } = load("app/api/documents/[id]/route.ts", routeDeps, ["DELETE"]);

  assert.deepEqual((await (await GET(request(a))).json()).map(x => x.id), [docA]);
  assert.deepEqual((await (await legacy.GET(request(b))).json()).map(x => x.id), [docB]);
  assert.equal((await GET(request())).status, 401);
  assert.equal((await DELETE(request(a), { params: Promise.resolve({ id: docB }) })).status, 404);
  assert.equal(db.rows.documents.length, 3);
  assert.equal((await DELETE(request(a), { params: Promise.resolve({ id: docA }) })).status, 200);
  assert.deepEqual(db.rows.documents.map(x => x.id), [docB, "legacy"]);
});

test("ingestion associates uploads and duplicate detection with the workspace", async () => {
  const { db, workspace, deps } = serverSetup();
  const a = workspace.requireWorkspace(request(randomUUID()));
  const b = workspace.requireWorkspace(request(randomUUID()));
  const { ingestDocument, IngestionError } = load("lib/ingestion.ts", {
    ...deps,
    extractText: async () => [{ content: "sample", metadata: {} }],
    chunkText: () => [{ content: "sample", chunkIndex: 0, metadata: {} }],
    generateDocumentEmbeddings: async () => [[1, 0]],
  }, ["ingestDocument", "IngestionError"]);

  const file = new File(["same bytes"], "sample.txt");
  await ingestDocument(file, a);
  await ingestDocument(file, b);
  await assert.rejects(ingestDocument(file, a), e => e instanceof IngestionError && e.status === 409);
  assert.deepEqual(db.rows.documents.map(x => x.workspace_id), [a, b]);
  assert.equal(db.rows.document_chunks.length, 2);
});

test("hybrid and missing-RPC fallback both require the validated workspace filter", async () => {
  const calls = [];
  const { retrieveChunks } = load("lib/retrieval.ts", {
    generateQueryEmbedding: async () => [1, 0],
    getSupabaseClient: () => ({
      rpc: async (name, args) => {
        calls.push({ name, args });
        return name === "hybrid_match_document_chunks"
          ? { error: { code: "PGRST202" } }
          : { data: [], error: null };
      },
    }),
    console: { warn() {} },
  }, ["retrieveChunks"]);
  await retrieveChunks("refund", "owned-workspace", 5, "selected-document");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].name, "hybrid_match_document_chunks");
  assert.equal(calls[1].name, "match_document_chunks");
  for (const { args } of calls) {
    assert.equal(args.filter_workspace_id, "owned-workspace");
    assert.equal(args.filter_document_id, "selected-document");
  }
});

test("one browser-generated workspace per page; refreshes and new tabs get new IDs", async () => {
  const headers = [];
  let created = 0;
  const fetch = async (_url, init) => {
    headers.push(init.headers.get("x-opsrecall-workspace"));
    return Response.json([]);
  };
  function browserPage() {
    return load("lib/api.ts", {
      fetch,
      crypto: { randomUUID() { created++; return randomUUID(); } },
    }, ["getDocuments"]);
  }
  const a = browserPage();
  await Promise.all([a.getDocuments(), a.getDocuments()]);
  assert.equal(created, 1);
  assert.equal(headers[0], headers[1]);
  await browserPage().getDocuments(); // New tab
  await browserPage().getDocuments(); // Full refresh
  assert.equal(created, 3);
  assert.equal(new Set(headers).size, 3);
  for (const header of headers) assert.match(header, /^[0-9a-f-]{36}$/);
});
