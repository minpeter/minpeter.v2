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
import { Mention, SocialLink, XLink } from "./social-link";
import { Tab, Tabs } from "./tabs";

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
