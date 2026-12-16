import type { StorybookConfig } from "@storybook/nextjs-vite";

const config: StorybookConfig = {
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  core: {
    disableTelemetry: true,
  },
  framework: {
    name: "@storybook/nextjs-vite",
    options: {},
  },
  staticDirs: ["../public"],
  stories: [
    "../components/**/*.stories.@(ts|tsx)",
    "../app/**/*.stories.@(ts|tsx)",
  ],
  viteFinal(viteConfig) {
    const existingOnWarn = viteConfig.build?.rolldownOptions?.onwarn;
    return {
      ...viteConfig,
      build: {
        ...viteConfig.build,
        rolldownOptions: {
          ...viteConfig.build?.rolldownOptions,
          onwarn(warning, defaultHandler) {
            if (warning.code === "MODULE_LEVEL_DIRECTIVE") {
              return;
            }
            if (existingOnWarn) {
              existingOnWarn(warning, defaultHandler);
              return;
            }
            defaultHandler(warning);
          },
        },
      },
    };
  },
};

export default config;
