import type { StaticImageData } from "next/image";
import rule60SpinPoster from "./assets/products/rule60-spin-poster.webp";
import { getDefaultGyulSpin } from "./gyul-archive";
import {
  personalManifestToSpin,
  validatedPersonalManifest,
} from "./maru60-personal";
import { getDefaultStandSpin } from "./skateboard-stand";

/** Message keys under `products.items.<key>.details`, per product. */
type GyulDetail = "edition" | "fit" | "release" | "size";
type Rule60Detail =
  "joints" | "license" | "print" | "reuse" | "size" | "status";
type SkateboardStandDetail = "fit" | "pads" | "size" | "slot";

/**
 * Reconstructed 3D turntable renders (not photographs): `frameCount` transparent WebP frames served from
 * `public/assets` as `${basePath}/01.webp` … in turn order, all `width`×`height`.
 */
export interface ProductSpin {
  basePath: string;
  /** Optional canvas color space; use `"display-p3"` only for wide-gamut P3 assets so sRGB frames stay bit-exact. */
  colorSpace?: "display-p3" | "srgb";
  /** 0-based frame shown at rest; `poster` is the same frame, optimized for first paint. */
  defaultFrame: number;
  frameCount: number;
  /** Optional manifest-backed sources in angular order; otherwise 01.webp … */
  frameSources?: readonly string[];
  /** Verified manifest geometry; omitted for historical turntables. */
  geometryRevision?: "assembled-draft";
  height: number;
  poster: StaticImageData | string;
  width: number;
}

/**
 * 1200×630 link-preview media served from `public/assets`: a PNG still (`og:image`), the turntable MP4
 * (`og:video`), a looping GIF of it, and a player page for X's player card.
 */
interface ProductPreview {
  image: string;
  video?: { animatedImage: string; player: string; url: string };
}

interface ProductStoreChannel {
  /** Leave omitted while the Naver Smart Store listing is in preparation. */
  href?: string;
  /** "notify" links to the store home for pre-launch alerts; default ("buy") links to a live listing. */
  intent?: "buy" | "notify";
  kind: "naver-smart-store";
}

interface ProductBase {
  /** Where the print files live (omitted for closed-source retail products). */
  downloadHref?: string;
  name: string;
  preview?: ProductPreview;
  slug: string;
  /** Public source repository (omitted for closed-source retail products). */
  sourceHref?: string;
  spin: ProductSpin;
  /** External sales channel (e.g. Naver Smart Store) for commercial listings. */
  storeChannel?: ProductStoreChannel;
  /** Expected price range in KRW before launch; shown with a "coming soon" label. */
  upcomingPrice?: { max: number; min: number };
}

export type Product =
  | (ProductBase & {
      customizer: "gyul";
      details: readonly GyulDetail[];
      key: "gyul";
    })
  | (ProductBase & {
      customizer: "maru60";
      details: readonly Rule60Detail[];
      key: "rule60";
    })
  | (ProductBase & {
      customizer: "skateboard-stand";
      details: readonly SkateboardStandDetail[];
      key: "skateboardStand";
    });

export const STORE_BRAND = {
  alternateNames: ["피터메이드", "PETERMADE", "minpeter"],
  legalName: "피터앤코",
  name: "피터메이드",
  nameEn: "PETERMADE",
  siteUrl: "https://minpeter.com",
  smartStoreUrl: "https://smartstore.naver.com/minpeter",
} as const;

/** Canonical retail metadata used by structured data (keep in sync with store/copy when prices change). */
export const SKATEBOARD_STAND_OFFER = {
  availability: "https://schema.org/InStock",
  canonicalStoreUrl:
    "https://smartstore.naver.com/minpeter/products/13893892432",
  currency: "KRW",
  listPriceKrw: 29_000,
  priceKrw: 25_000,
  shippingKrw: 3000,
  sku: "PM-SKB-01",
  weightGrams: 205,
} as const;

/** Display order on `/store`; add a product here plus `products.items.<key>` messages. */
export const PRODUCTS: readonly Product[] = [
  {
    customizer: "maru60",
    details: ["size", "joints", "reuse", "print", "status", "license"],
    // Historical assets stay stable; the former page slug permanently redirects to maru60.
    downloadHref: "https://github.com/minpeter/maru60/tree/main/models",
    key: "rule60",
    name: "MARU60 DIY Kit",
    preview: {
      image: "/assets/products/rule60-hhkb-unibody/og.png",
      video: {
        animatedImage: "/assets/products/rule60-hhkb-unibody/og.gif",
        player: "/assets/products/rule60-hhkb-unibody/player.html",
        url: "/assets/products/rule60-hhkb-unibody/og.mp4",
      },
    },
    slug: "maru60",
    sourceHref: "https://github.com/minpeter/maru60",
    spin: validatedPersonalManifest
      ? personalManifestToSpin(validatedPersonalManifest)
      : {
          basePath: "/assets/products/rule60-hhkb-unibody/spin",
          defaultFrame: 0,
          frameCount: 72,
          height: 1536,
          poster: rule60SpinPoster,
          width: 1024,
        },
    // Naver Smart Store home marketing link (reduces external-traffic shopping fee to 1%)
    // so visitors can follow ("알림받기") ahead of launch.
    storeChannel: {
      href: "https://mkt.shopping.naver.com/link/6b053b42f072e06bc99b55b0",
      intent: "notify",
      kind: "naver-smart-store",
    },
    upcomingPrice: { max: 300_000, min: 200_000 },
  },
  {
    customizer: "skateboard-stand",
    details: ["size", "slot", "pads", "fit"],
    key: "skateboardStand",
    name: "Skateboard Stand",
    preview: {
      image: "/assets/products/skateboard-stand/og.png",
    },
    slug: "skateboard-stand",
    spin: getDefaultStandSpin(),
    // Naver Smart Store product marketing link (reduces external-traffic shopping fee to 1%).
    storeChannel: {
      href: "https://mkt.shopping.naver.com/link/6b0558f9d54ba872e8db5259",
      kind: "naver-smart-store",
    },
  },
  {
    customizer: "gyul",
    details: ["size", "fit", "release", "edition"],
    key: "gyul",
    name: "결 / GYUL",
    preview: {
      image: "/assets/gyul/editions/088/og.png",
    },
    slug: "gyul",
    spin: getDefaultGyulSpin("lighter"),
    // Naver Smart Store home marketing link ahead of GYUL launch.
    storeChannel: {
      href: "https://mkt.shopping.naver.com/link/6b053b42f072e06bc99b55b0",
      intent: "notify",
      kind: "naver-smart-store",
    },
  },
];

export const getProduct = (slug: string): Product | undefined =>
  PRODUCTS.find((product) => product.slug === slug);
