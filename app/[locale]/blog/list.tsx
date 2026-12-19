"use client";

import { Input, InputClear, InputGroup } from "@ui-sdk/react/input";
import type { SortedResult } from "fumadocs-core/search";
import { useDocsSearch } from "fumadocs-core/search/client";
import { fetchClient } from "fumadocs-core/search/client/fetch";
import { Loader2, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { debounce, parseAsString, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { limitBlogQuery, normalizeBlogQuery } from "@/shared/blog-search-query";
import type { postMetadataType } from "@/shared/source";

import { BlogListFallback } from "./list-fallback";
import { extractMatchedUrls, filterByTitle } from "./post-search";

type SearchOutcome =
  | {
      readonly data: SortedResult[];
      readonly epoch: number;
      readonly kind: "success";
      readonly query: string;
    }
  | {
      readonly epoch: number;
      readonly kind: "error";
      readonly query: string;
    };

/**
 * Client search island: owns the search input and URL `?q=` state.
 * When the query is empty, renders the server-provided static list (`children`).
 * When searching, replaces it with a filtered client list.
 */
export function BlogList({
  children,
  lang,
  posts,
}: {
  children: ReactNode;
  lang: string;
  posts: postMetadataType[];
}) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions({
      history: "replace",
      limitUrlUpdates: debounce(500),
      shallow: true,
      startTransition,
    })
  );
  const [inputQuery, setInputQuery] = useState(() => normalizeBlogQuery(query));
  const [searchOutcome, setSearchOutcome] = useState<SearchOutcome | null>(
    null
  );
  const expectedUrlQuery = useRef(normalizeBlogQuery(query));
  const lastObservedUrlQuery = useRef(normalizeBlogQuery(query));
  const searchRequestId = useRef(0);
  const searchEpochRef = useRef(0);

  const normalizedQuery = useMemo(
    () => normalizeBlogQuery(inputQuery),
    [inputQuery]
  );
  const deferredQuery = useDeferredValue(normalizedQuery);
  const [searchSession, setSearchSession] = useState({
    epoch: 0,
    query: deferredQuery,
  });
  let currentSearchEpoch = searchSession.epoch;
  if (searchSession.query !== deferredQuery) {
    currentSearchEpoch = searchSession.epoch + 1;
    setSearchSession({ epoch: currentSearchEpoch, query: deferredQuery });
    setSearchOutcome(null);
  }

  const searchClient = useMemo(() => {
    const client = fetchClient({
      api: "/api/search",
      locale: lang,
    });

    return {
      ...client,
      async search(searchText: string) {
        const requestId = searchRequestId.current + 1;
        const requestEpoch = searchEpochRef.current;
        searchRequestId.current = requestId;
        try {
          const data = await client.search(searchText);
          if (requestId === searchRequestId.current) {
            setSearchOutcome({
              data,
              epoch: requestEpoch,
              kind: "success",
              query: searchText,
            });
          }
          return data;
        } catch (error: unknown) {
          if (requestId === searchRequestId.current) {
            setSearchOutcome({
              epoch: requestEpoch,
              kind: "error",
              query: searchText,
            });
          }
          throw error;
        }
      },
    };
  }, [lang]);

  const { setSearch, query: searchQuery } = useDocsSearch({
    client: searchClient,
  });

  useEffect(() => {
    searchRequestId.current += 1;
    searchEpochRef.current = currentSearchEpoch;
    setSearch(deferredQuery);
  }, [currentSearchEpoch, deferredQuery, setSearch]);

  useEffect(() => {
    const normalizedUrlQuery = normalizeBlogQuery(query);
    const urlChanged = normalizedUrlQuery !== lastObservedUrlQuery.current;
    lastObservedUrlQuery.current = normalizedUrlQuery;
    const isExternalQuery =
      urlChanged &&
      normalizedUrlQuery !== expectedUrlQuery.current &&
      normalizedUrlQuery !== deferredQuery;
    if (isExternalQuery) {
      expectedUrlQuery.current = normalizedUrlQuery;
      setInputQuery(normalizedUrlQuery);
      return;
    }
    if (query !== deferredQuery) {
      expectedUrlQuery.current = deferredQuery;
      setQuery(deferredQuery || null);
    }
  }, [deferredQuery, query, setQuery]);

  const currentSearchOutcome =
    normalizedQuery === deferredQuery &&
    searchOutcome?.query === deferredQuery &&
    searchOutcome?.epoch === currentSearchEpoch
      ? searchOutcome
      : null;
  const isSearching =
    normalizedQuery !== deferredQuery ||
    isPending ||
    (Boolean(normalizedQuery) &&
      (currentSearchOutcome === null || searchQuery.isLoading));
  const hasSearchError =
    !searchQuery.isLoading && currentSearchOutcome?.kind === "error";

  const handleQueryChange = useCallback((value: string) => {
    setInputQuery(limitBlogQuery(value));
  }, []);

  const filteredPosts = useMemo(() => {
    if (!normalizedQuery) {
      return null;
    }

    const byLang = posts.filter((post) => post.lang.includes(lang));

    if (currentSearchOutcome?.kind !== "success" || searchQuery.isLoading) {
      return filterByTitle(byLang, normalizedQuery);
    }

    const matchedUrls = extractMatchedUrls(currentSearchOutcome.data);
    const bySearchResult = byLang.filter((post) => matchedUrls.has(post.url));

    return bySearchResult.length === 0
      ? filterByTitle(byLang, normalizedQuery)
      : bySearchResult;
  }, [
    currentSearchOutcome,
    lang,
    normalizedQuery,
    posts,
    searchQuery.isLoading,
  ]);

  return (
    <>
      <InputGroup className="fieldnotes-search">
        <label className="sr-only" htmlFor="blog-search">
          {t("searchPlaceholder")}
        </label>
        <Search
          aria-hidden="true"
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
        />
        <Input
          autoComplete="off"
          className="placeholder:text-muted-foreground"
          data-testid="blog-search"
          id="blog-search"
          onValueChange={handleQueryChange}
          placeholder={t("searchPlaceholder")}
          type="text"
          value={inputQuery}
        />
        {inputQuery ? (
          <div className="absolute top-1/2 right-3 flex h-4 w-4 -translate-y-1/2 items-center justify-center">
            {isSearching ? (
              <Loader2
                aria-hidden="true"
                className="text-muted-foreground h-4 w-4 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <InputClear
                aria-label={t("common.clearSearch")}
                className="tap-target text-muted-foreground hover:text-foreground flex h-4 w-4 items-center justify-center rounded"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </InputClear>
            )}
          </div>
        ) : null}
      </InputGroup>
      {hasSearchError ? (
        <p
          className="text-muted-foreground mt-3 px-1 text-sm [overflow-wrap:anywhere] [word-break:keep-all]"
          data-state="unavailable"
          data-testid="blog-search-status"
          role="status"
        >
          {t("searchUnavailableTitleFallback")}
        </p>
      ) : null}
      {filteredPosts ? (
        <BlogListFallback isLoading={isSearching} posts={filteredPosts} />
      ) : (
        children
      )}
    </>
  );
}
