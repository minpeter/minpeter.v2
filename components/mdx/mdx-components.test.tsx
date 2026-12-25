// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/shared/i18n/en.json";

import {
  CodeBlock,
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  Pre,
} from "./code-block";
import { Heading } from "./heading";
import { ImageZoom } from "./image-zoom";
import { BlogTable, BlogTableCell, BlogTableHeaderCell } from "./table";
import { Tab, Tabs } from "./tabs";

const clipboardMock = vi.hoisted(() => ({
  copyToClipboard: vi.fn<(text: string) => Promise<void>>(() =>
    Promise.resolve()
  ),
}));

vi.mock(import("@/components/code-block-copy"), () => ({
  copyToClipboard: clipboardMock.copyToClipboard,
}));

function renderWithIntl(ui: ReactNode) {
  return render(
    <NextIntlClientProvider
      locale="en"
      messages={
        en as unknown as ComponentProps<
          typeof NextIntlClientProvider
        >["messages"]
      }
    >
      {ui}
    </NextIntlClientProvider>
  );
}

beforeEach(() => {
  if (!Element.prototype.getAnimations) {
    Element.prototype.getAnimations = () => [];
  }
  clipboardMock.copyToClipboard.mockReset();
  clipboardMock.copyToClipboard.mockResolvedValue();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("MDX Heading", () => {
  it("copies the section hash URL and updates the accessible status label", async () => {
    window.history.replaceState(null, "", "/en/blog/sample");
    renderWithIntl(
      <Heading as="h2" id="install">
        Install
      </Heading>
    );

    const copyButton = screen.getByRole("button", { name: "Copy anchor link" });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(clipboardMock.copyToClipboard).toHaveBeenCalledWith(
        "http://localhost:3000/en/blog/sample#install"
      );
      expect(
        screen.getByRole("button", { name: "Copied anchor link" })
      ).toBeTruthy();
    });
  });

  it("swallows clipboard rejection without crashing", async () => {
    clipboardMock.copyToClipboard.mockRejectedValueOnce(new Error("denied"));
    renderWithIntl(
      <Heading as="h2" id="denied">
        Denied
      </Heading>
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy anchor link" }));

    await waitFor(() => {
      expect(clipboardMock.copyToClipboard).toHaveBeenCalledOnce();
    });
    expect(
      screen.getByRole("button", { name: "Copy anchor link" })
    ).toBeTruthy();
  });
});

describe("MDX CodeBlock and CodeBlockTabs", () => {
  it("exposes a keyboard-focusable code region and copies code without ignored nodes", async () => {
    renderWithIntl(
      <CodeBlock title="setup.ts">
        <Pre>
          <code>
            {"const a = 1;"}
            <span className="nd-copy-ignore">ignored</span>
            {"const b = 2;"}
          </code>
        </Pre>
      </CodeBlock>
    );

    const region = screen.getByRole("region", { name: "setup.ts" });
    expect(region.getAttribute("tabindex")).toBe("0");

    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));

    await waitFor(() => {
      expect(clipboardMock.copyToClipboard).toHaveBeenCalledWith(
        "const a = 1;\nconst b = 2;"
      );
      expect(screen.getByRole("button", { name: "Copied code" })).toBeTruthy();
    });
  });

  it("syncs persisted package-manager tabs across sibling groups and supports arrow keys", () => {
    renderWithIntl(
      <>
        <CodeBlockTabs defaultValue="npm" groupId="pkg" persist>
          <CodeBlockTabsList>
            <CodeBlockTabsTrigger value="npm">npm</CodeBlockTabsTrigger>
            <CodeBlockTabsTrigger value="pnpm">pnpm</CodeBlockTabsTrigger>
          </CodeBlockTabsList>
          <CodeBlockTab value="npm">npm install</CodeBlockTab>
          <CodeBlockTab value="pnpm">pnpm add</CodeBlockTab>
        </CodeBlockTabs>
        <CodeBlockTabs defaultValue="npm" groupId="pkg" persist>
          <CodeBlockTabsList>
            <CodeBlockTabsTrigger value="npm">npm</CodeBlockTabsTrigger>
            <CodeBlockTabsTrigger value="pnpm">pnpm</CodeBlockTabsTrigger>
          </CodeBlockTabsList>
          <CodeBlockTab value="npm">npm run dev</CodeBlockTab>
          <CodeBlockTab value="pnpm">pnpm dev</CodeBlockTab>
        </CodeBlockTabs>
      </>
    );

    const [firstNpm] = screen.getAllByRole("tab", { name: "npm" });
    firstNpm.focus();
    fireEvent.keyDown(firstNpm, { key: "ArrowRight" });

    expect(screen.getByText("pnpm add")).toBeTruthy();
    expect(screen.getByText("pnpm dev")).toBeTruthy();
    expect(window.localStorage.getItem("mdx-tabs:pkg")).toBe("pnpm");
  });
});

describe("MDX Tabs", () => {
  it("switches tabs with keyboard navigation and resolves positional Tab children", () => {
    renderWithIntl(
      <Tabs items={["First Tab", "Second Tab"]}>
        <Tab>First content</Tab>
        <Tab>Second content</Tab>
      </Tabs>
    );

    expect(screen.getByText("First content")).toBeTruthy();

    const first = screen.getByRole("tab", { name: "First Tab" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });

    expect(screen.getByText("Second content")).toBeTruthy();
  });
});

describe("MDX ImageZoom", () => {
  it("opens an accessible dialog with a single close control and closes on Escape", async () => {
    renderWithIntl(
      <ImageZoom
        alt="Architecture diagram"
        height={400}
        src="/diagram.png"
        width={600}
      />
    );

    const trigger = screen.getByRole("button", {
      name: "Architecture diagram",
    });
    fireEvent.click(trigger);

    // jsdom lacks the Popover API (:popover-open), so popover="manual" elements
    // compute as hidden under jsdom's default UA stylesheet.
    const dialog = await waitFor(() =>
      screen.getByRole("dialog", { hidden: true })
    );
    expect(dialog.hasAttribute("data-open")).toBe(true);
    expect(
      screen.getAllByRole("button", { hidden: true, name: "Close" })
    ).toHaveLength(1);

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();
    });
  });
});

describe("MDX BlogTable", () => {
  it("keeps compact metadata cells and date/time tokens unbreakable while marking prose cells", () => {
    render(
      <BlogTable label="Timeline">
        <thead>
          <tr>
            <BlogTableHeaderCell>시점</BlogTableHeaderCell>
            <BlogTableHeaderCell>
              스케이트보드 전용 바닥 거치대 (피터메이드 PM-SKB-01)
            </BlogTableHeaderCell>
          </tr>
        </thead>
        <tbody>
          <tr>
            <BlogTableCell>
              <strong>Layer 0</strong>
            </BlogTableCell>
            <BlogTableCell>2026-08-15 / 20</BlogTableCell>
          </tr>
          <tr>
            <BlogTableCell>2026-12-24 14:59 ~ 17:44</BlogTableCell>
            <BlogTableCell>
              수요에 따라 뜨고 사라지는 서버리스·온디맨드 노드를 가리켜
              리퀴드웨어라 불렀다.
            </BlogTableCell>
          </tr>
        </tbody>
      </BlogTable>
    );

    const region = screen.getByRole("region", { name: "Timeline" });
    expect(region.getAttribute("tabindex")).toBe("0");

    const headers = screen.getAllByRole("columnheader");
    expect(headers[0].hasAttribute("data-table-nowrap")).toBe(true);
    expect(headers[1].hasAttribute("data-table-nowrap")).toBe(false);

    const cells = screen.getAllByRole("cell");
    expect(cells[0].hasAttribute("data-table-nowrap")).toBe(true);
    expect(cells[0].textContent).toBe("Layer 0");

    expect(cells[1].hasAttribute("data-table-nowrap")).toBe(false);
    expect(cells[1].textContent).toBe("2026-08-15 / 20");
    expect(
      [...cells[1].querySelectorAll(".blog-table-token")].map(
        (el) => el.textContent
      )
    ).toEqual(["2026-08-15 / 20"]);

    expect(cells[2].textContent).toBe("2026-12-24 14:59 ~ 17:44");
    expect(
      [...cells[2].querySelectorAll(".blog-table-token")].map(
        (el) => el.textContent
      )
    ).toEqual(["2026-12-24", "14:59 ~ 17:44"]);

    expect(cells[3].hasAttribute("data-table-nowrap")).toBe(false);
    expect(cells[3].hasAttribute("data-table-prose")).toBe(true);
  });
});
