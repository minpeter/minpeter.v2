/** Explicit next-intl prefixes; query parameters pass through Next's 308 redirects. */
const LOCALE_PREFIXES = ["", "/ko", "/en", "/ja"];

export const productRedirects = [
  // Match legacy Maru60 slug before generic /products/:slug* catch-all (single 308 hop).
  ...LOCALE_PREFIXES.flatMap((prefix) => [
    {
      destination: `${prefix}/store/maru60`,
      permanent: true,
      source: `${prefix}/products/rule60-hhkb-unibody`,
    },
    {
      destination: `${prefix}/store/maru60`,
      permanent: true,
      source: `${prefix}/store/rule60-hhkb-unibody`,
    },
  ]),
  ...LOCALE_PREFIXES.flatMap((prefix) => [
    {
      destination: `${prefix}/store`,
      permanent: true,
      source: `${prefix}/products`,
    },
    {
      destination: `${prefix}/store/:slug*`,
      permanent: true,
      source: `${prefix}/products/:slug*`,
    },
  ]),
];
