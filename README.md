# OpsRecall

**Chat with your business knowledge, not just a generic chatbot.**

OpsRecall is a lightweight, source-grounded knowledge assistant for internal business documentation. Upload API guides, SOPs, troubleshooting documents, incident reports or support policies, then ask questions in natural language and inspect the passages used to generate each answer.

I built OpsRecall as a practical learning project to explore retrieval-augmented generation (RAG), PostgreSQL, Supabase, vector search and full-stack Next.js. The aim is a useful, understandable MVP rather than a production SaaS platform.

## What it can do

- Upload and extract text from **PDF, TXT and Markdown** files.
- Manage an uploaded document library: list and delete documents.
- Detect exact duplicate uploads using a SHA-256 content hash.
- Split extracted text into overlapping chunks, preserving page/section metadata when available.
- Generate and store 768-dimensional Gemini embeddings in PostgreSQL with pgvector.
- Search semantically, with optional hybrid keyword + vector search when its database migration is installed.
- Ask follow-up questions using the current conversation's history.
- Generate context-grounded answers and display numbered source references, filenames and retrieved passages.
- Use a separate search mode with optional document filtering.
- Export the current conversation using the browser's print / Save as PDF dialog.

The UI exposes a chat and a search workspace at `/workspace`. Conversations are tab-local React state. Each visitor gets a temporary, anonymous workspace: a server-issued bearer token identifies the session, document access is scoped server-side, and Supabase removes expired sessions and their documents. There are no user accounts or billing.

## Architecture

```mermaid
flowchart LR
    UI["Next.js workspace"] --> API["Next.js route handlers"]
    API --> ING["Ingestion pipeline"]
    ING --> EMB["Gemini embeddings"]
    ING --> DB[("Supabase PostgreSQL + pgvector")]
    API --> CHAT["Chat orchestration"]
    CHAT --> REWRITE["Gemini query rewriting"]
    CHAT --> RET["Retrieval"]
    RET --> EMB
    RET --> DB
    CHAT --> GEN["Gemini answer generation"]
    GEN --> CHAT
    CHAT --> API
    API --> UI
```

### Ingestion

```mermaid
flowchart TD
    A["Upload file"] --> B["Validate type, size and hash"]
    B --> C["Extract text and metadata"]
    C --> D["Chunk text with overlap"]
    D --> E["Generate embeddings in batches"]
    E --> F["Insert document metadata"]
    F --> G["Bulk insert chunks and vectors"]
```

Each document is split into roughly 1,000-character chunks with 150-character overlap. Chunk boundaries prefer whitespace, and PDF pages and Markdown heading sections are retained in metadata. Embeddings are generated in batches of ten. The original PDF binary is not stored by this pipeline; the extracted content and metadata are stored.

### Retrieval and answer generation

```mermaid
flowchart TD
    A["Question + recent chat history"] --> B["Rewrite follow-up as standalone question"]
    B --> C["Generate query embedding"]
    C --> D{"Hybrid RPC installed?"}
    D -->|Yes| E["Vector + full-text retrieval, RRF ranking"]
    D -->|No, PGRST202| F["Vector-only RPC"]
    E --> G["Top 5 chunks with metadata"]
    F --> G
    G --> H["Construct numbered source context"]
    H --> I["Gemini generates structured JSON"]
    I --> J["Validate response and citation IDs"]
    J --> K["Answer or unsupported-answer message + sources"]
```

Hybrid search combines semantic similarity with lexical matching. Reciprocal Rank Fusion (RRF) combines the two ranked lists; it is not a probability of answer correctness. The application preserves the existing cosine-similarity response field. The hybrid endpoint is attempted first, with a vector-only fallback specifically when the new RPC cannot be found. Other database errors are surfaced rather than silently hidden.

## Technology stack

| Layer | Technology |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js route handlers |
| Database | Supabase PostgreSQL |
| Vector retrieval | pgvector, cosine distance |
| Optional lexical retrieval | PostgreSQL full-text search, GIN |
| Embeddings | Google Gemini SDK — configured model `gemini-embedding-2`, 768 output dimensions |
| Generation and query rewriting | Google Gemini SDK — configured model `gemini-3.5-flash-lite` |
| Text extraction | pdf-parse, native Buffer text decoding |
| Validation | Zod, TypeScript |
| Deployment target | Vercel |

Model identifiers and dimensionality above are the values configured in the source code; validate API availability and quotas for your own Gemini account.

## Project structure

```text
opsrecall/
├── app/
│   ├── page.tsx                      # Landing page
│   ├── workspace/page.tsx            # Chat and search workspace
│   └── api/
│       ├── session/route.ts           # Create, renew and end sessions
│       ├── ingest/route.ts            # Upload, extract, embed, store
│       ├── chat/route.ts              # Validate and answer a question
│       └── documents/
│           ├── route.ts              # List documents
│           └── [id]/route.ts         # Delete a document and its chunks
├── components/
│   ├── ops-recall-app.tsx            # Workspace state and orchestration
│   ├── document-upload.tsx
│   ├── chat-panel.tsx
│   ├── search-panel.tsx
│   └── conversation-print-report.tsx
├── lib/
│   ├── api.ts                       # Centralized client API calls
│   ├── session.ts                   # Validate server-side session ownership
│   ├── session-client.ts            # Tab-local token and lifecycle
│   ├── supabase.ts                   # Server-only database client
│   ├── gemini.ts                     # Server-only Gemini client
│   ├── extractions.ts
│   ├── chunking.ts
│   ├── embeddings.ts
│   ├── ingestion.ts
│   ├── retrieval.ts
│   ├── query-rewriting.ts
│   ├── generation.ts
│   ├── chat.ts
│   └── schemas/chat.ts
├── next.config.ts
└── README.md
```

## Database design

```mermaid
erDiagram
    SESSIONS ||--o{ DOCUMENTS : owns
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains
    SESSIONS {
        uuid id PK
        text token_hash UK
        timestamptz last_seen_at
        timestamptz expires_at
    }
    DOCUMENTS {
        uuid id PK
        text filename
        text file_type
        text content_hash
        uuid session_id FK
        timestamptz created_at
    }
    DOCUMENT_CHUNKS {
        uuid id PK
        uuid document_id FK
        text content
        integer chunk_index
        vector embedding
        jsonb metadata
    }
```

The baseline schema uses cascading foreign keys, a unique content hash, a unique document/chunk-index pair, and 768-dimensional vectors. The session migration adds a `sessions` parent table, a session foreign key on documents, per-session content hash uniqueness, and a generated `content_tsv` column plus a GIN index. Legacy rows with a NULL session remain unassigned and are excluded from the workspace.

## Getting started

### 1. Install dependencies

Use Node.js 22 LTS (recommended for local development), a Supabase project and a Gemini API key.

```bash
git clone https://github.com/rahulbatra-19/OpsRecall.git
cd OpsRecall
npm install
```

The source imports Zod. If your checkout does not declare it as a direct dependency, install it explicitly with `npm install zod` and commit the dependency manifest and lockfile.

### 2. Create the database

For a **fresh** Supabase project, open SQL Editor and run the baseline SQL below. If you already have an OpsRecall database, do not recreate or drop your tables; inspect your existing schema and use an additive migration instead.

<details>
<summary>Baseline PostgreSQL schema and vector-only RPC</summary>

```sql
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  file_type text not null check (file_type in ('pdf', 'txt', 'md')),
  content_hash text not null unique,
  created_at timestamptz not null default now()
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null
    references public.documents(id) on delete cascade,
  content text not null,
  chunk_index integer not null,
  embedding extensions.vector(768) not null,
  metadata jsonb not null default '{}'::jsonb,
  unique (document_id, chunk_index)
);

create index document_chunks_embedding_hnsw_idx
  on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);

create or replace function public.match_document_chunks(
  query_embedding extensions.vector(768),
  match_count integer default 5,
  filter_document_id uuid default null
)
returns table (
  id uuid,
  document_id uuid,
  filename text,
  content text,
  chunk_index integer,
  similarity double precision,
  metadata jsonb
)
language sql
stable
security invoker
set search_path = pg_catalog, public, extensions
as $$
  select dc.id, dc.document_id, d.filename, dc.content,
    dc.chunk_index,
    (1 - (dc.embedding <=> query_embedding))::double precision,
    dc.metadata
  from public.document_chunks dc
  join public.documents d on d.id = dc.document_id
  where filter_document_id is null
     or dc.document_id = filter_document_id
  order by dc.embedding <=> query_embedding
  limit greatest(match_count, 1);
$$;

alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;

revoke all on table public.documents, public.document_chunks
  from public, anon, authenticated;
grant select, insert, update, delete
  on table public.documents, public.document_chunks to service_role;

revoke all on function public.match_document_chunks(
  extensions.vector, integer, uuid
) from public, anon, authenticated;
grant execute on function public.match_document_chunks(
  extensions.vector, integer, uuid
) to service_role;

notify pgrst, 'reload schema';
```

</details>

**Required for this version:** After the baseline schema (or on an existing database), execute these files in order in the Supabase SQL Editor:

1. [Session isolation migration](supabase/migrations/20261222_session_isolation.sql). Creates session-scoped RPCs, removes legacy unscoped function access, enables RLS and preserves unowned existing documents without exposing them to new visitors.
2. [Session cleanup job](supabase/migrations/20261222_z_session_cleanup.sql). Schedules expired-session deletion every minute. Enable Supabase Cron through Integrations if required.
3. Optionally run [the rollback-only SQL isolation check](supabase/tests/session_isolation.sql) to verify session-scoped retrieval, duplicates, expiration and cascade cleanup.

Restrict the old public deployment before migrating: older application versions do not validate sessions. Deploy the new application after the migration, using a server-only Supabase secret key. Do not reopen public access until the two-session checks below pass. Do not apply older unscoped hybrid migrations afterward.

### Temporary workspace behavior

- A new tab receives a random server-issued session token; only its SHA-256 hash is stored in PostgreSQL. The client sends the raw token in the `x-opsrecall-session` header over HTTPS. All document and search routes validate and renew the session, including the legacy singular document endpoint.
- In browsers supporting Web Locks, the token is stored in tab-local sessionStorage and held under an exclusive lock (the lock name uses a hash). Reloads normally preserve the workspace; duplicated tabs create separate sessions. Without Web Locks or storage, use an in-memory token, so refreshing starts a new workspace.
- The token expires after 15 minutes without a valid request or heartbeat. The open workspace sends a heartbeat once per minute; a suspended browser may expire. There is no reliable immediate tab-close event: closing a tab stops heartbeats, and the scheduled job deletes expired sessions, cascading to documents/chunks. End Workspace deletes the session immediately on a successful response.
- The API never accepts a caller-supplied session UUID as authority. The retrieval RPCs require the session ID resolved from the validated token and exclude expired sessions.
- Existing unowned documents are not automatically deleted by cleanup. Review them separately; keep the live app protected while legacy data is present. This is anonymous bearer-token authorization, not account-level authentication or protection against a same-origin XSS compromise.

Verification: use two separate tabs (also duplicate a tab) and upload the same fictional file to each. Check list, chat/search, deletion with another session's document ID, reload, and End Workspace. With the SQL migration installed, direct anonymous table/RPC access must be denied. Check Cron job runs in Supabase and test expiry against fictional rows. These are verification steps, not a claim that the live database has been tested.

### 3. Configure environment variables

Create `.env.local` at the project root:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-server-only-secret-key
GEMINI_API_KEY=your-gemini-api-key
```

These names match the server-side clients. Use a Supabase secret key with the baseline permissions above. Do not add `NEXT_PUBLIC_` or commit the actual values.

### 4. Run locally

```bash
npm run dev
```

Open http://localhost:3000/workspace.

Run the dependency-mocked isolation checks (Node.js 22.13+ or 24):

```bash
node --test tests/session-isolation.test.mjs
```

To verify the production build:

```bash
npm run build
npm run start
```

### 5. Deploy on Vercel

Import the repository, select the Next.js framework preset, and configure the same environment variables in the Vercel project settings. Vercel hosts the frontend and Next.js route handlers together; Supabase remains the separate database.

The ingestion handler allows files up to 4 MiB and 100 chunks; Vercel's standard limit is 4.5 MB including multipart overhead. The PDF parser uses Node.js. Use sample data and protect the deployment until session isolation is verified; anonymous sessions do not prevent API quota abuse.

## HTTP API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/session` | Start an anonymous session and obtain its token |
| PATCH | `/api/session` | Validate and renew the session |
| DELETE | `/api/session` | End the current workspace and delete its documents |
| GET | `/api/documents` | List the current session's uploaded document metadata |
| POST | `/api/ingest` | Multipart upload with a `file` field |
| DELETE | `/api/documents/:id` | Delete document and chunks |
| POST | `/api/chat` | Ask a question, optionally scoped to a document |

Except session creation, these routes require an `x-opsrecall-session` header containing the session token. The client sets it automatically.

Example chat request body:

```json
{
  "question": "How do we handle API rate limits?",
  "history": []
}
```

A chat response contains `answer`, `answerFound` and `sources`. Source records include citation ID, document ID, filename, chunk content/index, similarity and available page or section metadata. Follow-up requests send prior conversation messages; direct search sends an empty history and can provide `documentId`.

## Quick demo and evaluation

Create a non-sensitive file called `sample-api-guide.md` with the following content, then upload it:

```markdown
# Acme Integration Guide (fictional)
## API rate limits
If the Acme API returns HTTP 429, use exponential backoff and honor the
Retry-After header when present. Retry up to three times.
## Authentication
Use OAuth 2.0 with a short-lived access token. Refresh the token when it expires.
```

Create another file, `sample-refund-policy.md`:

```markdown
# Acme Refund Policy (fictional)
A refund can be requested within 30 days of purchase.
Approved refunds are processed within seven business days.
```

Try these queries:

| Query | Expected source / result |
| --- | --- |
| What should we do when the API returns 429? | API guide; backoff, Retry-After, up to three retries |
| How is an expired access token handled? | API guide; refresh the token |
| What is the refund period? | Refund policy; 30 days |
| How long does processing take? (after refund question) | Refund policy; seven business days |
| What is the CEO's birthday? | Unsupported answer; no invented information |
| Summarize the integration guide | Grounded overview; clearly state incomplete coverage if necessary |

For a small retrieval evaluation, record whether any of the first three retrieved chunks belongs to the expected document for each factual query. Compute Hit@3 = successful queries / total supported queries. Keep unsupported-answer and citation checks separate from retrieval scoring. The table is a test plan, not a claimed benchmark; actual results have not been measured here.

## Engineering choices and current limitations

- **Simple, synchronous ingestion:** easy to trace, but long files can time out. Exact byte hashing detects exact duplicates, not equivalent content in different files.
- **Overlapping character chunks:** straightforward and preserves provenance, but not fully token- or sentence-aware. Scanned image-only PDFs require OCR, which is not implemented.
- **Grounded generation:** structured responses and citation-ID checks reduce unsupported answers, but cannot prove that every claim is entailed by a passage.
- **Hybrid search:** retrieval client and fallback are implemented; actual hybrid execution requires the corresponding SQL migration in the database. Verify it using live queries.
- **Conversation context:** query rewriting keeps follow-ups understandable; chat is not persisted, and the request schema caps history at 40 messages.
- **Summaries:** the generation prompt supports summaries from retrieved passages; full-document retrieval and long-document summarization are not yet implemented.
- **Security:** temporary workspaces use anonymous session tokens and server-side ownership checks, not user accounts. No robust abuse controls, rate limits or production-grade access management. Avoid confidential documents in an unprotected deployment; verify isolation first.
- **Reliability:** ingestion cleanup and deletion use multiple database operations, not one atomic transaction. Production use would benefit from transactional ingestion, retries, monitoring and access control.

### Next steps

- [ ] Run and record retrieval evaluation (Hit@3, supported/unsupported answers and citation correctness).
- [ ] Verify the session/hybrid migrations, cron cleanup and cross-session isolation in the live project.
- [ ] Add document-aware summary retrieval and context-budget handling.
- [ ] Add streaming responses and improve error handling and citation verification.
- [ ] Add authentication / authorization before handling private business data.
- [ ] Explore MCP as an optional interface to the finished knowledge search.

## References

- [Supabase: AI and vector search](https://supabase.com/docs/guides/ai)
- [Supabase: hybrid search](https://supabase.com/docs/guides/ai/hybrid-search)
- [pgvector](https://github.com/pgvector/pgvector)
- [Google Gemini API](https://ai.google.dev/gemini-api/docs)
- [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)

Built as an AI engineering learning project by [Rahul Batra](https://github.com/rahulbatra-19).
