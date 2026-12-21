import "server-only";
import { getData } from "pdf-parse/worker";
import { PDFParse } from "pdf-parse";

PDFParse.setWorker(getData());

export type FileType = "pdf" | "txt" | "md";

export type ExtractedSection = {
  content: string;
  metadata: {
    page?: number;
    section?: string;
  };
};

export async function extractText(
  buffer: Buffer,
  fileType: FileType,
): Promise<ExtractedSection[]> {
  if (fileType === "pdf") {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();

      return result.pages
        .map((page) => ({
          content: page.text.trim(),
          metadata: {
            page: page.num,
          },
        }))
        .filter((section) => section.content.length > 0);
    } finally {
      await parser.destroy();
    }
  }

  const text = buffer.toString("utf-8").trim();

  if (fileType === "md") {
    const sections = text
      .split(/(?=^#{1,6}\s+)/m)
      .filter((section) => section.trim());

    return sections.map((section) => {
      const heading = section.match(/^#{1,6}\s+(.+)$/m)?.[1];

      return {
        content: section.trim(),
        metadata: heading ? { section: heading } : {},
      };
    });
  }

  return text ? [{ content: text, metadata: {} }] : [];
}
