"use client";

import { Button } from "@ui-sdk/react/button";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { useCallback, useMemo, useRef, useState } from "react";

import { ProductSpin } from "@/components/product-spin";
import type { GyulViewId } from "@/shared/gyul-archive";
import { GYUL_VIEW_OPTIONS } from "@/shared/gyul-archive";
import {
  getSpinLoader,
  resolveSpinLoaderConfig,
} from "@/shared/product-spin-loader";
import type { ProductSpin as ProductSpinData } from "@/shared/products";

const VIEW_VALUES = ["lighter", "sleeve"] as const;
const viewParser = parseAsStringLiteral(VIEW_VALUES).withDefault("lighter");

interface GyulProductCustomizerProps {
  actions?: ReactNode;
  copy: {
    detailsLabel: string;
    loadError: string;
    loading: string;
    mediaLabel: string;
    partial: string;
    ready: string;
    retry: string;
    spinLighter: string;
    spinSleeve: string;
    viewLabel: string;
    views: Record<GyulViewId, string>;
  };
  details?: ReactNode;
  intro?: ReactNode;
  spins: Record<GyulViewId, ProductSpinData>;
}

function GyulSpinPreview({
  alt,
  initialAngle,
  labels,
  onAngleChange,
  spin,
  viewId,
}: {
  alt: string;
  initialAngle: number;
  labels: {
    loadError: string;
    loading: string;
    mediaLabel: string;
    partial: string;
    ready: string;
    retry: string;
  };
  onAngleChange: (angle: number) => void;
  spin: ProductSpinData;
  viewId: GyulViewId;
}) {
  const [loadState, setLoadState] = useState<
    "loading" | "ready" | "partial" | "error"
  >("loading");
  const angleRef = useRef(initialAngle);

  const rememberAngle = useCallback(
    (angle: number) => {
      angleRef.current = angle;
      onAngleChange(angle);
    },
    [onAngleChange]
  );

  const retry = useCallback(() => {
    getSpinLoader(resolveSpinLoaderConfig(spin, true)).retry();
    setLoadState("loading");
  }, [spin]);

  const statusText = {
    error: labels.loadError,
    loading: labels.loading,
    partial: labels.partial,
    ready: labels.ready,
  }[loadState];

  return (
    <section
      aria-label={labels.mediaLabel}
      className="store-custom-preview store-stand-stage-pop"
      data-view={viewId}
    >
      <div className="store-media-stage">
        <ProductSpin
          alt={alt}
          fullResolutionInteractive
          initialAngle={angleRef.current}
          onAngleChange={rememberAngle}
          onLoadStateChange={setLoadState}
          resetOnLeave={false}
          sizes="(min-width: 64rem) 56vw, 92vw"
          spin={spin}
        />
        <div className="store-custom-feedback">
          <p
            aria-live="polite"
            className={
              loadState === "ready" || loadState === "loading"
                ? "sr-only"
                : "store-label"
            }
            role="status"
          >
            {statusText}
          </p>
          {loadState === "error" || loadState === "partial" ? (
            <Button
              className="store-button store-label"
              onClick={retry}
              pendingAnnouncement=""
            >
              {labels.retry}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function GyulProductCustomizer({
  actions,
  copy,
  details,
  intro,
  spins,
}: GyulProductCustomizerProps) {
  const [view, setView] = useQueryState("view", viewParser);
  const angleRef = useRef(0);

  const rememberAngle = useCallback((angle: number) => {
    angleRef.current = angle;
  }, []);

  const changeView = useCallback(
    (next: GyulViewId | null) => {
      if (!next) {
        return;
      }
      setView(next);
    },
    [setView]
  );

  const activeSpin = spins[view];
  const spinKey = useMemo(
    () => `${view}:${activeSpin.basePath}:${activeSpin.poster}`,
    [activeSpin.basePath, activeSpin.poster, view]
  );

  return (
    <div
      className="store-customizer store-customizer-minimal"
      data-testid="gyul-product-customizer"
      data-view={view}
    >
      <div className="store-custom-visual store-stand-hero-visual">
        <GyulSpinPreview
          alt={view === "lighter" ? copy.spinLighter : copy.spinSleeve}
          initialAngle={angleRef.current}
          key={spinKey}
          labels={copy}
          onAngleChange={rememberAngle}
          spin={activeSpin}
          viewId={view}
        />
      </div>

      <div className="store-custom-sidebar store-stand-sidebar">
        {intro}
        <div className="store-custom-controls">
          <fieldset>
            <legend className="sr-only">{copy.viewLabel}</legend>
            <RadioGroup
              aria-label={copy.viewLabel}
              className="store-view-toggle"
              name="gyul-view"
              onValueChange={changeView}
              value={view}
            >
              {GYUL_VIEW_OPTIONS.map((option) => (
                <Radio
                  aria-label={copy.views[option.id]}
                  className="store-view-option store-label"
                  data-selected={view === option.id}
                  key={option.id}
                  render={<button type="button" value={option.id} />}
                  value={option.id}
                >
                  <span>{copy.views[option.id]}</span>
                </Radio>
              ))}
            </RadioGroup>
          </fieldset>

          {actions}

          {details ? (
            <details
              className="store-custom-details"
              data-testid="gyul-material-details"
            >
              <summary className="store-label">{copy.detailsLabel}</summary>
              <div className="store-custom-details-body store-prose">
                {details}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}
