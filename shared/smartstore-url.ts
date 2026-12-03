/**
 * Appends Naver Smart Store's official custom-channel NT parameters (`nt_source`, `nt_medium`,
 * `nt_detail`) to outbound store/marketing links while preserving the marketing link fee discount
 * and leaving canonical JSON-LD URLs untouched.
 */
export function buildTrackedSmartStoreUrl(
  rawUrl: string,
  detail: string
): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has("nt_source")) {
      parsed.searchParams.set("nt_source", "minpeter.com");
    }
    if (!parsed.searchParams.has("nt_medium")) {
      parsed.searchParams.set("nt_medium", "website");
    }
    if (detail && !parsed.searchParams.has("nt_detail")) {
      parsed.searchParams.set("nt_detail", detail);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
