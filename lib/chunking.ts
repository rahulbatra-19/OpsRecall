import type { ExtractedSection } from "@/lib/extractions";

export type Chunk = {
  content: string;
  chunkIndex: number;
  metadata: ExtractedSection["metadata"];
};

export function chunkText(
  sections: ExtractedSection[],
  chunkSize = 1000,
  overlap = 150,
): Chunk[] {
  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error("Invalid chunk configuration");
  }

  const chunks: Chunk[] = [];

  for (const section of sections) {
    const text = section.content.trim();

    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);

      if (end < text.length) {
        const boundary = text.lastIndexOf(" ", end);

        if (boundary > start + chunkSize * 0.6) {
          end = boundary;
        }
      }

      const content = text.slice(start, end).trim();

      if (content) {
        chunks.push({
          content,
          chunkIndex: chunks.length,
          metadata: section.metadata,
        });
      }

      if (end === text.length) break;

      start = Math.max(start + 1, end - overlap);
    }
  }

  return chunks;
}
