import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SiteNav } from "@/components/site-nav";
import { EVENTS } from "@/shared/events";

import { EventsMarqueeSection } from "./events-marquee-section";

const meta = {
  args: {
    events: EVENTS,
    header: (
      <SiteNav
        home={{ href: "/", label: "홈으로" }}
        navigationLabel="이벤트 페이지 탐색"
      />
    ),
  },
  component: EventsMarqueeSection,
  parameters: {
    layout: "fullscreen",
  },
  title: "Events/EventsMarqueeSection",
} satisfies Meta<typeof EventsMarqueeSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
