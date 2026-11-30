import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LanguageSelector } from "./language-selector";

const meta = {
  component: LanguageSelector,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Navigation/LanguageSelector",
} satisfies Meta<typeof LanguageSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
