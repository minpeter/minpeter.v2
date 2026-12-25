import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ImageCarousel } from "./image-carousel";

const meta = {
  args: {
    alt: "Skateboard stand gallery",
    height: 320,
    images: [
      "/assets/products/skateboard-stand/scenes/scene-wall.webp",
      "/assets/products/skateboard-stand/scenes/scene-slot.webp",
      "/assets/products/skateboard-stand/scenes/scene-side.webp",
      "/assets/products/skateboard-stand/scenes/scene-top.webp",
    ],
  },
  component: ImageCarousel,
  decorators: [
    (Story) => (
      <div className="prose max-w-2xl p-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/ImageCarousel",
} satisfies Meta<typeof ImageCarousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const secondSlide = canvas.getByRole("tab", { name: "Go to slide 2" });
    await userEvent.click(secondSlide);
    await waitFor(() => {
      expect(secondSlide).toHaveAttribute("aria-selected", "true");
    });
  },
};
