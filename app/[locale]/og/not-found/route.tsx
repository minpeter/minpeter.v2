import { cacheLife } from "next/cache";

import { routing } from "@/shared/i18n/routing";
import { createOgImageBytes, ogImageBytesResponse } from "@/shared/og-image";
import { resolveLocale } from "@/shared/utils/metadata";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

async function getNotFoundOgImage(locale: string) {
  "use cache";
  cacheLife("max");

  return await createOgImageBytes({
    locale,
    title: "minpeter | 404",
  });
}

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ locale: string }> }
) => {
  const { locale } = await params;

  return ogImageBytesResponse(await getNotFoundOgImage(resolveLocale(locale)));
};
