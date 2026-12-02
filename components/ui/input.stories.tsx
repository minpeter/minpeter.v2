import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Input } from "./input";
import { Label } from "./label";

const meta = {
  args: {
    placeholder: "Type something...",
    type: "text",
  },
  component: Input,
  tags: ["autodocs"],
  title: "UI/Input",
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithLabel: Story = {
  render: () => (
    <div className="grid w-full max-w-sm gap-2">
      <Label htmlFor="story-email">Email</Label>
      <Input id="story-email" placeholder="hello@minpeter.com" type="email" />
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    disabled: true,
    value: "Read-only value",
  },
};

export const Invalid: Story = {
  args: {
    "aria-invalid": true,
    defaultValue: "invalid-input",
  },
};
