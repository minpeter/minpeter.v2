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
  title: "Blog/MDX Tabs",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PackageManagerTabs: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pnpmTab = canvas.getByRole("tab", { name: "pnpm" });
    await userEvent.click(pnpmTab);
    await expect(pnpmTab).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByText(PNPM_ADD_PATTERN)).toBeVisible();
  },
  render: () => (
    <CodeBlockTabs defaultValue="npm" groupId="story-pkg-tabs" persist>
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
