import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ModeToggle } from "./theme-toggle";

const meta = {
  args: {
    label: "Toggle theme",
  },
  component: ModeToggle,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Navigation/ThemeToggle",
} satisfies Meta<typeof ModeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
