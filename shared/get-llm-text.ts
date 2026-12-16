import type { blogType } from "./source";

export async function getLLMText(page: NonNullable<blogType>): Promise<string> {
  const rawContent = await page.data.getText("processed");
  const processedContent = rawContent.trim();

  return [
    `# ${page.data.title}`,
    `URL: ${page.url}`,
    `Published: ${page.data.published.toISOString()}`,
    "",
    processedContent,
  ].join("\n");
}
