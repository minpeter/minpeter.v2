// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type * as nextNavigation from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import Page from "../page";
import type * as recentPostsModule from "../recent-posts";

// Async server component: jsdom cannot render it, so stub it out here.
vi.mock(
  import("../recent-posts"),
  () =>
    ({
      RecentPosts: () => null,
    }) as unknown as Partial<typeof recentPostsModule>
);

vi.mock(import("next/navigation"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePathname: () => "/",
  } satisfies typeof nextNavigation;
});

const messages = {
  common: {
    selectLanguage: "언어 선택",
    siteNavigation: "사이트 탐색",
  },
  home: {
    exploreLabel: "둘러보기",
    homeLabel: "minpeter 홈",
    introduction:
      "글을 쓰고, 디자인하고, 코드를 짭니다. 아이디어를 소프트웨어로 구현합니다.",
    role: "소프트웨어 엔지니어",
    sections: {
      developmentNotes: {
        description: "기술 메모와 튜토리얼, 소프트웨어를 만들며 배운 것들.",
        title: "개발 노트",
      },
      events: {
        description:
          "서울과 샌프란시스코에서 운영·공동주최한 밋업, 해커톤, 컨퍼런스.",
        title: "이벤트",
      },
      interactiveExperiments: {
        description: "AI 인프라, 에이전트 도구, 작은 인터랙티브 실험.",
        title: "프로젝트와 실험",
      },
      products: {
        description: "피터메이드(PETERMADE) — 직접 설계하고 출력한 물건들.",
        title: "제품",
      },
      resume: {
        description: "경력, 프로젝트, 오픈소스 활동.",
        title: "이력서",
      },
    },
    socialLabel: "소셜 링크",
    socialTitle: "소셜",
  },
} as const;

function renderHome() {
  return render(
    <NextIntlClientProvider locale="ko" messages={messages}>
      <Page />
    </NextIntlClientProvider>
  );
}

describe("app/[locale]/page.tsx home", () => {
  it("renders the shared site bar: tappable logo and language selector", () => {
    renderHome();

    const homeLink = screen.getByRole("link", { name: "minpeter 홈" });
    // `tap-target` grows the 32px icon's hit area to 44px on touch screens.
    expect(homeLink.className).toContain("tap-target");
    expect(screen.getByTestId("language-selector")).toBeDefined();
  });

  it("uses type scale tokens instead of arbitrary bracket values", () => {
    renderHome();

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.className).toContain("tracking-tight");
    expect(heading.className).not.toContain("tracking-[");

    const intro = screen.getByText(
      "글을 쓰고, 디자인하고, 코드를 짭니다. 아이디어를 소프트웨어로 구현합니다."
    );
    expect(intro.className).toContain("text-sm");
    expect(intro.className).toContain("leading-snug");
    expect(intro.className).not.toContain("text-[15px]");
    expect(intro.className).not.toContain("leading-[");
    expect(intro.className).not.toContain("tracking-[");
  });
});
