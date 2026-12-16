import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ErrorPanel } from "./error-panel";

function createError(
  message: string,
  options?: { digest?: string; name?: string }
) {
  const err: Error & { digest?: string } = new Error(message);
  if (options?.name) {
    err.name = options.name;
  }
  if (options?.digest) {
    err.digest = options.digest;
  }
  return err;
}

const noop = () => {
  // no-op for story preview
};

const meta = {
  args: {
    error: createError("Unexpected route failure", { digest: "err_2026_demo" }),
    namespace: "general",
    retry: noop,
  },
  argTypes: {
    namespace: {
      control: "select",
      options: ["general", "blog", "blogList"],
    },
  },
  component: ErrorPanel,
  decorators: [
    (Story) => (
      <div className="px-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Feedback/ErrorPanel",
} satisfies Meta<typeof ErrorPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const General: Story = {};

export const BlogPost: Story = {
  args: {
    error: createError("Failed to render blog article"),
    namespace: "blog",
  },
};

export const BlogList: Story = {
  args: {
    error: createError("Failed to load blog index"),
    namespace: "blogList",
  },
};

export const ChunkLoadError: Story = {
  args: {
    error: createError("Loading chunk failed", {
      digest: "chunk_stale_build",
      name: "ChunkLoadError",
    }),
    namespace: "general",
  },
};
