// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { SortedResult } from "fumadocs-core/search";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { postMetadataType } from "@/shared/source";

import { BlogList } from "../list";

const messages = {
  common: {
    clearSearch: "검색어 지우기",
  },
  draft: "초안",
  searchPlaceholder: "검색어를 입력하세요...",
  searchUnavailableTitleFallback:
    "전체 검색을 사용할 수 없어 제목이 일치하는 글만 표시합니다.",
} as const;

const samplePosts: postMetadataType[] = [
  {
    description: "Alpha post",
    draft: false,
    lang: ["en"],
    published: new Date("2025-01-01T00:00:00Z"),
    title: "Alpha",
    url: "/en/blog/alpha",
  },
  {
    description: "Beta post",
    draft: false,
    lang: ["en"],
    published: new Date("2025-01-02T00:00:00Z"),
    title: "Beta",
    url: "/en/blog/beta",
  },
];

interface Deferred<T> {
  promise: Promise<T>;
  reject: (error: unknown) => void;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, reject, resolve };
}

const mocks = vi.hoisted(() => {
  let urlQuery = "";
  let pendingQuery: string | null = null;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  let nextSearchHandler: (query: string) => Promise<SortedResult[]> = () =>
    Promise.resolve([]);
  let triggerSearch: ((query: string) => void) | null = null;
  let setHookLoading: ((loading: boolean) => void) | null = null;

  return {
    flushPendingUrl() {
      if (pendingQuery !== null) {
        urlQuery = pendingQuery;
        pendingQuery = null;
        notify();
      }
    },
    getPendingUrl: () => pendingQuery,
    reset() {
      urlQuery = "";
      pendingQuery = null;
      listeners.clear();
      nextSearchHandler = () => Promise.resolve([]);
      triggerSearch = null;
      setHookLoading = null;
    },
    setExternalUrl(next: string) {
      urlQuery = next;
      pendingQuery = null;
      notify();
    },
    setSearchHandler(handler: (query: string) => Promise<SortedResult[]>) {
      nextSearchHandler = handler;
    },
    triggerDebouncedSearch(query: string) {
      triggerSearch?.(query);
    },
    getUrlQuery: () => urlQuery,
    setPendingQuery(next: string | null) {
      pendingQuery = next ?? "";
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    runSearch(query: string) {
      return nextSearchHandler(query);
    },
    registerSearchHook(
      fire: (query: string) => void,
      setLoading: (loading: boolean) => void
    ) {
      triggerSearch = fire;
      setHookLoading = setLoading;
    },
    setHookLoading(loading: boolean) {
      setHookLoading?.(loading);
    },
  };
});

vi.mock("nuqs", async () => {
  const React = await import("react");
  return {
    debounce: (ms: number) => ms,
    parseAsString: {
      withDefault: () => ({
        withOptions: () => ({}),
      }),
    },
    useQueryState: () => {
      const value = React.useSyncExternalStore(
        mocks.subscribe,
        mocks.getUrlQuery,
        mocks.getUrlQuery
      );
      const setValue = React.useCallback((next: string | null) => {
        mocks.setPendingQuery(next);
        return Promise.resolve(new URLSearchParams());
      }, []);
      return [value, setValue] as const;
    },
  };
});

vi.mock("fumadocs-core/search/client/fetch", () => ({
  fetchClient: () => ({
    search: (text: string) => mocks.runSearch(text),
  }),
}));

vi.mock("fumadocs-core/search/client", async () => {
  const React = await import("react");
  return {
    useDocsSearch: ({
      client,
    }: {
      client: { search: (text: string) => Promise<SortedResult[]> };
    }) => {
      const [isLoading, setIsLoading] = React.useState(false);
      const latestClient = React.useRef(client);
      latestClient.current = client;

      const setSearch = React.useCallback((next: string) => {
        if (!next) {
          setIsLoading(false);
        }
      }, []);

      React.useEffect(() => {
        mocks.registerSearchHook((query: string) => {
          setIsLoading(true);
          latestClient.current
            .search(query)
            .catch(() => undefined)
            .finally(() => {
              setIsLoading(false);
            });
        }, setIsLoading);
      }, []);

      return {
        query: { data: undefined, isLoading },
        setSearch,
      };
    },
  };
});

function renderBlogList() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <BlogList lang="en" posts={samplePosts}>
        <div data-testid="server-list">Server list</div>
      </BlogList>
    </NextIntlClientProvider>
  );
}

describe("BlogList search state synchronization", () => {
  beforeEach(() => {
    mocks.reset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("does not revert rapid typing while the previous URL transition is still pending", () => {
    renderBlogList();
    const input = screen.getByTestId("blog-search") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "a" } });
    expect(input.value).toBe("a");
    expect(mocks.getPendingUrl()).toBe("a");

    // Type again before the debounced/transition URL update commits.
    fireEvent.input(input, { target: { value: "ab" } });
    expect(input.value).toBe("ab");
    expect(mocks.getPendingUrl()).toBe("ab");

    // External URL navigation (e.g. Back/Forward) still updates the input.
    act(() => {
      mocks.setExternalUrl("external");
    });
    expect(input.value).toBe("external");
  });

  it("clears prior search errors after clearing so retyping the same query does not flash a stale error", async () => {
    mocks.setSearchHandler(() => Promise.reject(new Error("search down")));
    renderBlogList();
    const input = screen.getByTestId("blog-search") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "alpha" } });
    await act(async () => {
      mocks.triggerDebouncedSearch("alpha");
      await Promise.resolve();
    });
    expect(screen.getByTestId("blog-search-status")).toBeDefined();

    // Clear the search input and immediately retype the same query while the
    // next debounced request has not fired yet.
    fireEvent.input(input, { target: { value: "" } });
    fireEvent.input(input, { target: { value: "alpha" } });

    expect(screen.queryByTestId("blog-search-status")).toBeNull();
  });

  it("ignores a pre-clear in-flight error settling after clear and retype", async () => {
    const firstRequest = createDeferred<SortedResult[]>();
    mocks.setSearchHandler(() => firstRequest.promise);
    renderBlogList();
    const input = screen.getByTestId("blog-search") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "alpha" } });
    act(() => {
      mocks.triggerDebouncedSearch("alpha");
    });

    // User clears search and retypes the same query before the first request rejects.
    fireEvent.input(input, { target: { value: "" } });
    fireEvent.input(input, { target: { value: "alpha" } });

    await act(async () => {
      firstRequest.reject(new Error("stale failure"));
      await Promise.resolve();
    });

    expect(screen.queryByTestId("blog-search-status")).toBeNull();
  });
});
