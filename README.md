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

The UI exposes a chat and a search workspace at `/workspace`. Conversations are tab-local React state. Each page generates a private random workspace ID in memory. The Next.js server scopes document access to its hash, and Supabase deletes managed documents two hours after upload. There are no user accounts or billing.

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
│   ├── workspace.ts                 # Validate and hash the browser workspace ID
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
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains
    DOCUMENTS {
        uuid id PK
        text filename
        text file_type
        text content_hash
        text workspace_id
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

The baseline schema uses cascading foreign keys, a unique content hash, a unique document/chunk-index pair, and 768-dimensional vectors. The workspace migration adds a single ownership column, `documents.workspace_id` (the SHA-256 hash of the browser ID), per-workspace content hash uniqueness, and full-text search prerequisites. Legacy rows with a NULL workspace remain unassigned and are excluded from every new workspace.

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

1. [Workspace isolation migration](supabase/migrations/20261222100100_workspace_isolation.sql). Adds the ownership column, per-workspace duplicate detection, scoped retrieval RPCs and server-only permissions.
2. [Workspace cleanup job](supabase/migrations/20261222100200_workspace_cleanup.sql). Runs every minute and deletes managed documents uploaded at least two hours ago. Enable Supabase Cron through Integrations if required.
3. Optionally run [the rollback-only SQL check](supabase/tests/workspace_isolation.sql) to verify isolation, duplicate detection and cascade cleanup.

Restrict the old public deployment before migrating; it does not isolate document access. Deploy the new application after the migration, using the server-only Supabase secret key. Verify isolation before allowing public access again. Do not run the superseded session migrations or older unscoped retrieval functions.

### Temporary workspace behavior

- The frontend's centralized API client generates a private UUID using `crypto.randomUUID()` and holds it in JavaScript memory. Every API request includes it in the `x-opsrecall-workspace` header.
- All Next.js document and chat endpoints validate and hash this ID. They use the hash as the ownership filter. No workspace/session creation API, session table, cookies, browser storage, heartbeat or user accounts.
- New tabs, duplicated tabs and full refreshes start with a new ID and cannot retrieve the previous workspace's documents. The old records remain in the database until scheduled cleanup.
- Each managed document is deleted two hours after upload (usually within the next minute, assuming Cron is running). The existing cascading foreign key deletes all its chunks and embeddings. Active tabs also lose expired documents; normal manual deletion works immediately. Legacy unowned rows are hidden and preserved.
- This is anonymous bearer-token isolation: someone who obtains the private ID can use that workspace. Use HTTPS, keep the ID private, and do not log it. This is not account-level authentication, protection from XSS, or API quota protection.

Verify with two browser tabs: upload the same fictional file, list/search in each, try deleting the other's document ID, then refresh to see an empty workspace. Verify the rollback-only SQL test and scheduled cleanup before opening the new deployment publicly.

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
node --test tests/workspace-isolation.test.mjs
```

To verify the production build:

```bash
npm run build
npm run start
```

### 5. Deploy on Vercel

Import the repository, select the Next.js framework preset, and configure the same environment variables in the Vercel project settings. Vercel hosts the frontend and Next.js route handlers together; Supabase remains the separate database.

The ingestion handler retains its existing 5 MB file limit and 100-chunk limit; the Vercel request body limit may be lower. The PDF parser uses Node.js. Use sample data and protect the deployment until workspace isolation is verified; anonymous workspaces do not prevent API quota abuse.

## HTTP API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/documents` | List the current workspace's uploaded document metadata |
| POST | `/api/ingest` | Multipart upload with a `file` field |
| DELETE | `/api/documents/:id` | Delete document and chunks |
| POST | `/api/chat` | Ask a question, optionally scoped to a document |

These routes require an `x-opsrecall-workspace` header with the private browser-generated UUID. The client sets it automatically.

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
- **Security:** temporary workspaces use private workspace IDs and server-side ownership checks, not user accounts. No robust abuse controls, rate limits or production-grade access management. Avoid confidential documents in an unprotected deployment; verify isolation first.
- **Reliability:** ingestion cleanup and deletion use multiple database operations, not one atomic transaction. Production use would benefit from transactional ingestion, retries, monitoring and access control.

### Next steps

- [ ] Run and record retrieval evaluation (Hit@3, supported/unsupported answers and citation correctness).
- [ ] Verify the workspace/hybrid migrations, cron cleanup and cross-workspace isolation in the live project.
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
