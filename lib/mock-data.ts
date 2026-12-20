import type { KnowledgeDocument, SearchResult, SourcePassage } from "./types";

export const ACCEPTED_EXTENSIONS = [".pdf", ".txt", ".md"] as const;

export const MOCK_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "doc-hubspot",
    name: "hubspot-api-guide.md",
    kind: "md",
    sizeBytes: 34_816,
    uploadedAt: "2026-12-18T09:14:00.000Z",
    status: "ready",
  },
  {
    id: "doc-refund",
    name: "refund-policy.pdf",
    kind: "pdf",
    sizeBytes: 892_928,
    uploadedAt: "2026-12-19T14:02:00.000Z",
    status: "ready",
  },
  {
    id: "doc-auth",
    name: "authentication-flow.md",
    kind: "md",
    sizeBytes: 24_576,
    uploadedAt: "2026-12-20T11:41:00.000Z",
    status: "ready",
  },
  {
    id: "doc-incident",
    name: "api-rate-limit-sop.txt",
    kind: "txt",
    sizeBytes: 10_240,
    uploadedAt: "2026-12-20T16:08:00.000Z",
    status: "ready",
  },
];

const CORPUS_KEYWORDS = [
  "hubspot",
  "rate",
  "limit",
  "429",
  "refund",
  "policy",
  "authentication",
  "auth",
  "flow",
  "api",
  "document",
  "steps",
  "token",
  "oauth",
  "retry",
  "backoff",
  "support",
  "customer",
  "incident",
  "sop",
];

const DEFAULT_SOURCES: SourcePassage[] = [
  {
    id: "src-1",
    filename: "hubspot-api-guide.md",
    relevanceScore: 0.91,
    excerpt:
      "HubSpot public APIs enforce per-app rate limits. When responses return HTTP 429, pause outbound requests and retry with exponential backoff.",
  },
  {
    id: "src-2",
    filename: "api-rate-limit-sop.txt",
    relevanceScore: 0.86,
    excerpt:
      "For third-party API throttling, log the affected endpoint, notify the owning team, and switch to queued retries instead of immediate re-requests.",
  },
  {
    id: "src-3",
    filename: "authentication-flow.md",
    relevanceScore: 0.78,
    excerpt:
      "Service-to-service authentication uses short-lived access tokens issued after client credential validation against the internal identity provider.",
  },
];

function matchesAny(normalized: string, terms: string[]): boolean {
  return terms.some((term) => normalized.includes(term));
}

export function queryHasMockMatches(query: string): boolean {
  const normalized = query.trim().toLowerCase();

  if (normalized.length === 0) {
    return false;
  }

  return CORPUS_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export function getMockSearchResult(query: string): SearchResult {
  const normalized = query.trim().toLowerCase();

  if (
    matchesAny(normalized, ["hubspot", "rate limit", "429"]) ||
    (normalized.includes("api") && normalized.includes("limit"))
  ) {
    return {
      query,
      answer:
        "HubSpot API integrations should treat HTTP 429 responses as rate-limit signals, not hard failures. Pause the affected sync, apply exponential backoff starting at 2 seconds up to 60 seconds, and honor any Retry-After header when present. Log the endpoint, queue remaining work, and notify the integration owner if throttling persists beyond 15 minutes.",
      sources: [
        {
          id: "src-hs-1",
          filename: "hubspot-api-guide.md",
          relevanceScore: 0.95,
          excerpt:
            "When HubSpot returns HTTP 429, stop issuing parallel requests for that integration, backoff exponentially from 2s to 60s, and respect Retry-After when supplied.",
        },
        {
          id: "src-hs-2",
          filename: "api-rate-limit-sop.txt",
          relevanceScore: 0.89,
          excerpt:
            "429 handling: capture endpoint, pause workers, enqueue retries, and alert the owning team if rate limiting continues for more than 15 minutes.",
        },
        {
          id: "src-hs-3",
          filename: "authentication-flow.md",
          relevanceScore: 0.72,
          excerpt:
            "Integration credentials used for HubSpot syncs are scoped per environment and rotated through the service account token endpoint.",
        },
      ],
    };
  }

  if (matchesAny(normalized, ["refund", "policy"])) {
    return {
      query,
      answer:
        "Refund requests are eligible within 30 days of purchase for annual plans and 14 days for monthly plans. Approved refunds are processed within 5 to 7 business days to the original payment method. Escalations require finance approval when the request falls outside the standard window.",
      sources: [
        {
          id: "src-refund-1",
          filename: "refund-policy.pdf",
          pageNumber: 2,
          relevanceScore: 0.97,
          excerpt:
            "Customers may request a refund within 30 days on annual subscriptions or 14 days on monthly subscriptions.",
        },
        {
          id: "src-refund-2",
          filename: "refund-policy.pdf",
          pageNumber: 4,
          relevanceScore: 0.84,
          excerpt:
            "Approved refunds are returned to the original payment method within 5 to 7 business days.",
        },
        {
          id: "src-refund-3",
          filename: "refund-policy.pdf",
          pageNumber: 6,
          relevanceScore: 0.76,
          excerpt:
            "Exceptions outside the refund window require documented approval from finance before support can proceed.",
        },
      ],
    };
  }

  if (
    matchesAny(normalized, ["authentication", "auth", "flow", "login", "oauth"])
  ) {
    return {
      query,
      answer:
        "The authentication flow starts with client registration, followed by credential exchange for short-lived access tokens. Tokens are validated on each API request, refreshed through the token endpoint before expiry, and revoked immediately on suspicious activity. Internal services authenticate with scoped service accounts rather than shared secrets.",
      sources: [
        {
          id: "src-auth-1",
          filename: "authentication-flow.md",
          relevanceScore: 0.96,
          excerpt:
            "Clients authenticate through the OAuth-style token endpoint and receive short-lived access tokens scoped to approved resources.",
        },
        {
          id: "src-auth-2",
          filename: "authentication-flow.md",
          relevanceScore: 0.88,
          excerpt:
            "Access tokens are validated on every request and refreshed before expiration through the service account renewal endpoint.",
        },
        {
          id: "src-auth-3",
          filename: "hubspot-api-guide.md",
          relevanceScore: 0.69,
          excerpt:
            "External integrations must store credentials in the secrets manager and never embed long-lived tokens in application code.",
        },
      ],
    };
  }

  if (normalized.includes("document") && normalized.includes("find")) {
    return {
      query,
      answer:
        "Authentication details are documented in authentication-flow.md, including client registration, token issuance, refresh behavior, and revocation rules. That file should be the primary source when onboarding a new integration or explaining how services authenticate internally.",
      sources: [
        {
          id: "src-find-1",
          filename: "authentication-flow.md",
          relevanceScore: 0.94,
          excerpt:
            "This document defines the end-to-end authentication flow for internal services and approved third-party integrations.",
        },
        {
          id: "src-find-2",
          filename: "hubspot-api-guide.md",
          relevanceScore: 0.71,
          excerpt:
            "Refer to authentication-flow.md for credential storage and service account setup before enabling HubSpot sync jobs.",
        },
      ],
    };
  }

  return {
    query,
    answer:
      "Based on your uploaded operational docs, third-party API issues should be handled with rate-limit aware retries, clear ownership, and citations back to the relevant SOP. For HubSpot limits, pause and backoff. For customer-facing policy questions, use the refund policy. For identity concerns, follow the authentication flow documentation.",
    sources: DEFAULT_SOURCES,
  };
}