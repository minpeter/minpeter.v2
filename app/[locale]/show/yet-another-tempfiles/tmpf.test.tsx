// @vitest-environment jsdom

import type { MockInstance } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UploadResponse } from "./tmpf-api";
import {
  API_SUFFIX,
  downloadFile,
  TMPF_API_BASE,
  uploadFile,
} from "./tmpf-api";

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(
  window.URL,
  "createObjectURL"
);
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(
  window.URL,
  "revokeObjectURL"
);

function makeFile(name: string) {
  return new File(["dummy"], name, { type: "text/plain" });
}

describe("uploadFile response validation", () => {
  let fetchSpy: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();

    if (originalCreateObjectUrl) {
      Object.defineProperty(
        window.URL,
        "createObjectURL",
        originalCreateObjectUrl
      );
    } else {
      Reflect.deleteProperty(window.URL, "createObjectURL");
    }

    if (originalRevokeObjectUrl) {
      Object.defineProperty(
        window.URL,
        "revokeObjectURL",
        originalRevokeObjectUrl
      );
    } else {
      Reflect.deleteProperty(window.URL, "revokeObjectURL");
    }
  });

  it("encodes folder and file segments in download and view URLs", () => {
    expect(API_SUFFIX.DOWNLOAD("a/b", "my file#1?.txt")).toBe(
      "/dl/a%2Fb/my%20file%231%3F.txt"
    );
    expect(API_SUFFIX.VIEW("a/b", "my file#1?.txt")).toBe(
      "/view/a%2Fb/my%20file%231%3F.txt"
    );
  });

  it("returns the payload when the response has a valid shape", async () => {
    const payload = {
      files: [{ fileName: "a.txt" }, { fileName: "b.txt" }],
      folderId: "abc123",
    };
    fetchSpy.mockResolvedValue({
      json: () => Promise.resolve(payload),
      ok: true,
    } as Response);

    await expect(uploadFile([makeFile("a.txt")])).resolves.toStrictEqual(
      payload
    );
  });

  it("returns null when files is not an array", async () => {
    fetchSpy.mockResolvedValue({
      json: () =>
        Promise.resolve({
          files: "not-an-array",
          folderId: "abc123",
        }),
      ok: true,
    } as Response);

    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();
  });

  it("returns null when folderId is missing or not a string", async () => {
    fetchSpy.mockResolvedValueOnce({
      json: () => Promise.resolve({ files: [{ fileName: "a.txt" }] }),
      ok: true,
    } as Response);

    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();

    fetchSpy.mockResolvedValueOnce({
      json: () =>
        Promise.resolve({
          files: [{ fileName: "a.txt" }],
          folderId: 42,
        }),
      ok: true,
    } as Response);

    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();
  });

  it("returns null when a file entry lacks a string fileName", async () => {
    fetchSpy.mockResolvedValue({
      json: () =>
        Promise.resolve({
          files: [{ name: "a.txt" }],
          folderId: "abc123",
        }),
      ok: true,
    } as Response);

    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();
  });

  it("returns null when the payload is null or a non-object", async () => {
    fetchSpy.mockResolvedValueOnce({
      json: () => Promise.resolve(null),
      ok: true,
    } as Response);
    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();

    fetchSpy.mockResolvedValueOnce({
      json: () => Promise.resolve("ok"),
      ok: true,
    } as Response);
    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();
  });

  it("returns null when the request fails", async () => {
    fetchSpy.mockRejectedValue(new Error("network down"));

    await expect(uploadFile([makeFile("a.txt")])).resolves.toBeNull();
  });

  it("posts every input file as browser-managed multipart data", async () => {
    const files = [makeFile("a.txt"), makeFile("b.txt")];
    const payload = {
      files: files.map((file) => ({ fileName: file.name })),
      folderId: "abc123",
    } satisfies UploadResponse;
    fetchSpy.mockResolvedValue({
      json: () => Promise.resolve(payload),
      ok: true,
    } as Response);

    await expect(uploadFile(files)).resolves.toStrictEqual(payload);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [call] = fetchSpy.mock.calls;
    if (!call) {
      throw new TypeError("Expected one upload request");
    }
    expect(call[0]).toBe(`${TMPF_API_BASE}${API_SUFFIX.UPLOAD}`);
    expect(call[1]?.method).toBe("POST");
    expect(call[1]).not.toHaveProperty("headers");
    const requestBody = call[1]?.body;
    if (!(requestBody instanceof FormData)) {
      throw new TypeError("Expected multipart FormData body");
    }
    expect([...requestBody.entries()]).toStrictEqual(
      files.map((file) => ["file", file])
    );
  });

  it("downloads through a temporary anchor and cleans up synchronously", async () => {
    const sourceBlob = new Blob(["downloaded"], { type: "text/plain" });
    const createObjectUrl = vi.fn<(blob: Blob) => string>(
      () => "blob:tmpf-download"
    );
    const revokeObjectUrl = vi.fn<(url: string) => void>();
    Object.defineProperties(window.URL, {
      createObjectURL: {
        configurable: true,
        value: createObjectUrl,
      },
      revokeObjectURL: {
        configurable: true,
        value: revokeObjectUrl,
      },
    });
    const append = vi.spyOn(document.body, "append");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const remove = vi.spyOn(Element.prototype, "remove");
    fetchSpy.mockResolvedValue({
      blob: () => Promise.resolve(sourceBlob),
      ok: true,
    } as Response);

    await expect(downloadFile("folder", "a.txt")).resolves.toBeUndefined();

    expect(fetchSpy).toHaveBeenCalledWith(
      `${TMPF_API_BASE}${API_SUFFIX.DOWNLOAD("folder", "a.txt")}`
    );
    const anchor = append.mock.calls[0]?.[0];
    if (!(anchor instanceof HTMLAnchorElement)) {
      throw new TypeError("Expected a temporary download anchor");
    }
    expect(anchor.href).toBe("blob:tmpf-download");
    expect(anchor.download).toBe("a.txt");
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:tmpf-download");
    expect(document.body.contains(anchor)).toBe(false);

    const wrappedBlob = createObjectUrl.mock.calls[0]?.[0];
    if (!(wrappedBlob instanceof Blob)) {
      throw new TypeError("Expected a wrapped download Blob");
    }
    expect(wrappedBlob).not.toBe(sourceBlob);
    expect(wrappedBlob.type).toBe("");
    await expect(wrappedBlob.text()).resolves.toBe("downloaded");

    const callOrder = [
      createObjectUrl.mock.invocationCallOrder[0],
      append.mock.invocationCallOrder[0],
      click.mock.invocationCallOrder[0],
      revokeObjectUrl.mock.invocationCallOrder[0],
      remove.mock.invocationCallOrder[0],
    ].filter((order): order is number => order !== undefined);
    expect(callOrder).toHaveLength(5);
    expect(callOrder).toStrictEqual([...callOrder].sort((a, b) => a - b));
  });

  it.each([
    {
      arrange(spy: typeof fetchSpy, error: Error) {
        spy.mockRejectedValueOnce(error);
      },
      stage: "request",
    },
    {
      arrange(spy: typeof fetchSpy, error: Error) {
        spy.mockResolvedValueOnce({
          blob: () => Promise.reject(error),
          ok: true,
        } as Response);
      },
      stage: "blob body",
    },
  ])("propagates $stage failures", async ({ arrange }) => {
    const requestError = new Error("download unavailable");
    arrange(fetchSpy, requestError);

    await expect(downloadFile("folder", "a.txt")).rejects.toBe(requestError);

    expect(fetchSpy).toHaveBeenCalledWith(
      `${TMPF_API_BASE}${API_SUFFIX.DOWNLOAD("folder", "a.txt")}`
    );
  });
});
