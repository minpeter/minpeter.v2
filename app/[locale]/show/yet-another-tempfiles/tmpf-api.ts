export const TMPF_API_BASE = "https://api.tmpf.me";

export const API_SUFFIX = {
  DOWNLOAD(folderId: string, fileName: string) {
    return `/dl/${encodeURIComponent(folderId)}/${encodeURIComponent(fileName)}`;
  },
  UPLOAD: "/upload",
  VIEW(folderId: string, fileName: string) {
    return `/view/${encodeURIComponent(folderId)}/${encodeURIComponent(fileName)}`;
  },
};

export async function downloadFile(folderId: string, fileName: string) {
  const response = await fetch(
    `${TMPF_API_BASE}${API_SUFFIX.DOWNLOAD(folderId, fileName)}`
  );
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status}`);
  }
  const responseBlob = await response.blob();
  const url = window.URL.createObjectURL(new Blob([responseBlob]));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;

  document.body.append(a);
  a.click();

  window.URL.revokeObjectURL(url);
  a.remove();
}

export interface UploadResponse {
  files: {
    fileName: string;
  }[];
  folderId: string;
}

function isUploadResponse(value: unknown): value is UploadResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as { files?: unknown; folderId?: unknown };
  return (
    typeof candidate.folderId === "string" &&
    Array.isArray(candidate.files) &&
    candidate.files.every(
      (file: unknown) =>
        typeof file === "object" &&
        file !== null &&
        typeof (file as { fileName?: unknown }).fileName === "string"
    )
  );
}

export async function uploadFile(file: File[]): Promise<UploadResponse | null> {
  const formData = new FormData();
  for (const f of file) {
    formData.append("file", f);
  }

  try {
    const response = await fetch(`${TMPF_API_BASE}${API_SUFFIX.UPLOAD}`, {
      body: formData,
      method: "POST",
    });
    if (!response.ok) {
      return null;
    }
    const payload: unknown = await response.json();
    return isUploadResponse(payload) ? payload : null;
  } catch {
    return null;
  }
}
