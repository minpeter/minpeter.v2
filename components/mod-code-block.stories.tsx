import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ModCodeBlock } from "./mod-code-block";

const meta = {
  args: {
    data: {
      "availability-zone": "ap-northeast-2a",
      "cidr-block": "10.10.0.0/24",
      "vpc-id": "vpc-071ecca730edf705f",
    },
    template: `
aws ec2 create-subnet --vpc-id {{vpc-id}} \\
{{%TAB}}--cidr-block {{cidr-block}} \\
{{%TAB}}--availability-zone {{availability-zone}}`,
  },
  component: ModCodeBlock,
  decorators: [
    (Story) => (
      <div className="prose max-w-2xl p-4">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/ModCodeBlock",
} satisfies Meta<typeof ModCodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
