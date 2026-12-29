import type { SortedResult } from "fumadocs-core/search";
import type { SearchResultItem } from "fumadocs-core/search/client";

import type { postMetadataType } from "@/shared/source";

function addMatchedUrl(matchedUrls: Set<string>, result: SortedResult): void {
  if (result.type === "page") {
    matchedUrls.add(result.url);
  } else if (result.type === "heading" || result.type === "text") {
    const [baseUrl] = result.url.split("#");
    matchedUrls.add(baseUrl);
  }
}

export function extractMatchedUrls(
  results: readonly (SortedResult | SearchResultItem)[]
): Set<string> {
  const matchedUrls = new Set<string>();

  for (const result of results) {
    if (result.type === "table") {
      for (const row of result.rows) {
        addMatchedUrl(matchedUrls, row);
      }
    } else {
      addMatchedUrl(matchedUrls, result);
    }
  }

  return matchedUrls;
}

export function filterByTitle(
  posts: postMetadataType[],
  query: string
): postMetadataType[] {
  const normalizedQuery = query.toLowerCase();

  return posts.filter((post) =>
    post.title.toLowerCase().includes(normalizedQuery)
  );
}
