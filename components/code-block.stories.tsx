import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CodeBlock } from "./code-block";

const meta = {
  args: {
    code: `export function greet(name: string) {
  return \`Hello, \${name}!\`;
}`,
    language: "typescript",
  },
  component: CodeBlock,
  decorators: [
    (Story) => (
      <div className="prose max-w-2xl p-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/CodeBlock",
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Multiline: Story = {};

export const SingleLine: Story = {
  args: {
    code: "const answer = 42; // highlighted inline",
  },
};
