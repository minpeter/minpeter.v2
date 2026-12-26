import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { BlogCallout, BlogRelatedLink } from "./blog-callout";

const meta = {
  args: {
    children:
      "Neutral tokens keep callouts readable without introducing accent noise.",
    title: "Design note",
    type: "info",
  },
  argTypes: {
    type: {
      control: "select",
      options: ["info", "tip", "idea", "success", "warn", "warning", "error"],
    },
  },
  component: BlogCallout,
  decorators: [
    (Story) => (
      <div className="blog-post-page">
        <div className="prose m-0 max-w-2xl p-6">
          <div data-blog-body="">
            <Story />
          </div>
        </div>
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/BlogCallout",
} satisfies Meta<typeof BlogCallout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const callout = canvas.getByRole("note");
    const title = canvas.getByText("Design note");
    const marker = callout.querySelector(".blog-callout-marker");

    await expect(callout).toHaveAttribute("data-callout-type", "info");
    await expect(title).toBeVisible();
    await expect(marker).not.toBeNull();
    const markerRect = (marker as HTMLElement).getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    await expect(markerRect.left).toBeLessThan(titleRect.left);
    await expect(Math.abs(markerRect.top - titleRect.top)).toBeLessThan(8);
  },
};

export const AllTypes: Story = {
  render: () => (
    <div className="space-y-4">
      <BlogCallout title="Info" type="info">
        Informational context that supplements the surrounding paragraph.
      </BlogCallout>
      <BlogCallout title="Idea" type="idea">
        Alternative pattern or design exploration worth trying.
      </BlogCallout>
      <BlogCallout title="Success" type="success">
        Verified configuration or confirmed migration step.
      </BlogCallout>
      <BlogCallout title="Warning" type="warning">
        Caveat to double-check before enabling in production.
      </BlogCallout>
      <BlogCallout title="Error" type="error">
        Breaking behavior or misconfiguration to avoid.
      </BlogCallout>
    </div>
  ),
};

export const RelatedLink: Story = {
  render: () => (
    <BlogRelatedLink>
      <a href="/blog">Related: Architecture notes on Cache Components</a>
    </BlogRelatedLink>
  ),
};
