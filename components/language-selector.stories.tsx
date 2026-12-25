import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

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

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByTestId("language-selector");
    await userEvent.click(trigger);
    await expect(await body.findByText("English")).toBeVisible();
    await userEvent.keyboard("{Escape}");
  },
};
