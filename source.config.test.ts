import { Markdown } from "fumadocs-core/content/md";
import { remarkGfm } from "fumadocs-core/mdx-plugins";
import { applyMdxPreset } from "fumadocs-mdx/config";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import sourceConfig from "./source.config";

async function renderWithConfiguredRemarkPlugins(markdown: string) {
  const rawOptions =
    typeof sourceConfig.mdxOptions === "function"
      ? await sourceConfig.mdxOptions()
      : sourceConfig.mdxOptions;
  const resolved = await applyMdxPreset(rawOptions)();
  const remarkPlugins = resolved.remarkPlugins ?? [];
  const element = await Markdown({
    children: markdown,
    remarkPlugins,
  });

  return {
    html: renderToStaticMarkup(element),
    remarkPlugins,
  };
}

describe("source.config.ts", () => {
  it("configures remark-gfm with singleTilde disabled", async () => {
    const { remarkPlugins } = await renderWithConfiguredRemarkPlugins("ok");

    expect(remarkPlugins).not.toContain(remarkGfm);
    expect(remarkPlugins).toContainEqual([
      remarkGfm,
      expect.objectContaining({ singleTilde: false }),
    ]);
  });

  it("keeps single-tilde ranges literal without rendering <del>", async () => {
    const { html } = await renderWithConfiguredRemarkPlugins(
      "2월 말(2/23~25)에는 제주에 다녀왔고, 한 달 뒤(3/23~25) 다시 다녀왔다."
    );

    expect(html).not.toContain("<del>");
    expect(html).toContain("2/23~25");
    expect(html).toContain("3/23~25");
  });

  it("still renders standard double-tilde ~~strikethrough~~ as <del>", async () => {
    const { html } = await renderWithConfiguredRemarkPlugins(
      "10월 중순(10/17~18)과 11월 하순(11/21~22) 사이에 ~~strikethrough~~ 확인"
    );

    expect(html).toContain("10/17~18");
    expect(html).toContain("11/21~22");
    expect(html).toContain("<del>strikethrough</del>");
  });
});
