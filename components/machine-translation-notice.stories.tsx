import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MachineTranslationNotice } from "./machine-translation-notice";

const meta = {
  component: MachineTranslationNotice,
  decorators: [
    (Story) => (
      <div className="max-w-lg p-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/MachineTranslationNotice",
} satisfies Meta<typeof MachineTranslationNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Translated: Story = {};

export const GeneratedByModel: Story = {
  args: {
    generatedBy: "GPT-5",
  },
};
