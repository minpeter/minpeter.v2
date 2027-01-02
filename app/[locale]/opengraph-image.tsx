import { routing } from "@/shared/i18n/routing";
import { createOgImageResponse } from "@/shared/og-image";

export const alt = "minpeter — software engineer";
export const size = { height: 630, width: 1200 };
export const contentType = "image/png";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return createOgImageResponse({ locale, title: "minpeter" });
}
