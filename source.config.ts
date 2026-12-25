import { remarkGfm } from "fumadocs-core/mdx-plugins";
import { defineConfig } from "fumadocs-mdx/config";

export default defineConfig({
  mdxOptions: {
    remarkPlugins: (plugins) =>
      plugins.map((plugin) => {
        if (plugin === remarkGfm) {
          return [remarkGfm, { singleTilde: false }];
        }
        if (Array.isArray(plugin) && plugin[0] === remarkGfm) {
          const [gfmPlugin, options, ...rest] = plugin;
          return [
            gfmPlugin,
            {
              ...(typeof options === "object" && options !== null
                ? options
                : {}),
              singleTilde: false,
            },
            ...rest,
          ];
        }
        return plugin;
      }),
  },
});
