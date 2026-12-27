import { remarkGfm } from "fumadocs-core/mdx-plugins";
import { applyMdxPreset } from "fumadocs-mdx/config";
import remarkCjkFriendly from "remark-cjk-friendly/bidi";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough/bidi";

/**
 * Fumadocs MDX processor preset extended for CJK emphasis (`**`) and GFM
 * strikethrough (`~~`) so punctuation-adjacent spans such as `**슬롭(slop)**만`
 * or `~~かっこよくて！~~カスタマイズ` parse cleanly in Korean and Japanese posts.
 * Disables single-tilde strikethrough (`~...~`) so Korean date ranges such as
 * `2/23~25` and `10/17~18` stay plain text instead of rendering as `<del>`.
 * Both `/bidi` entrypoints also preserve CJK delimiters during `getText("processed")`.
 */
export const blogMdxOptions = applyMdxPreset({
  remarkPlugins: (defaultPlugins) => {
    const next = defaultPlugins.map((plugin) => {
      if (plugin === remarkGfm) {
        return [remarkGfm, { singleTilde: false }] as [
          typeof remarkGfm,
          { singleTilde: boolean },
        ];
      }
      if (Array.isArray(plugin) && plugin[0] === remarkGfm) {
        const [gfmPlugin, options, ...rest] = plugin;
        const baseOptions =
          typeof options === "object" && options !== null ? options : {};
        return [gfmPlugin, { ...baseOptions, singleTilde: false }, ...rest] as [
          typeof remarkGfm,
          Record<string, unknown>,
          ...unknown[],
        ];
      }
      return plugin;
    });
    const gfmIndex = next.findIndex((plugin) =>
      Array.isArray(plugin) ? plugin[0] === remarkGfm : plugin === remarkGfm
    );
    const insertAt = gfmIndex >= 0 ? gfmIndex + 1 : next.length;
    next.splice(insertAt, 0, remarkCjkFriendly, [
      remarkCjkFriendlyGfmStrikethrough,
      { singleTilde: false },
    ]);
    return next;
  },
});
