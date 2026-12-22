# OpsRecall

OpsRecall is an AI-powered document search and question-answering application for business knowledge. Upload API documentation, operational procedures, support policies, or troubleshooting guides, and ask questions in natural language. Answers are generated from the relevant document passages, with sources available for reference.

For example:

- How should we handle HubSpot API rate limits?
- What is our refund policy?
- How does our authentication flow work?
- What does this document say about resolving a failed integration?

## Tech stack

| Technology | Purpose |
| --- | --- |
| Next.js, React, TypeScript | Frontend and backend API routes |
| Tailwind CSS | Responsive user interface |
| Supabase PostgreSQL | Document metadata and extracted text |
| pgvector | Search for passages with similar meaning |
| PostgreSQL full-text search | Keyword search |
| Google Gemini | Embeddings (`gemini-embedding-2`) and answers (`gemini-3.5-flash-lite`) |
| pdf-parse | Extract text from PDF documents |
| Zod | Validate requests and generated responses |
| Vercel | Deployment |

## Getting started

### 1. Install the project

You will need Node.js 22.13 or later, a Supabase project, and a Google Gemini API key.

```bash
git clone https://github.com/rahulbatra-19/OpsRecall.git
cd OpsRecall
npm install
npm install zod
```

Zod is used by the application but is not yet listed as a direct dependency in the package manifest.

### 2. Configure Supabase

Open the SQL Editor in your Supabase dashboard and run the following files in order:

1. [Create the database tables](supabase/schema.sql) — for a new database only.
2. [Configure workspace isolation and search](supabase/migrations/20261222100100_workspace_isolation.sql) — adds workspace ownership, vector search, and keyword search.
3. [Schedule document cleanup](supabase/migrations/20261222100200_workspace_cleanup.sql) — removes workspace documents two hours after upload. Enable Supabase Cron if needed.

If you already have an OpsRecall database, skip the first file. The migrations are designed for the existing document and chunk tables.

### 3. Set environment variables

Create a `.env.local` file in the project root:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-supabase-secret-key
GEMINI_API_KEY=your-gemini-api-key
```

Use a server-only Supabase secret or service-role key. Never expose the keys in client-side code or commit them to GitHub.

### 4. Start the application

```bash
npm run dev
```

Open [http://localhost:3000/workspace](http://localhost:3000/workspace).

### Available commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production build |
| `npm run lint` | Check code with ESLint |
| `node --test tests/workspace-isolation.test.mjs` | Run workspace isolation tests |

The database also includes a [SQL verification script](supabase/tests/workspace_isolation.sql) for checking search isolation, duplicate detection, and cleanup using test records that are rolled back.

## Features

- **Document upload:** PDF, TXT, and Markdown, with duplicate-file detection.
- **Document search:** Find relevant passages using both meaning and keyword matching. Search can be limited to a selected document.
- **Document chat:** Ask questions, request summaries of retrieved passages, and ask follow-up questions within the current conversation.
- **Source references:** Inspect filenames, excerpts, and page or section information where available.
- **Temporary workspaces:** Uploads are isolated between workspaces. A full page refresh creates a new workspace.
- **Document management:** List and delete uploaded documents. Supabase Cron removes expired documents and their chunks automatically when the cleanup job is enabled.
- **Conversation export:** Save the current conversation as a PDF using the browser's print dialog.

## Architecture

```mermaid
flowchart LR
    U["User"] --> UI["Next.js interface"]
    UI --> API["Next.js API routes"]
    API --> I["Document processing"]
    API --> R["Question and search"]
    I --> G["Google Gemini"]
    I --> DB[("Supabase PostgreSQL + pgvector")]
    R --> DB
    R --> G
    API --> UI
```

The browser communicates with the Next.js API. Document extraction, AI requests, and database access happen on the server.

### Document processing

```mermaid
flowchart LR
    A["Upload document"] --> B["Validate file"]
    B --> C["Extract text"]
    C --> D["Split text into chunks"]
    D --> E["Generate embeddings"]
    E --> F[("Store chunks and metadata")]
```

Text is divided into overlapping passages of around 1,000 characters, with 150 characters of overlap to preserve context. Gemini converts each passage into a 768-dimensional vector. Supabase stores the extracted text, vectors, and available page or section references.

### Search and answer generation

```mermaid
flowchart TD
    A["Question + conversation history"] --> B["Resolve follow-up question"]
    B --> C["Generate question embedding"]
    C --> D["Vector search"]
    B --> E["Keyword search"]
    D --> F["Combine and rank results"]
    E --> F
    F --> G["Retrieve up to five relevant passages"]
    G --> H["Gemini generates an answer"]
    H --> I["Validate source references"]
    I --> J["Return answer and sources"]
```

Vector search finds passages with similar meaning; keyword search helps match exact terms. The two result lists are combined using Reciprocal Rank Fusion (RRF). Gemini receives the selected passages and uses them to answer the question, a technique known as Retrieval-Augmented Generation (RAG).

If no usable passages are found or source validation fails, the application returns an unsupported-answer message. Source-ID validation checks existing references, not the accuracy of every claim.

### Database structure

```mermaid
erDiagram
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains
    DOCUMENTS {
        uuid id PK
        text filename
        text workspace_id
        text content_hash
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

Each document has multiple text chunks. Deleting a document also removes its chunks and embeddings.

## Repository structure

```text
OpsRecall/
├── app/
│   ├── api/             # Upload, document management, and chat APIs
│   └── workspace/       # Chat and search interface
├── components/          # Reusable UI components
├── lib/                 # Document processing, search, AI, and database logic
├── supabase/
│   ├── schema.sql       # Initial database tables
│   ├── migrations/      # Search, workspace isolation, and cleanup
│   └── tests/           # Database verification
├── tests/               # Application tests
└── README.md
```

## API routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/ingest` | Upload and process a document |
| GET | `/api/documents` | List documents in the current workspace |
| DELETE | `/api/documents/:id` | Delete a document and its chunks |
| POST | `/api/chat` | Ask a question or search documents |

The frontend automatically includes the private workspace ID with each request. The backend validates and hashes the ID before accessing the database.

## Deployment

Import the repository into Vercel, select the Next.js framework, and add the same environment variables used locally. Complete the Supabase setup before deploying. Verify that separate workspaces cannot access each other's documents.

## Current limits

- Local upload limit: 5 MiB and 100 chunks per document. Hosting providers may impose a lower request size limit.
- PDFs require extractable text; scanned images are not processed with OCR.
- Chats are not persisted. Full refreshes create an empty workspace, and managed documents are deleted after two hours when scheduled cleanup is active.
- Document passages and questions are sent to Gemini. Temporary workspaces are not a replacement for account-based access control.

