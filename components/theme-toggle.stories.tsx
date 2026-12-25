import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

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

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("button", { name: "Toggle theme" });
    const initialPressed = toggle.getAttribute("aria-pressed");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute(
      "aria-pressed",
      initialPressed === "true" ? "false" : "true"
    );
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute(
      "aria-pressed",
      initialPressed ?? "false"
    );
  },
};
