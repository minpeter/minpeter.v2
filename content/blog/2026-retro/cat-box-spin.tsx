"use client";

import "./cat-box-spin.css";

import { useCallback, useState } from "react";

import { ProductSpin } from "@/components/product-spin";
import type { ProductSpin as ProductSpinData } from "@/shared/products";

export const CAT_BOX_SPIN: ProductSpinData = {
  basePath: "/assets/blog/2026-retro/cat-box-spin",
  defaultFrame: 0,
  frameCount: 48,
  height: 720,
  poster: "/assets/blog/2026-retro/cat-box-spin/01.webp",
  width: 840,
};

function normalizeDegrees(degrees: number): number {
  return ((Math.round(degrees) % 360) + 360) % 360;
}

export function CatBoxSpin() {
  const [angle, setAngle] = useState(0);

  const handleAngleChange = useCallback((degrees: number) => {
    setAngle(normalizeDegrees(degrees));
  }, []);

  return (
    <figure className="cat-box-spin not-prose" data-testid="cat-box-spin">
      <div className="cat-box-spin-stage">
        <ProductSpin
          alt="Wine Gift 상자 안의 우리 고양이 360도 턴테이블 — 마우스를 좌우로 움직이거나 드래그해 돌려볼 수 있습니다"
          className="cat-box-spin-turntable"
          onAngleChange={handleAngleChange}
          resetOnLeave={false}
          sizes="(min-width: 640px) 540px, 94vw"
          spin={CAT_BOX_SPIN}
        />
      </div>
      <figcaption className="cat-box-spin-caption">
        Wine Gift 상자를 차지한 우리 고양이 — 좌우로 움직여 360° 돌려볼 수 있다
        <span aria-hidden="true" className="cat-box-spin-readout">
          {" · "}
          <span className="cat-box-spin-angle" data-testid="cat-box-spin-angle">
            {angle}°
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
