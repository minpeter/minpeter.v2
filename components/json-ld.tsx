interface JsonLdProps {
  data: Record<string, unknown>;
}

/** Serializes JSON-LD safely without closing the script tag on `<` characters. */
export function JsonLd({ data }: JsonLdProps) {
  const serialized = JSON.stringify(data).replaceAll("<", "\\u003c");
  return <script type="application/ld+json">{serialized}</script>;
}
