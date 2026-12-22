// Run with Node 22.13+ or Node 24: node --test tests/session-isolation.test.mjs
// Tests actual TypeScript functions with dependency-injected browser/DB mocks.
// Live PostgreSQL checks are in supabase/tests/session_isolation.sql.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { createHash, randomBytes, webcrypto } from "node:crypto";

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
  const rows = { sessions: [], documents: [], document_chunks: [] };
  let nextId = 0;

  class Query {
    constructor(table) { this.table = table; this.filters = []; this.action = "select"; }
    select() { return this; }
    order() { return this; }
    eq(key, val) { this.filters.push(row => row[key] === val); return this; }
    gt(key, val) { this.filters.push(row => row[key] > val); return this; }
    update(values) { this.action = "update"; this.values = values; return this; }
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
      if (this.action === "update") selected.forEach(row => Object.assign(row, this.values));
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
  const deps = { createHash, randomBytes, getSupabaseClient: () => db.client };
  const session = load("lib/session.ts", deps, [
    "createSession", "requireSession", "SessionError", "sessionErrorResponse", "NO_STORE",
  ]);
  return { db, session, deps, routeDeps: { ...deps, ...session } };
}

function request(token) {
  return new Request("https://opsrecall.test/api/documents", {
    headers: token ? { "x-opsrecall-session": token } : {},
  });
}

test("tokens are random, stored as hashes, and expired/missing sessions cannot renew", async () => {
  const { db, session } = serverSetup();
  const a = await session.createSession();
  const b = await session.createSession();
  assert.match(a.token, /^[0-9a-f]{64}$/);
  assert.notEqual(a.token, b.token);
  assert.equal(db.rows.sessions[0].token_hash, createHash("sha256").update(a.token).digest("hex"));
  assert.notEqual(db.rows.sessions[0].token_hash, a.token);
  assert.equal(await session.requireSession(request(a.token)), db.rows.sessions[0].id);
  await assert.rejects(session.requireSession(request()), session.SessionError);
  await assert.rejects(session.requireSession(request("0".repeat(64))), session.SessionError);
  db.rows.sessions[0].expires_at = new Date(0).toISOString();
  await assert.rejects(session.requireSession(request(a.token)), session.SessionError);
  assert.equal(db.rows.sessions[0].expires_at, new Date(0).toISOString());
});

test("documents are listed and deleted only under the validated session; legacy rows stay hidden", async () => {
  const { db, session, routeDeps } = serverSetup();
  const a = await session.createSession();
  const b = await session.createSession();
  const docA = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
  const docB = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
  db.rows.documents.push(
    { id: docA, filename: "A", session_id: db.rows.sessions[0].id },
    { id: docB, filename: "B", session_id: db.rows.sessions[1].id },
    { id: "legacy", filename: "old", session_id: null },
  );
  const { GET } = load("app/api/documents/route.ts", routeDeps, ["GET"]);
  const legacy = load("app/api/document/route.ts", { getDocuments: GET }, ["GET"]);
  const { DELETE } = load("app/api/documents/[id]/route.ts", routeDeps, ["DELETE"]);

  assert.deepEqual((await (await GET(request(a.token))).json()).map(x => x.id), [docA]);
  assert.deepEqual((await (await legacy.GET(request(b.token))).json()).map(x => x.id), [docB]);
  assert.equal((await GET(request())).status, 401);
  assert.equal((await DELETE(request(a.token), { params: Promise.resolve({ id: docB }) })).status, 404);
  assert.equal(db.rows.documents.length, 3);
  assert.equal((await DELETE(request(a.token), { params: Promise.resolve({ id: docA }) })).status, 200);
  assert.deepEqual(db.rows.documents.map(x => x.id), [docB, "legacy"]);
});

test("ingestion associates uploads and duplicate detection with the session", async () => {
  const { db, session, deps } = serverSetup();
  await session.createSession();
  await session.createSession();
  const a = db.rows.sessions[0].id;
  const b = db.rows.sessions[1].id;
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
  assert.deepEqual(db.rows.documents.map(x => x.session_id), [a, b]);
  assert.equal(db.rows.document_chunks.length, 2);
});

test("hybrid and missing-RPC fallback both require the validated session filter", async () => {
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
  await retrieveChunks("refund", "owned-session", 5, "selected-document");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].name, "hybrid_match_document_chunks");
  assert.equal(calls[1].name, "match_document_chunks");
  for (const { args } of calls) {
    assert.equal(args.filter_session_id, "owned-session");
    assert.equal(args.filter_document_id, "selected-document");
  }
});

test("browser token creation is shared within a tab; duplicated tabs get different tokens", async () => {
  const tokens = new Set();
  const held = new Set();
  let created = 0;
  const locks = {
    async request(name, _options, callback) {
      if (held.has(name)) return callback(null);
      held.add(name);
      try { return await callback({ name }); }
      finally { held.delete(name); }
    },
  };
  const fetch = async (_url, init) => {
    if (init.method === "POST") {
      const token = (++created).toString(16).padStart(64, "0");
      tokens.add(token);
      return Response.json({ token }, { status: 201 });
    }
    const token = init.headers["x-opsrecall-session"];
    if (!tokens.has(token)) return new Response(null, { status: 401 });
    if (init.method === "DELETE") tokens.delete(token);
    return Response.json({ active: true });
  };
  function browserTab(storage = new Map(), supportsLocks = true) {
    return {
      storage,
      client: load("lib/session-client.ts", {
        navigator: supportsLocks ? { locks } : {},
        crypto: webcrypto,
        sessionStorage: {
          getItem: key => storage.get(key) ?? null,
          setItem: (key, value) => storage.set(key, value),
          removeItem: key => storage.delete(key),
        },
        fetch,
        window: { location: { reload() {} } },
      }, ["getWorkspaceToken", "endWorkspace", "renewWorkspace"]),
    };
  }
  const a = browserTab();
  const [aToken, aAgain] = await Promise.all([a.client.getWorkspaceToken(), a.client.getWorkspaceToken()]);
  assert.equal(aToken, aAgain);
  assert.equal(created, 1);
  // Real tab duplication can copy the browser session storage. It can't claim
  // the same lock while the original page holds it.
  const b = browserTab(new Map(a.storage));
  const bToken = await b.client.getWorkspaceToken();
  assert.notEqual(aToken, bToken);
  assert.equal(created, 2);
  assert.ok([...held].every(name => !name.includes(aToken) && !name.includes(bToken)));
  // A normal reload releases the prior document's lock; validate and reuse A.
  const aLock = "opsrecall-workspace:" + createHash("sha256").update(aToken).digest("hex");
  held.delete(aLock);
  const refreshed = browserTab(a.storage);
  assert.equal(await refreshed.client.getWorkspaceToken(), aToken);
  assert.equal(created, 2);
  await refreshed.client.endWorkspace();
  assert.equal(tokens.has(aToken), false);
  assert.equal(tokens.has(bToken), true);
  assert.equal(a.storage.size, 0);
  // Without Web Locks, never reuse a stored token; use memory only.
  const c = browserTab(new Map(b.storage), false);
  assert.notEqual(await c.client.getWorkspaceToken(), bToken);
  assert.equal(c.storage.size, 0);
});
