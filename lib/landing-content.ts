export const PRODUCT_TAGLINE =
  "Onboard teammates, upload business docs, and let them chat or search with grounded citations.";

export const PRODUCT_DESCRIPTION =
  "OpsRecall is a lightweight RAG (Retrieval-Augmented Generation) application that allows users to upload business documentation and search it using natural language.";

export const WORKFLOW_STEPS = [
  {
    title: "Onboard a team member",
    description:
      "Assign a student or teammate and give them access to the right company documentation.",
  },
  {
    title: "Upload documentation",
    description:
      "Add PDF, TXT, and Markdown files such as SOPs, API guides, and support policies.",
  },
  {
    title: "Chat or search",
    description:
      "They can ask questions in a conversational chat or run a direct search with citations.",
  },
] as const;

export const EXAMPLE_DOCUMENTS = [
  "API documentation",
  "Internal SOPs",
  "Troubleshooting guides",
  "Technical documentation",
  "Customer support policies",
  "Incident reports",
] as const;

export const EXAMPLE_QUERIES = [
  "How do we handle HubSpot API rate limits?",
  "What is our refund policy?",
  "Find the document explaining our authentication flow.",
  "What steps should we take when an API returns a 429?",
] as const;

export const PRODUCT_CAPABILITIES = [
  "Onboard members with curated company documentation",
  "Chat in natural language with grounded assistant replies",
  "Search directly or continue the conversation with citations",
] as const;