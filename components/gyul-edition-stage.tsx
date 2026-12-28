"use client";

import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useCallback, useMemo, useRef } from "react";

import { GyulWarrantyCard3D } from "@/components/gyul-warranty-card-3d";
import { ProductSpin } from "@/components/product-spin";
import type { GyulStageMode, GyulViewId } from "@/shared/gyul-archive";
import { GYUL_STAGE_MODES, GYUL_VIEW_OPTIONS } from "@/shared/gyul-archive";
import type { ProductSpin as ProductSpinData } from "@/shared/products";

const MODE_VALUES = ["object", "card"] as const;
const VIEW_VALUES = ["lighter", "sleeve"] as const;

const modeParser = parseAsStringLiteral(MODE_VALUES).withDefault("object");
const viewParser = parseAsStringLiteral(VIEW_VALUES).withDefault("lighter");

interface GyulEditionStageProps {
  backSrc: string;
  copy: {
    backAlt: string;
    backLabel: string;
    cardHint: string;
    frontAlt: string;
    frontLabel: string;
    modeLabel: string;
    modes: Record<GyulStageMode, string>;
    objectHint: string;
    spinLighter: string;
    spinSleeve: string;
    stageLabel: string;
    viewLabel: string;
    views: Record<GyulViewId, string>;
  };
  frontSrc: string;
  turntable?: Record<GyulViewId, ProductSpinData>;
}

export function GyulEditionStage({
  backSrc,
  copy,
  frontSrc,
  turntable,
}: GyulEditionStageProps) {
  const [mode, setMode] = useQueryState("mode", modeParser);
  const [view, setView] = useQueryState("view", viewParser);
  const angleRef = useRef(0);

  const rememberAngle = useCallback((angle: number) => {
    angleRef.current = angle;
  }, []);

  const changeMode = useCallback(
    (next: GyulStageMode | null) => {
      if (!next) {
        return;
      }
      setMode(next);
    },
    [setMode]
  );

  const changeView = useCallback(
    (next: GyulViewId | null) => {
      if (!next) {
        return;
      }
      setView(next);
    },
    [setView]
  );

  const activeMode: GyulStageMode = turntable ? mode : "card";
  const activeSpin = turntable?.[view];
  const spinKey = useMemo(
    () => (activeSpin ? `${view}:${activeSpin.basePath}` : "none"),
    [activeSpin, view]
  );

  if (!turntable) {
    return (
      <GyulWarrantyCard3D
        backSrc={backSrc}
        copy={{
          backAlt: copy.backAlt,
          backLabel: copy.backLabel,
          frontAlt: copy.frontAlt,
          frontLabel: copy.frontLabel,
          hint: copy.cardHint,
          stageLabel: copy.stageLabel,
        }}
        frontSrc={frontSrc}
      />
    );
  }

  return (
    <div
      className="gyul-edition-stage"
      data-mode={activeMode}
      data-testid="gyul-edition-stage"
      data-view={view}
    >
      <fieldset className="gyul-stage-mode-fieldset">
        <legend className="sr-only">{copy.modeLabel}</legend>
        <RadioGroup
          aria-label={copy.modeLabel}
          className="store-view-toggle gyul-stage-mode-toggle"
          name="gyul-edition-mode"
          onValueChange={changeMode}
          value={activeMode}
        >
          {GYUL_STAGE_MODES.map((option) => (
            <Radio
              aria-label={copy.modes[option.id]}
              className="store-view-option store-label"
              data-selected={activeMode === option.id}
              key={option.id}
              render={<button type="button" value={option.id} />}
              value={option.id}
            >
              <span>{copy.modes[option.id]}</span>
            </Radio>
          ))}
        </RadioGroup>
      </fieldset>

      {activeMode === "object" && activeSpin ? (
        <div className="gyul-stage-object-wrap">
          <div className="gyul-stage-spin-box">
            <ProductSpin
              alt={view === "lighter" ? copy.spinLighter : copy.spinSleeve}
              className="gyul-stage-spin"
              fullResolutionInteractive
              initialAngle={angleRef.current}
              key={spinKey}
              onAngleChange={rememberAngle}
              resetOnLeave={false}
              sizes="(min-width: 64rem) 46vw, 90vw"
              spin={activeSpin}
            />
          </div>

          <fieldset className="gyul-stage-view-fieldset">
            <legend className="sr-only">{copy.viewLabel}</legend>
            <RadioGroup
              aria-label={copy.viewLabel}
              className="store-view-toggle gyul-stage-view-toggle"
              name="gyul-edition-view"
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

          <p className="store-label gyul-stage-hint">{copy.objectHint}</p>
        </div>
      ) : (
        <GyulWarrantyCard3D
          backSrc={backSrc}
          copy={{
            backAlt: copy.backAlt,
            backLabel: copy.backLabel,
            frontAlt: copy.frontAlt,
            frontLabel: copy.frontLabel,
            hint: copy.cardHint,
            stageLabel: copy.stageLabel,
          }}
          frontSrc={frontSrc}
        />
      )}
    </div>
  );
}
