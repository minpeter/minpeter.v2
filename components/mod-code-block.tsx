"use client";

import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { useTranslations } from "next-intl";
import type { KeyboardEvent, MouseEvent } from "react";
import { useCallback, useState } from "react";

import { copyToClipboard, useCopyStatus } from "./code-block-copy";

const TEMPLATE_TOKEN_REGEX = /\{\{(?<token>[^}]+)\}\}/gu;
const LEADING_NEWLINE = "\n";
const TAB_PLACEHOLDER = "%TAB";
const TAB_REPLACEMENT = "    ";
const EDITABLE_INPUT_PADDING_CH = 2;
const MIN_EDITABLE_CONTENT_LENGTH = 1;

type TemplateSegment =
  | { id: string; type: "static"; content: string }
  | { id: string; type: "dynamic"; content: string };

function parseTemplate(template: string): TemplateSegment[] {
  const normalizedTemplate = template.startsWith(LEADING_NEWLINE)
    ? template.slice(1)
    : template;

  const segments: TemplateSegment[] = [];
  let lastIndex = 0;

  for (const match of normalizedTemplate.matchAll(TEMPLATE_TOKEN_REGEX)) {
    const matchIndex = match.index;

    if (matchIndex > lastIndex) {
      segments.push({
        content: normalizedTemplate.slice(lastIndex, matchIndex),
        id: `static-${segments.length}`,
        type: "static",
      });
    }

    segments.push({
      content: match.groups?.token ?? "",
      id: `dynamic-${segments.length}`,
      type: "dynamic",
    });
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < normalizedTemplate.length) {
    segments.push({
      content: normalizedTemplate.slice(lastIndex),
      id: `static-${segments.length}`,
      type: "static",
    });
  }

  return segments;
}

function buildTemplateOutput(
  segments: TemplateSegment[],
  values: Record<string, string>
) {
  let compiled = "";

  for (const segment of segments) {
    if (segment.type === "static") {
      compiled += segment.content;
      continue;
    }

    if (segment.content === TAB_PLACEHOLDER) {
      compiled += TAB_REPLACEMENT;
      continue;
    }

    compiled += values[segment.content] ?? "";
  }

  return compiled;
}

function getInputWidth(value: string) {
  const effectiveLength = Math.max(value.length, MIN_EDITABLE_CONTENT_LENGTH);
  return `${effectiveLength + EDITABLE_INPUT_PADDING_CH}ch`;
}

function handleSegmentKeyDown(event: KeyboardEvent<HTMLInputElement>) {
  if (event.nativeEvent.isComposing) {
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    event.currentTarget.blur();
  }
}

export function ModCodeBlock({
  template,
  data,
}: {
  template: string;
  data: Record<string, string>;
}) {
  const t = useTranslations("modCodeBlock");
  const segments = parseTemplate(template);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(
    null
  );
  const { status, markCopied, markError } = useCopyStatus();
  const visibleActiveSegmentIndex =
    activeSegmentIndex === null || activeSegmentIndex >= segments.length
      ? null
      : activeSegmentIndex;

  const handleCopy = useCallback(async () => {
    const values = { ...data, ...editedValues };
    const compiled = buildTemplateOutput(segments, values);

    try {
      await copyToClipboard(compiled);
      markCopied();
    } catch (error) {
      if (!(error instanceof Error)) {
        throw error;
      }
      markError();
    }
  }, [data, editedValues, markCopied, markError, segments]);

  const handleSegmentBlur = useCallback(() => {
    setActiveSegmentIndex(null);
  }, []);

  const handleSegmentValueChange = useCallback(
    (value: string, details: { event?: Event }) => {
      const target = details.event?.target as HTMLInputElement | null;
      const segmentKey = target?.dataset.segmentKey;
      if (!segmentKey) {
        return;
      }
      setEditedValues((previousValues) => ({
        ...previousValues,
        [segmentKey]: value,
      }));
    },
    []
  );

  const handleSegmentActivate = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const segmentIndex = Number(event.currentTarget.dataset.segmentIndex);
      if (Number.isSafeInteger(segmentIndex)) {
        setActiveSegmentIndex(segmentIndex);
      }
    },
    []
  );

  let copyLabel = t("copy");
  if (status === "copied") {
    copyLabel = t("copied");
  } else if (status === "error") {
    copyLabel = t("retryCopy");
  }

  return (
    <div className="not-prose my-4 flex flex-col gap-1.5">
      <div className="bg-fd-card relative overflow-hidden rounded-xl border">
        <div className="absolute top-2.5 right-2.5 z-10">
          <Button
            className="tap-target bg-fd-card text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:ring-fd-ring rounded-md border px-2 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
            onClick={handleCopy}
            pendingAnnouncement=""
          >
            {copyLabel}
          </Button>
        </div>
        <div className="fd-scroll-container overflow-x-auto">
          <pre className="text-fd-card-foreground m-0 w-max min-w-full px-4 py-3.5 pr-16 font-mono text-[0.8125rem] leading-6">
            <code>
              {segments.map((segment, index) => {
                if (segment.type === "static") {
                  return <span key={segment.id}>{segment.content}</span>;
                }

                if (segment.content === TAB_PLACEHOLDER) {
                  return (
                    <span key={segment.id}>
                      {TAB_REPLACEMENT.replaceAll(" ", "\u00A0")}
                    </span>
                  );
                }

                const segmentValue =
                  editedValues[segment.content] ?? data[segment.content] ?? "";
                if (visibleActiveSegmentIndex === index) {
                  return (
                    <Input
                      aria-label={t("valueFor", { name: segment.content })}
                      autoComplete="off"
                      autoFocus
                      className="bg-secondary text-foreground focus-visible:ring-fd-ring inline h-5 rounded-md px-1.5 py-0.5 leading-tight focus-visible:ring-2 focus-visible:outline-none"
                      data-segment-key={segment.content}
                      key={segment.id}
                      onBlur={handleSegmentBlur}
                      onKeyDown={handleSegmentKeyDown}
                      onValueChange={handleSegmentValueChange}
                      style={{ width: getInputWidth(segmentValue) }}
                      type="text"
                      value={segmentValue}
                    />
                  );
                }

                const displayValue =
                  segmentValue || t("enterValue", { name: segment.content });

                return (
                  <Button
                    className="bg-secondary focus-visible:ring-fd-ring cursor-pointer rounded-md px-1.5 py-0.5 leading-tight text-blue-700 hover:bg-blue-700 hover:text-white focus-visible:ring-2 focus-visible:outline-none dark:text-blue-400 dark:hover:bg-blue-700 dark:hover:text-white"
                    data-segment-index={index}
                    key={segment.id}
                    onClick={handleSegmentActivate}
                  >
                    {displayValue}
                  </Button>
                );
              })}
            </code>
          </pre>
        </div>
      </div>
      <p className="text-fd-muted-foreground m-0 pl-1 text-xs">
        *{t("instruction")}
      </p>
      {status === "error" && (
        <output className="text-destructive pl-1 text-xs">
          {t("copyFailed")}
        </output>
      )}
    </div>
  );
}
