import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import silhouette from "@/shared/maru60-silhouette.json" with { type: "json" };

import { KeycapThumbnail } from "./keycap-thumbnail";
import { ProductMediaSkeleton } from "./product-media-skeleton";
import { StoreCtaLink } from "./store-cta-link";

const meta = {
  decorators: [
    (Story) => (
      <div className="bg-background text-foreground p-8" data-store="">
        <Story />
      </div>
    ),
  ],
  title: "Store/Components",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const CallToAction: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      <StoreCtaLink
        href="https://smartstore.naver.com/petermade"
        intent="buy"
        productSlug="maru60"
      >
        Buy on Smart Store
      </StoreCtaLink>
      <StoreCtaLink
        href="https://smartstore.naver.com/petermade"
        intent="notify"
        productSlug="skateboard-stand"
      >
        Notify me
      </StoreCtaLink>
    </div>
  ),
};

export const KeycapThumbnails: Story = {
  render: () => (
    <div className="grid max-w-md grid-cols-4 gap-3">
      <div className="store-custom-option store-custom-kit aspect-square">
        <KeycapThumbnail id="inventor" />
      </div>
      <div className="store-custom-option store-custom-kit aspect-square">
        <KeycapThumbnail id="retro-programmer-retail" />
      </div>
      <div className="store-custom-option store-custom-kit aspect-square">
        <KeycapThumbnail id="nicepbt-bow-retail" />
      </div>
      <div className="store-custom-option store-custom-kit aspect-square">
        <KeycapThumbnail id="pbtfans-wob-retail" />
      </div>
    </div>
  ),
};

export const SilhouetteSkeleton: Story = {
  render: () => (
    <div className="max-w-md">
      <ProductMediaSkeleton
        className="aspect-[4/3] w-full rounded-none"
        outline={silhouette.outline}
      />
    </div>
  ),
};
