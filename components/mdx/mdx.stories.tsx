import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { CSSProperties } from "react";
import { expect, userEvent, within } from "storybook/test";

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
import { Tab, Tabs } from "./tabs";

const PNPM_ADD_PATTERN = /add @ui-sdk\/react @ui-sdk\/core/iu;
const CLIENT_ISLANDS_PATTERN = /Client islands wrap interactive controls/iu;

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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pnpmTab = canvas.getByRole("tab", { name: "pnpm" });
    await userEvent.click(pnpmTab);
    await expect(pnpmTab).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByText(PNPM_ADD_PATTERN)).toBeVisible();
  },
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const clientTab = canvas.getByRole("tab", { name: "Client" });
    await userEvent.click(clientTab);
    await expect(clientTab).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByText(CLIENT_ISLANDS_PATTERN)).toBeVisible();
  },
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
