import { notFound } from "next/navigation";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getLLMText } from "@/shared/get-llm-text";
import { routing } from "@/shared/i18n/routing";
import { getLocalizedPost, getLocalizedPosts } from "@/shared/source";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ locale: string; slug?: string[] }> }
) {
  const { locale, slug } = await params;
  const page = getLocalizedPost(slug, locale);

  if (!page) {
    notFound();
  }

  const content = await getLLMText(page);

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    getLocalizedPosts(locale).map((post) => ({
      locale,
      slug: post.slugs,
    }))
  );
}
