import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { CSSProperties } from "react";

import {
  CodeBlock,
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  Pre,
} from "./code-block";
import { Heading } from "./heading";
import { ImageZoom } from "./image-zoom";
import { PullRequest } from "./pull-request";
import { Mention, SocialLink, XLink } from "./social-link";
import { Tab, Tabs } from "./tabs";
import { Tweet } from "./tweet";

const SHIKI_COMMAND = {
  "--shiki-dark": "#B392F0",
  "--shiki-light": "#6F42C1",
} as CSSProperties;

const SHIKI_ARG = {
  "--shiki-dark": "#9ECBFF",
  "--shiki-light": "#0A3069",
} as CSSProperties;

const SHIKI_KEYWORD = {
  "--shiki-dark": "#F97583",
  "--shiki-light": "#B31D28",
} as CSSProperties;

const SHIKI_IDENT = {
  "--shiki-dark": "#E1E4E8",
  "--shiki-light": "#24292E",
} as CSSProperties;

const SHIKI_STRING = {
  "--shiki-dark": "#9ECBFF",
  "--shiki-light": "#0A3069",
} as CSSProperties;

const meta = {
  decorators: [
    (Story) => (
      <div className="blog-post-page">
        <div className="prose m-0 max-w-2xl p-6">
          <div data-blog-body="">
            <Story />
          </div>
        </div>
      </div>
    ),
  ],
  title: "Blog/MDX Primitives",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PackageManagerTabs: Story = {
  render: () => (
    <CodeBlockTabs defaultValue="npm" groupId="story-pkg" persist>
      <CodeBlockTabsList>
        <CodeBlockTabsTrigger value="npm">npm</CodeBlockTabsTrigger>
        <CodeBlockTabsTrigger value="pnpm">pnpm</CodeBlockTabsTrigger>
        <CodeBlockTabsTrigger value="yarn">yarn</CodeBlockTabsTrigger>
        <CodeBlockTabsTrigger value="bun">bun</CodeBlockTabsTrigger>
      </CodeBlockTabsList>
      <CodeBlockTab value="npm">
        <CodeBlock>
          <Pre>
            <code>
              <span className="line">
                <span style={SHIKI_COMMAND}>npm</span>{" "}
                <span style={SHIKI_ARG}>
                  install @ui-sdk/react @ui-sdk/core
                </span>
              </span>
            </code>
          </Pre>
        </CodeBlock>
      </CodeBlockTab>
      <CodeBlockTab value="pnpm">
        <CodeBlock>
          <Pre>
            <code>
              <span className="line">
                <span style={SHIKI_COMMAND}>pnpm</span>{" "}
                <span style={SHIKI_ARG}>add @ui-sdk/react @ui-sdk/core</span>
              </span>
            </code>
          </Pre>
        </CodeBlock>
      </CodeBlockTab>
      <CodeBlockTab value="yarn">
        <CodeBlock>
          <Pre>
            <code>
              <span className="line">
                <span style={SHIKI_COMMAND}>yarn</span>{" "}
                <span style={SHIKI_ARG}>add @ui-sdk/react @ui-sdk/core</span>
              </span>
            </code>
          </Pre>
        </CodeBlock>
      </CodeBlockTab>
      <CodeBlockTab value="bun">
        <CodeBlock>
          <Pre>
            <code>
              <span className="line">
                <span style={SHIKI_COMMAND}>bun</span>{" "}
                <span style={SHIKI_ARG}>add @ui-sdk/react @ui-sdk/core</span>
              </span>
            </code>
          </Pre>
        </CodeBlock>
      </CodeBlockTab>
    </CodeBlockTabs>
  ),
};

export const TitledCodeBlock: Story = {
  render: () => (
    <CodeBlock title="app/globals.css">
      <Pre>
        <code>
          <span className="line">
            <span style={SHIKI_KEYWORD}>@layer</span>{" "}
            <span style={SHIKI_IDENT}>ui-sdk;</span>
          </span>
          {"\n"}
          <span className="line">
            <span style={SHIKI_KEYWORD}>@import</span>{" "}
            <span style={SHIKI_STRING}>&quot;tailwindcss&quot;</span>
            <span style={SHIKI_IDENT}>;</span>
          </span>
          {"\n"}
          <span className="line">
            <span style={SHIKI_KEYWORD}>@import</span>{" "}
            <span style={SHIKI_STRING}>
              &quot;./styles/blog-prose.css&quot;
            </span>
            <span style={SHIKI_IDENT}>;</span>
          </span>
        </code>
      </Pre>
    </CodeBlock>
  ),
};

export const ContentTabs: Story = {
  render: () => (
    <Tabs items={["Server", "Client"]}>
      <Tab>
        <p>Server Components render static HTML without shipping client JS.</p>
      </Tab>
      <Tab>
        <p>
          Client islands wrap interactive controls under Suspense boundaries.
        </p>
      </Tab>
    </Tabs>
  ),
};

export const SectionHeadings: Story = {
  render: () => (
    <div>
      <Heading as="h2" className="mt-0" id="architecture">
        Architecture
      </Heading>
      <p>Hover or focus the heading to copy its direct anchor link.</p>
      <Heading as="h3" id="tokens">
        Design Tokens
      </Heading>
      <p>Neutral gray palette with flat rules and accessible contrast.</p>
    </div>
  ),
};

export const ZoomableImage: Story = {
  render: () => (
    <ImageZoom
      alt="Skateboard stand gallery wall"
      className="h-auto max-h-[360px] w-auto"
      height={400}
      src="/assets/products/skateboard-stand/scenes/scene-wall.webp"
      width={600}
    />
  ),
};

export const SocialLinks: Story = {
  render: () => (
    <div className="space-y-4">
      <p>
        사람 태그와 플랫폼 링크 예시: <Mention x="gakonst" />,{" "}
        <Mention github="minpeter" />, <Mention linkedin="minpeter" />,{" "}
        <Mention threads="minpeter" />. 실명 표기도 가능하다:{" "}
        <Mention linkedin="minpeter">Woonggi Min</Mention>,{" "}
        <SocialLink href="https://github.com/vllm-project/vllm/pull/16890">
          vLLM PR #16890
        </SocialLink>
        .
      </p>
      <p>
        바르샤바의 디자인 엔지니어 Maksym Kunytsia(
        <XLink handle="marten_maxxx" />
        )가{" "}
        <XLink href="https://x.com/marten_maxxx/status/2135395547121176906">
          <code>subscription calendar interaction 📆</code>
        </XLink>
        를 올렸고, 12시간 뒤{" "}
        <XLink href="https://x.com/marten_maxxx/status/2136118357321830689">
          &quot;내 디자인을 타이포그래피, 색상, UI 요소까지 그대로 베껴 놓고 내
          원본 글 아래에서 복제품을 홍보하다니 염치가 없다&quot;
        </XLink>
        고 적었다.
      </p>
      <table>
        <thead>
          <tr>
            <th>플랫폼</th>
            <th>사람 태그</th>
            <th>링크 예시</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>X</td>
            <td>
              <Mention x="gakonst" />
            </td>
            <td>
              <XLink href="https://x.com/dmitriychuta/status/1905164221727621197">
                출시 트윗
              </XLink>
            </td>
          </tr>
          <tr>
            <td>GitHub</td>
            <td>
              <Mention github="aarnphm" />
            </td>
            <td>
              <SocialLink href="https://github.com/minpeter/minpeter.v2">
                minpeter/minpeter.v2
              </SocialLink>
            </td>
          </tr>
          <tr>
            <td>LinkedIn</td>
            <td>
              <Mention linkedin="minpeter" />
            </td>
            <td>
              <SocialLink href="https://www.linkedin.com/in/minpeter/">
                Woonggi Min
              </SocialLink>
            </td>
          </tr>
          <tr>
            <td>Threads</td>
            <td>
              <Mention threads="minpeter" />
            </td>
            <td>
              <SocialLink href="https://www.threads.com/@minpeter">
                Threads 프로필
              </SocialLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  ),
};

export const InlineTweet: Story = {
  render: () => (
    <div className="space-y-10">
      <p>
        Auto-rail layout (single portrait photo defaults to 9.5rem side-rail on
        desktop and 5.25rem mini-rail on mobile, with bottom provenance
        colophon):
      </p>
      <Tweet
        date="2026-10-18T15:59:12Z"
        handle="minpeter"
        id="2111849585652203525"
        lang="en"
        media={[
          {
            alt: "택배 상자 위에 올려 전신 거울 앞에 세운 ThinkPad와 거울에 비친 초록색 지문인식 LED 디버깅 셋업",
            height: 1600,
            src: "/assets/tweets/2111849585652203525/setup.webp",
            width: 1200,
          },
        ]}
        mediaLayout="rail"
      >
        <p>{"✅ Camera\n✅ Mirror"}</p>
        <p>Peak setup for debugging a fingerprint LED driver.</p>
      </Tweet>

      <p>Stack layout (explicit full-width plate with 15rem portrait media):</p>
      <Tweet
        date="2026-10-18T15:59:12Z"
        handle="minpeter"
        id="2111849585652203525"
        lang="en"
        media={[
          {
            alt: "택배 상자 위에 올려 전신 거울 앞에 세운 ThinkPad와 거울에 비친 초록색 지문인식 LED 디버깅 셋업",
            height: 1600,
            src: "/assets/tweets/2111849585652203525/setup.webp",
            width: 1200,
          },
        ]}
        mediaLayout="stack"
      >
        <p>{"✅ Camera\n✅ Mirror"}</p>
        <p>Peak setup for debugging a fingerprint LED driver.</p>
      </Tweet>

      <p>
        Edge cases: Text-only, Quote-tweet (depth-1), Japanese + Note, Deleted +
        Archive URL, RTL:
      </p>
      <Tweet
        date="2026-10-18T15:59:12Z"
        handle="minpeter"
        id="2111849585652203525"
        lang="en"
      >
        <p>{"✅ Camera\n✅ Mirror"}</p>
        <p>Peak setup for debugging a fingerprint LED driver.</p>
      </Tweet>

      <Tweet
        date="2026-10-18T22:11:00Z"
        handle="minpeter"
        id="2111943134255239361"
        lang="en"
        quoted={{
          date: "2026-10-18T15:59:12Z",
          handle: "minpeter",
          id: "2111849585652203525",
          lang: "en",
          text: "✅ Camera\n✅ Mirror\n\nPeak setup for debugging a fingerprint LED driver.",
        }}
      >
        <p>it works!</p>
      </Tweet>

      <Tweet
        author="nmdev"
        date="2026-04-02T09:00:00Z"
        handle="nmdev_v"
        id="2039000000000000000"
        lang="ja"
        note="리퀴드웨어 논쟁 당시 일본 개발자 반응."
      >
        <p>ソフトウェアが使い捨てになる時代のUI設計。</p>
      </Tweet>

      <Tweet
        archiveUrl="https://web.archive.org/web/2026/https://x.com/BlueSnyaiper/status/2135691862912672032"
        date="2026-11-10T03:00:00Z"
        handle="BlueSnyaiper"
        id="2135691862912672032"
        lang="en"
        status="deleted"
      >
        <p>Original post is no longer available on X.</p>
      </Tweet>

      <Tweet
        author="aalghu"
        date="2026-05-01T12:00:00Z"
        handle="aalghu"
        id="2045000000000000000"
        lang="ar"
      >
        <p>تصميم واجهات عربية نظيفة بدون بطاقات مزعجة.</p>
      </Tweet>
    </div>
  ),
};

export const InlinePullRequest: Story = {
  render: () => (
    <div className="space-y-10">
      <p>
        Unified Content-First Provenance Plate for GitHub PRs (text + bullets +
        inline code, closed unmerged, and long 34-char repository slug):
      </p>
      <PullRequest
        additions={1641}
        date="2026-10-19"
        deletions={1}
        lang="en"
        status="open"
        title="Light the ThinkPad fingerprint LED in libfprint-git"
        url="https://github.com/omacom/omarchy-pkgs/pull/1264"
      >
        <p>
          On ThinkPads whose power button fingerprint reader has an LED,
          Lenovo&apos;s Windows driver turns it green while a finger is expected
          and blinks amber on reject. <code>libfprint</code> never sends that
          command, so on Omarchy the LED stays off.
        </p>
        <ul>
          <li>
            Reverse-engineered <code>synaWudfBioUsb136.dll</code> six-event LED
            table
          </li>
          <li>
            Sends <code>VCSFW_CMD_LED_EX2</code> (0x39) on verify, identify,
            enroll, and turns LED off on suspend
          </li>
        </ul>
      </PullRequest>

      <PullRequest
        additions={343}
        date="2026-07-29"
        deletions={5}
        lang="ko"
        status="closed"
        title="feat(search): add Dubeolsik layout fallback"
        url="https://github.com/atuinsh/atuin/pull/3781"
      >
        <p>
          한글 입력 상태로 친 <code>ㄷㅅ 재가</code> → <code>et work</code>,{" "}
          <code>햣</code> → <code>git</code> 두벌식 폴백 검색. 메인테이너와 검색
          도구의 입력 추측 경계를 토론한 뒤 미머지 클로즈.
        </p>
      </PullRequest>

      <PullRequest
        additions={536}
        date="2026-02-24"
        deletions={461}
        lang="en"
        status="merged"
        title="refactor(hashline-edit): align tool payload to op/pos/end/lines"
        url="https://github.com/code-yeongyu/oh-my-openagent/pull/2079"
      >
        <p>
          Reduces schema ambiguity from 8 types / 8 fields down to 3×3 (
          <code>op</code> + optional <code>pos</code>/<code>end</code> +{" "}
          <code>lines</code>) and adds 46 benchmark tests.
        </p>
      </PullRequest>
    </div>
  ),
};
