import { applyMdxPreset } from "fumadocs-mdx/config";
import remarkCjkFriendly from "remark-cjk-friendly/bidi";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough/bidi";

/**
 * Fumadocs MDX processor preset extended for CJK emphasis (`**`) and GFM
 * strikethrough (`~~`) so punctuation-adjacent spans such as `**슬롭(slop)**만`
 * or `~~かっこよくて！~~カスタマイズ` parse cleanly in Korean and Japanese posts.
 * Both `/bidi` entrypoints also preserve CJK delimiters during `getText("processed")`.
 */
export const blogMdxOptions = applyMdxPreset({
  remarkPlugins: [remarkCjkFriendly, remarkCjkFriendlyGfmStrikethrough],
});
