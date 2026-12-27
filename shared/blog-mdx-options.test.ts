import { createRequire } from "node:module";

import { remarkGfm } from "fumadocs-core/mdx-plugins";
import remarkCjkFriendly from "remark-cjk-friendly/bidi";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough/bidi";
import { describe, expect, it } from "vitest";

import { blogMdxOptions } from "./blog-mdx-options";

const fumadocsRequire = createRequire(import.meta.resolve("fumadocs-mdx"));

function getPluginFn(entry: unknown): unknown {
  return Array.isArray(entry) ? entry[0] : entry;
}

describe("blogMdxOptions", () => {
  it("registers CJK emphasis and GFM strikethrough plugins after remarkGfm", async () => {
    const options = await blogMdxOptions();
    const remarkPlugins = options.remarkPlugins ?? [];
    const pluginFns = remarkPlugins.map(getPluginFn);

    const gfmIndex = pluginFns.indexOf(remarkGfm);
    const cjkIndex = pluginFns.indexOf(remarkCjkFriendly);
    const strikeIndex = pluginFns.indexOf(remarkCjkFriendlyGfmStrikethrough);

    expect(gfmIndex).toBeGreaterThanOrEqual(0);
    expect(cjkIndex).toBeGreaterThan(gfmIndex);
    expect(strikeIndex).toBeGreaterThan(gfmIndex);
  });

  it("compiles punctuation-adjacent Korean and Japanese emphasis and strikethrough spans", async () => {
    const { compile } = fumadocsRequire("@mdx-js/mdx") as {
      compile: (
        source: string,
        options: Awaited<ReturnType<typeof blogMdxOptions>>
      ) => Promise<{ value: string | Uint8Array }>;
    };
    const options = await blogMdxOptions();

    const sample = [
      "흔하고 평범한 결과물, 이른바 **슬롭(slop)**만 넘치게 된다.",
      "",
      "차라리 **리퀴드웨어(Liquidware)**라고 부르는 편이 정확하다.",
      "",
      "이 값은 **`1 + bitmask`**다.",
      "",
      "~~かっこよくて！~~カスタマイズして使う。",
    ].join("\n");

    const compiled = String((await compile(sample, options)).value);
    const bodyStart = compiled.indexOf("function _createMdxContent");
    expect(bodyStart).toBeGreaterThan(-1);

    const structuredHeader = compiled.slice(0, bodyStart);
    const renderedBody = compiled.slice(bodyStart);

    // `/bidi` keeps serialized Markdown readable in structuredData/llms.md without entity escaping.
    expect(structuredHeader).toContain("**슬롭(slop)**만");
    expect(structuredHeader).not.toContain("&#x2A;");

    // Rendered JSX converts every CJK emphasis/strikethrough span into semantic tags.
    expect(renderedBody).toContain("_components.strong");
    expect(renderedBody).toContain("_components.del");
    expect(renderedBody).toContain('"슬롭(slop)"');
    expect(renderedBody).toContain('"리퀴드웨어(Liquidware)"');
    expect(renderedBody).toContain('"1 + bitmask"');
    expect(renderedBody).toContain('"かっこよくて！"');
    expect(renderedBody).not.toContain("**");
    expect(renderedBody).not.toContain("~~");
  });

  it("keeps Korean single-tilde date ranges as plain text without rendering <del>", async () => {
    const { compile } = fumadocsRequire("@mdx-js/mdx") as {
      compile: (
        source: string,
        options: Awaited<ReturnType<typeof blogMdxOptions>>
      ) => Promise<{ value: string | Uint8Array }>;
    };
    const options = await blogMdxOptions();

    const sample = [
      "제주도 2/23~25, 그리고 한 달 뒤 3/23~25에 다시 갔다.",
      "",
      "대전 빵 축제는 10/17~18, 충북은 11/21~22 일정이었다.",
    ].join("\n");

    const compiled = String((await compile(sample, options)).value);
    const bodyStart = compiled.indexOf("function _createMdxContent");
    expect(bodyStart).toBeGreaterThan(-1);

    const renderedBody = compiled.slice(bodyStart);
    expect(renderedBody).not.toContain("_components.del");
    expect(renderedBody).toContain("2/23~25");
    expect(renderedBody).toContain("3/23~25");
    expect(renderedBody).toContain("10/17~18");
    expect(renderedBody).toContain("11/21~22");
  });
});
