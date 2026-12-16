import type { Meta, StoryObj } from "@storybook/nextjs-vite";

const TYPE_SCALE = [
  {
    name: "--text-caption",
    sample: "26. 09. 12. · KICKER · TOOL",
    size: "0.6875rem (11px)",
    token: "var(--text-caption)",
  },
  {
    name: "--text-meta",
    sample: "Secondary labels, descriptions, dates, and list metadata",
    size: "0.8125rem (13px)",
    token: "var(--text-meta)",
  },
  {
    name: "--text-ui",
    sample: "Primary navigation links, post titles, and body UI copy",
    size: "0.9375rem (15px)",
    token: "var(--text-ui)",
  },
  {
    name: "--text-heading",
    sample: "Index page heading — minpeter.v2",
    size: "1.3125rem (21px)",
    token: "var(--text-heading)",
  },
] as const;

const INK_TOKENS = [
  {
    description: "Primary foreground text",
    name: "--ink",
    value: "var(--ink)",
  },
  {
    description: "Body copy ink (85% foreground)",
    name: "--ink-body",
    value: "var(--ink-body)",
  },
  {
    description: "Muted metadata and captions",
    name: "--ink-muted",
    value: "var(--ink-muted)",
  },
] as const;

const SURFACE_AND_RULE_TOKENS = [
  { name: "--background", value: "hsl(var(--background))" },
  { name: "--secondary", value: "hsl(var(--secondary))" },
  { name: "--muted", value: "hsl(var(--muted))" },
  { name: "--line", value: "var(--line)" },
  { name: "--line-strong", value: "var(--line-strong)" },
  { name: "--primary", value: "hsl(var(--primary))" },
  { name: "--destructive", value: "hsl(var(--destructive))" },
] as const;

function DesignTokensSpecimen() {
  return (
    <section className="site-page space-y-12 py-10">
      <div className="space-y-2">
        <p className="site-kicker">Design System</p>
        <h1 className="site-title">Site Tokens</h1>
        <p className="site-description">
          Neutral gray palette, four type steps, three text inks, two rule
          weights, and the 32rem reading measure defined in{" "}
          <code>app/styles/base.css</code>.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="site-kicker">Type Scale</h2>
        <div className="divide-y" style={{ borderColor: "var(--line)" }}>
          {TYPE_SCALE.map((step) => (
            <div
              className="flex flex-col gap-1 py-3"
              key={step.name}
              style={{ borderColor: "var(--line)" }}
            >
              <div
                className="flex items-baseline justify-between font-mono"
                style={{
                  color: "var(--ink-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                <span>{step.name}</span>
                <span>{step.size}</span>
              </div>
              <p
                style={{
                  color: "var(--ink)",
                  fontSize: step.token,
                  lineHeight: 1.35,
                }}
              >
                {step.sample}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="site-kicker">Text Inks</h2>
        <div className="space-y-3">
          {INK_TOKENS.map((ink) => (
            <div
              className="flex items-center justify-between border-b pb-3"
              key={ink.name}
              style={{ borderColor: "var(--line)" }}
            >
              <div>
                <p style={{ color: ink.value, fontSize: "var(--text-ui)" }}>
                  {ink.description}
                </p>
                <p
                  className="font-mono"
                  style={{
                    color: "var(--ink-muted)",
                    fontSize: "var(--text-caption)",
                  }}
                >
                  {ink.name}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="h-6 w-12 rounded-sm border"
                style={{
                  backgroundColor: ink.value,
                  borderColor: "var(--line-strong)",
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="site-kicker">Surfaces &amp; Rules</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SURFACE_AND_RULE_TOKENS.map((swatch) => (
            <div
              className="flex flex-col gap-2 border p-2.5"
              key={swatch.name}
              style={{ borderColor: "var(--line)" }}
            >
              <div
                className="h-10 w-full border"
                style={{
                  backgroundColor: swatch.value,
                  borderColor: "var(--line-strong)",
                }}
              />
              <span
                className="font-mono"
                style={{
                  color: "var(--ink-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                {swatch.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const meta = {
  component: DesignTokensSpecimen,
  parameters: {
    layout: "fullscreen",
  },
  title: "Design System/Tokens",
} satisfies Meta<typeof DesignTokensSpecimen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
