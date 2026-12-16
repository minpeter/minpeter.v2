import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { NotFoundPage } from "./not-found-page";

const meta = {
  args: {
    backHref: "/",
    backLabel: "홈으로 돌아가기",
    description: "요청하신 페이지가 이동했거나 삭제되었을 수 있습니다.",
    navigationLabel: "사이트 탐색",
    showLanguageSelector: true,
    title: "페이지를 찾을 수 없어요",
  },
  component: NotFoundPage,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "Feedback/NotFoundPage",
} satisfies Meta<typeof NotFoundPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutLanguageSelector: Story = {
  args: {
    showLanguageSelector: false,
  },
};
