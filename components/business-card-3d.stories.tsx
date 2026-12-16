import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BusinessCard3D } from "./business-card-3d";
import { BusinessCard3DSkeleton } from "./business-card-3d-skeleton";

const meta = {
  args: {
    copy: {
      focus: "AI 인프라 · 에이전트 · 오브젝트",
      linksLabel: "연락처 및 활동 링크",
      location: "서울, 대한민국",
      primaryName: "민웅기",
      role: "소프트웨어 엔지니어 · 피터메이드",
      secondaryName: "Woonggi Min",
      sectionLabel: "3D 명함",
      stageLabel:
        "minpeter 3D 명함 — 드래그하거나 화살표 키로 회전하고, 스페이스 키로 뒤집을 수 있습니다",
    },
  },
  component: BusinessCard3D,
  decorators: [
    (Story) => (
      <section className="site-page py-8">
        <Story />
      </section>
    ),
  ],
  tags: ["autodocs"],
  title: "Showcase/BusinessCard3D",
} satisfies Meta<typeof BusinessCard3D>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {};

export const Skeleton: Story = {
  render: () => <BusinessCard3DSkeleton />,
};
