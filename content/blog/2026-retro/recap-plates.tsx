"use client";

import Image from "next/image";
import { useState } from "react";

import { MovesGlobe } from "./moves-globe";
import type { ChapterId, ModelRun } from "./recap-data";
import {
  CLOSING_LINES,
  DAILY_CONTRIBUTIONS,
  DAYS_IN_YEAR,
  LAST_YEAR_DAILY_AVERAGE,
  LONGEST_TRIP_KM,
  MODEL_RUNS,
  PHONE_SCREENS,
  STAGE_POSTERS,
  STORE_LOG,
  TRIPS,
  UPSTREAM_REPOS,
  WEEKLY_COMMANDS,
  WEEKLY_MONTHS,
  YEAR_LEDGER,
} from "./recap-data";

const PHOTO_ROOT = "/assets/blog/2026-retro";
const STAND_PHOTO = "/assets/products/skateboard-stand/scenes/scene-real.webp";

function order(index: number): React.CSSProperties {
  return { "--rs-i": index } as React.CSSProperties;
}

function WishPlate() {
  return (
    <div className="rs-layout rs-wish">
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          “26년 새해 소원이
          <br />
          지금보다 딱 3배로
          <br />더 미쳐보자”
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          1월 31일에 한 말이다. 정작 그날 GitHub에는 아무 기록이 없다.
        </p>
      </div>
      <p aria-hidden="true" className="rs-wish-figure rs-rise" style={order(2)}>
        ×3
      </p>
    </div>
  );
}

function UpstreamPlate() {
  return (
    <div className="rs-layout rs-stack">
      <div className="rs-head">
        <h2 className="rs-title rs-rise">
          남의 코드에
          <br />
          82번 머지됐다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          2월 24일에 oh-my-openagent 메인테이너가 됐고, 한 해 동안 외부 레포
          27곳에 PR을 넣었다. 글자 넓이가 머지된 수다. 내 npm 패키지 21개는 한
          달에 84,634번 받아지고, Rust 크레이트 11개와 AUR 패키지 3개도 돌본다.
        </p>
      </div>
      <ul className="rs-repos">
        {UPSTREAM_REPOS.map((repo, index) => (
          <li
            className="rs-repo rs-rise"
            data-weight={repo.merged > 4 ? "major" : "minor"}
            key={repo.name}
            style={
              {
                "--rs-i": 2 + index * 0.35,
                "--rs-size": Math.sqrt(repo.merged).toFixed(3),
              } as React.CSSProperties
            }
          >
            {repo.name}
            {repo.merged > 1 ? (
              <span className="rs-repo-count">{repo.merged}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface PlateProps {
  readonly allowMotion?: boolean;
  readonly isCurrent?: boolean;
  readonly isPlaying?: boolean;
}

function MovesPlate({
  allowMotion = false,
  isCurrent = false,
  isPlaying = true,
}: PlateProps) {
  const [activeLegId, setActiveLegId] = useState<string | null>(null);

  return (
    <div className="rs-layout rs-moves">
      <div className="rs-moves-copy">
        <div className="rs-moves-head">
          <h2 className="rs-title rs-rise">
            백팩 하나 메고
            <br />
            샌프란시스코에 갔다
          </h2>
          <p className="rs-text rs-rise" style={order(1)}>
            이사 세 번, 해외 두 번, 국내 1박 이상 여섯 번, 대전 이사 뒤 서울
            상경 네 번.
            <span className="rs-trips-note">
              {" "}
              선 길이는 그때 살던 집에서 잰 직선거리다.
            </span>
          </p>
        </div>
        <ol className="rs-trips">
          {TRIPS.map((trip, index) => (
            <li
              className="rs-trip rs-rise"
              data-active={
                trip.legId !== undefined && trip.legId === activeLegId
                  ? "true"
                  : undefined
              }
              data-move={trip.move ? "true" : undefined}
              key={`${trip.date}-${trip.place}`}
              style={order(2 + index * 0.5)}
            >
              <span className="rs-trip-date">{trip.date}</span>
              <span className="rs-trip-place">
                {trip.place}
                {trip.move ? <small>이사</small> : null}
                {trip.count ? <small>×{trip.count}</small> : null}
              </span>
              <span className="rs-trip-track">
                {trip.km ? (
                  <span
                    className="rs-trip-line"
                    style={{
                      width: `${((trip.km / LONGEST_TRIP_KM) * 100).toFixed(2)}%`,
                    }}
                  />
                ) : null}
              </span>
              <span className="rs-trip-km">
                {trip.km ? `${trip.km.toLocaleString("en-US")}km` : ""}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="rs-moves-visual">
        <MovesGlobe
          allowMotion={allowMotion}
          isActive={isCurrent}
          isPaused={!isPlaying}
          onActiveLegChange={setActiveLegId}
        />
      </div>
    </div>
  );
}

const STAGE_POSTER_GAP_PCT = 1.6;
const STAGE_POSTER_MOBILE_GAP_PCT = 2.4;

const STAGE_POSTER_RANK_DESC = [...STAGE_POSTERS]
  .map((poster, index) => ({ attendees: poster.attendees, index }))
  .sort((a, b) => b.attendees - a.attendees);

const STAGE_POSTER_MOBILE_ORDER = new Map<number, number>(
  STAGE_POSTER_RANK_DESC.map((entry, rank) => [entry.index, rank + 1])
);

const STAGE_POSTER_ITEMS = STAGE_POSTERS.map((poster, index) => ({
  mobileOrder: STAGE_POSTER_MOBILE_ORDER.get(index) ?? index + 1,
  poster,
  weight: Math.sqrt(poster.attendees),
}));

function computeStagePosterMetrics() {
  const weights = STAGE_POSTER_ITEMS.map((item) => item.weight);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const maxWeight = Math.max(...weights);
  const netRatio = 1 - ((weights.length - 1) * STAGE_POSTER_GAP_PCT) / 100;
  // Row width divided by the tallest square poster side: caps width by stage
  // height on wide/short viewports so the tallest poster never clips `.rs-head`.
  const rowSpan = totalWeight / (maxWeight * netRatio);

  // On narrow viewports, sort descending into two width-balanced rows
  // (252 + 162 on row 1; 129 + 113 + 17 + 14 on row 2) so area stays strictly
  // proportional to attendance while eliminating empty right-hand holes.
  const sortedWeights = [...weights].sort((a, b) => b - a);
  let bestSplit = 2;
  let bestUnitPct = 0;
  for (let split = 1; split < sortedWeights.length; split += 1) {
    const first = sortedWeights.slice(0, split);
    const second = sortedWeights.slice(split);
    const firstSum = first.reduce((sum, weight) => sum + weight, 0);
    const secondSum = second.reduce((sum, weight) => sum + weight, 0);
    const firstUnit =
      (100 - (first.length - 1) * STAGE_POSTER_MOBILE_GAP_PCT) / firstSum;
    const secondUnit =
      (100 - (second.length - 1) * STAGE_POSTER_MOBILE_GAP_PCT) / secondSum;
    const unitPct = Math.min(firstUnit, secondUnit);
    if (unitPct > bestUnitPct) {
      bestUnitPct = unitPct;
      bestSplit = split;
    }
  }

  // Subpixel floor margin keeps row 1 from wrapping onto a third line.
  const mobileUnitPct = bestUnitPct * 0.998;
  const firstMax = Math.max(...sortedWeights.slice(0, bestSplit));
  const secondMax = Math.max(...sortedWeights.slice(bestSplit));
  const mobileSpan = 100 / ((firstMax + secondMax) * mobileUnitPct);

  return {
    mobileSpan: mobileSpan.toFixed(4),
    mobileUnit: `${mobileUnitPct.toFixed(4)}%`,
    rowSpan: rowSpan.toFixed(4),
  };
}

const STAGE_POSTER_METRICS = computeStagePosterMetrics();

function StagesPlate() {
  return (
    <div className="rs-layout rs-stack">
      <div className="rs-head">
        <h2 className="rs-title rs-rise">
          행사를
          <br />
          열네 번 열었다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          포스터 넓이는 참석 인원에 비례한다. 제일 큰 4월 말 OmOCon Seoul에는
          252명이 왔다. 제일 작은 14명짜리가 처음으로 혼자 연 Omarchy Seoul인데,
          내 취향에는 그 밀도가 딱 맞았다. 기록된 인원만 700명 가까이 왔고, 남의
          행사에도 36번 갔다.
        </p>
      </div>
      <div className="rs-posters-frame">
        <ul
          className="rs-posters"
          style={
            {
              "--rs-posters-mobile-span": STAGE_POSTER_METRICS.mobileSpan,
              "--rs-posters-mobile-unit": STAGE_POSTER_METRICS.mobileUnit,
              "--rs-posters-span": STAGE_POSTER_METRICS.rowSpan,
            } as React.CSSProperties
          }
        >
          {STAGE_POSTER_ITEMS.map(({ mobileOrder, poster, weight }, index) => (
            <li
              className="rs-poster rs-rise"
              key={poster.slug}
              style={
                {
                  "--rs-i": 2 + index * 0.8,
                  "--rs-mobile-order": mobileOrder,
                  "--rs-size": weight.toFixed(4),
                } as React.CSSProperties
              }
            >
              <Image
                alt={`${poster.title} 포스터`}
                className="rs-poster-image"
                height={512}
                loading="eager"
                sizes="(max-width: 760px) 45vw, 30vw"
                src={`/assets/events/${poster.slug}.webp`}
                width={512}
              />
              <span className="rs-poster-count">{poster.attendees}명</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface CommandFieldProps {
  readonly className: string;
  /** Dots per row inside one week's column. */
  readonly columns: number;
  readonly patternId: string;
}

const BUSIEST_WEEK = Math.max(...WEEKLY_COMMANDS);

/** Exactly one dot per command: full rows, then the remainder on top. */
function CommandField({ className, columns, patternId }: CommandFieldProps) {
  const slot = columns + 2;
  const rows = Math.ceil(BUSIEST_WEEK / columns);
  const width = WEEKLY_COMMANDS.length * slot - 2;
  const isNarrow = columns < 8;
  const labelClearance = isNarrow ? 3.2 : 2;
  const monthBaseline = rows + (isNarrow ? 5.2 : 4.2);

  return (
    <svg
      aria-label="주마다 직접 친 명령어 수. 7월 마지막 주 531개에서 12월 넷째 주 15개로 줄었다."
      className={className}
      role="img"
      viewBox={`0 -4 ${width} ${rows + (isNarrow ? 10 : 9)}`}
    >
      <defs>
        <pattern
          height="1"
          id={patternId}
          patternUnits="userSpaceOnUse"
          width="1"
        >
          <circle cx="0.5" cy="0.5" fill="currentColor" r="0.33" />
        </pattern>
      </defs>
      {WEEKLY_COMMANDS.map((count, week) => {
        const x = week * slot;
        const fullRows = Math.floor(count / columns);
        const rest = count % columns;
        const barTop = rows - Math.ceil(count / columns);
        const isFirst = week === 0;
        const isEdge = isFirst || week === WEEKLY_COMMANDS.length - 1;
        // A narrow column can't hold its label, so it clears the neighbour too.
        const neighbour = WEEKLY_COMMANDS[isFirst ? 1 : week - 1] ?? 0;
        const labelled = isNarrow ? Math.max(count, neighbour) : count;
        const labelY = rows - labelled / columns - labelClearance;
        const needsLeader = isEdge && labelled - count > columns * 4;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: The index is the week itself.
          <g key={week}>
            <rect
              fill={`url(#${patternId})`}
              height={fullRows}
              width={columns}
              x={x}
              y={rows - fullRows}
            />
            <rect
              fill={`url(#${patternId})`}
              height={rest > 0 ? 1 : 0}
              width={rest}
              x={x}
              y={rows - fullRows - 1}
            />
            {needsLeader ? (
              <line
                className="rs-field-leader"
                vectorEffect="non-scaling-stroke"
                x1={x + columns / 2}
                x2={x + columns / 2}
                y1={labelY + 1.8}
                y2={barTop - 1.5}
              />
            ) : null}
            {isEdge ? (
              <text
                className="rs-field-count"
                textAnchor={isFirst ? "start" : "end"}
                x={isFirst ? x : x + columns}
                y={labelY}
              >
                {count}개
              </text>
            ) : null}
          </g>
        );
      })}
      {WEEKLY_MONTHS.map(({ label, week }) => (
        <text
          className="rs-field-month"
          key={label}
          x={week * slot}
          y={monthBaseline}
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

function ShellPlate() {
  return (
    <div className="rs-layout rs-stack">
      <div className="rs-head">
        <h2 className="rs-title rs-rise">
          명령어를 직접
          <br />
          치지 않게 됐다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          7월 29일부터 모은 셸 기록. 점 하나가 손으로 친 명령어 하나, 모두
          4,773개다. 12월에 제일 많이 친 건 에이전트가 CPU를 얼마나 쓰는지
          구경하는 btop이었다. 그사이 에이전트 스레드는 7,246개, 토큰은 3,741억
          개를 써서 Tokscale 세계 112위에 올랐다.
        </p>
      </div>
      <div className="rs-field rs-wipe">
        <CommandField
          className="rs-field-wide"
          columns={10}
          patternId="rs-dot-wide"
        />
        <CommandField
          className="rs-field-tall"
          columns={5}
          patternId="rs-dot-tall"
        />
      </div>
    </div>
  );
}

interface PhotoProps {
  readonly alt: string;
  readonly className: string;
  readonly sizes?: string;
  readonly src: string;
}

function Photo({
  alt,
  className,
  src,
  sizes = "(max-width: 760px) 100vw, 640px",
}: PhotoProps) {
  return (
    <div className={`rs-photo ${className}`}>
      <Image
        alt={alt}
        className="rs-photo-image"
        fill
        loading="eager"
        sizes={sizes}
        src={src}
      />
    </div>
  );
}

function HomelabPlate() {
  return (
    <div className="rs-layout rs-split" data-photo="right">
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          램 128GB는
          <br />
          하루를 못 갔다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          Threadripper Pro 워크스테이션을 들인 날 저녁에 32GB 네 장을 더 꽂아
          ECC 256GB를 만들었다. 지금은 구형 RX 570까지 살려서 서비스 34개를 직접
          돌린다.
        </p>
        <p className="rs-text rs-rise" style={order(2)}>
          12월 19일에는 레포 18개에 TLA-ts 정형검증을 한꺼번에 돌려 하루에 버그
          150건 넘게 고쳤다.
        </p>
      </div>
      <Photo
        alt="덮개를 연 ThinkStation 내부. 구리 히트파이프 쿨러와 빨간 PCIe 걸쇠가 보인다."
        className="rs-photo-main"
        src={`${PHOTO_ROOT}/threadripper-256gb.webp`}
      />
    </div>
  );
}

function BoxesPlate() {
  return (
    <div className="rs-layout rs-split" data-photo="left">
      <Photo
        alt="빈 방에 쌓은 햇반과 쿠팡이츠 박스 네 개 위에서 Omarchy를 부팅하는 ThinkPad"
        className="rs-photo-main"
        src={`${PHOTO_ROOT}/daejeon-hetbahn-omarchy.webp`}
      />
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          책상이 없어서
          <br />
          박스를 쌓았다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          대전으로 이사한 첫날. 햇반과 쿠팡이츠 박스 네 개 위에서 Omarchy를
          켰다.
        </p>
      </div>
    </div>
  );
}

function RepairPlate() {
  return (
    <div className="rs-layout rs-split" data-photo="right">
      <div className="rs-copy">
        <h2 className="rs-figure rs-rise">$7.50</h2>
        <p className="rs-text rs-rise" style={order(1)}>
          돈을 벌려고 시작한 일. 방독면을 쓰고 3D 프린터를 고치면 한 시간에
          이만큼 받았다.
        </p>
      </div>
      <Photo
        alt="3D 프린터가 쌓인 선반 앞에서 방독면을 쓴 minpeter"
        className="rs-photo-main rs-photo-face"
        src={`${PHOTO_ROOT}/printer-repair-mask.webp`}
      />
    </div>
  );
}

function HiredPlate() {
  return (
    <div className="rs-layout rs-poster-type">
      <h2 className="rs-quote rs-rise">
        “디스코드에서 취업됨.
        <br className="rs-wide-break" /> 풀재택이지, 오피스가
        <br className="rs-wide-break" /> 대륙 건너에 있으니까.”
      </h2>
      <p className="rs-text rs-rise" style={order(1)}>
        한 달짜리 안식년 끝에 Emdash(YC W26)에 합류했다. 올해 GitHub 기여가 가장
        많았던 날도 11월 9일, 바로 이날이다.
      </p>
    </div>
  );
}

function RelayPlate() {
  return (
    <div className="rs-layout rs-relay">
      <div className="rs-head">
        <h2 className="rs-title rs-rise">
          토큰이 지나가는 길도
          <br />
          직접 깔았다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          11월에 Rust로 다시 짠 Leaseline에 하루 140억 토큰이 지나간다. 계정
          62개 중 60개가 일하고, 제공자 40곳과 모델 풀 179개로 나뉜다. Token Hub
          1,433커밋, InferX 323커밋을 거쳐 여기까지 511커밋이 더 들었다.
        </p>
      </div>
      <Photo
        alt="12월 25일 밤의 Leaseline 콘솔. 24시간 요청 78,212건, 토큰 14B, 캐시 유지율 80.4%."
        className="rs-relay-screen rs-relay-screen-wide"
        sizes="(max-width: 760px) 780px, 1440px"
        src={`${PHOTO_ROOT}/leaseline-live.webp`}
      />
      <Photo
        alt="12월 25일 밤의 Leaseline 콘솔. 24시간 요청 78,212건, 캐시 유지율 80.4%, Gateway Pulse 24시간 그래프 및 72시간 가용성 바."
        className="rs-relay-screen rs-relay-screen-narrow"
        sizes="(max-width: 760px) 100vw, 480px"
        src={`${PHOTO_ROOT}/leaseline-live-mobile.webp`}
      />
    </div>
  );
}

function StorePlate() {
  return (
    <div className="rs-layout rs-store">
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          보드를 산 지
          <br />
          8일 만에
          <br />
          가게를 열었다
        </h2>
        <ol className="rs-log">
          {STORE_LOG.map((entry, index) => (
            <li
              className="rs-log-row rs-rise"
              key={entry.date}
              style={order(1 + index)}
            >
              <span className="rs-log-date">{entry.date}</span>
              <span>{entry.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <Photo
        alt="방 한쪽에 세워 둔 스케이트보드와 직접 만든 파란 거치대"
        className="rs-photo-main"
        src={STAND_PHOTO}
      />
      <Photo
        alt="MARU60 키보드 케이스 높이를 재는 디지털 캘리퍼스, 20.01mm"
        className="rs-photo-side"
        src={`${PHOTO_ROOT}/maru60-caliper-2001mm.webp`}
      />
    </div>
  );
}

function PhonesPlate() {
  return (
    <div className="rs-layout rs-phones">
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          “놓치고 있는 혜택을
          <br />
          찾아줘”
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          agent-iphone에 아이폰을 통째로 맡겼더니, 2주 남은 에어팟 AppleCare를
          찾아내고 서비스센터까지 예약했다. 양쪽 다 새것으로 바꾸고 낸 돈은 0원.
          별은 227개, 뒤이어 만든 agent-android는 71개, iosmux는 119개를 받았다.
        </p>
        <p className="rs-text rs-rise" style={order(2)}>
          실제 아이폰에서 agent-iphone으로 금융·혜택 앱을 훑은 화면 다섯 장이다.
          파란 박스가 AetherUI가 찾아낸 버튼이다.
        </p>
      </div>
      <div className="rs-screens-window">
        <ul className="rs-screens">
          {PHONE_SCREENS.map((screen, index) => (
            <li
              className="rs-screen rs-rise"
              key={screen.slug}
              style={order(1 + index * 0.7)}
            >
              <Image
                alt={`${screen.app} 실제 아이폰 화면 (AetherUI UI 감지 박스 표시)`}
                className="rs-screen-image"
                height={1171}
                loading="eager"
                sizes="260px"
                src={`${PHOTO_ROOT}/${screen.file}`}
                width={540}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ticks(from: number, to: number, top: number): string {
  let path = "";
  for (let tick = from; tick < to; tick += 1) {
    path += `M${tick + 0.5} 10V${top}`;
  }
  return path;
}

function RunTicks({ run }: { readonly run: ModelRun }) {
  const kept = Math.min(run.before, run.after);
  const reach = Math.max(run.before, run.after);
  const isGain = run.after > run.before;

  return (
    <svg
      aria-hidden="true"
      className="rs-run-ticks"
      focusable="false"
      preserveAspectRatio="none"
      viewBox={`0 0 ${run.total} 10`}
    >
      <path className="rs-tick-rest" d={ticks(reach, run.total, 7)} />
      <path className="rs-tick-kept" d={ticks(0, kept, 0)} />
      <path
        className={isGain ? "rs-tick-gain" : "rs-tick-loss"}
        d={ticks(kept, reach, isGain ? 0 : 5)}
      />
    </svg>
  );
}

function ModelsPlate() {
  return (
    <div className="rs-layout rs-stack">
      <div className="rs-head">
        <h2 className="rs-title rs-rise">
          “It’s trash. … But it was my first RL learning and it was monumental.”
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          1월에 망가뜨린 첫 모델에 직접 붙인 설명이다. 12월에는 한국어 음성인식
          모델 KoASR 아홉 개를 공개했고 3주 만에 4,125번 받아졌다.
        </p>
      </div>
      <ol className="rs-runs">
        {MODEL_RUNS.map((run, index) => (
          <li
            className="rs-run rs-rise"
            key={run.label}
            style={order(2 + index * 2)}
          >
            <span className="rs-run-month">{run.month}</span>
            <span className="rs-run-label">{run.label}</span>
            <span className="rs-run-caption">{run.caption}</span>
            <RunTicks run={run} />
          </li>
        ))}
      </ol>
    </div>
  );
}

const PEAK = Math.max(...DAILY_CONTRIBUTIONS);
const YEAR_PATH = DAILY_CONTRIBUTIONS.map((count, day) =>
  count > 0 ? `M${day + 0.5} ${PEAK}V${PEAK - count}` : ""
).join("");

function YearPlate() {
  return (
    <div className="rs-layout rs-year">
      <div className="rs-copy">
        <h2 className="rs-title rs-rise">
          3배를 빌었는데
          <br />
          7.84배가 됐다
        </h2>
        <p className="rs-text rs-rise" style={order(1)}>
          GitHub 기여가 2,249회에서 17,643회로 늘었다. 359일 중 331일에 기록이
          있고, 제일 길게는 56일을 이어 갔다. 파란 선은 작년 하루 평균.
        </p>
      </div>
      <div className="rs-year-plot rs-wipe">
        <svg
          aria-label="2026년 1월 1일부터 12월 25일까지 날마다의 GitHub 기여. 11월 9일이 가장 높다."
          className="rs-year-days"
          preserveAspectRatio="none"
          role="img"
          viewBox={`0 0 ${DAYS_IN_YEAR} ${PEAK}`}
        >
          <path d={YEAR_PATH} vectorEffect="non-scaling-stroke" />
          <line
            className="rs-year-before"
            vectorEffect="non-scaling-stroke"
            x1="0"
            x2={DAYS_IN_YEAR}
            y1={PEAK - LAST_YEAR_DAILY_AVERAGE}
            y2={PEAK - LAST_YEAR_DAILY_AVERAGE}
          />
        </svg>
        <span className="rs-year-peak">11월 9일, Emdash에 합류한 날</span>
      </div>
    </div>
  );
}

function ClosingPlate() {
  return (
    <div className="rs-layout rs-closing">
      <blockquote className="rs-closing-quote rs-rise">
        “{CLOSING_LINES[0]}
        <br />
        {CLOSING_LINES[1]}”
      </blockquote>
      <dl className="rs-ledger">
        {YEAR_LEDGER.map((row, index) => (
          <div
            className="rs-ledger-row rs-rise"
            key={row.label}
            style={order(1 + index * 0.4)}
          >
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const PLATES: Record<ChapterId, (props: PlateProps) => React.ReactNode> = {
  boxes: BoxesPlate,
  closing: ClosingPlate,
  hired: HiredPlate,
  homelab: HomelabPlate,
  models: ModelsPlate,
  moves: MovesPlate,
  phones: PhonesPlate,
  relay: RelayPlate,
  repair: RepairPlate,
  shell: ShellPlate,
  stages: StagesPlate,
  store: StorePlate,
  upstream: UpstreamPlate,
  wish: WishPlate,
  year: YearPlate,
};

export function ChapterPlate({
  allowMotion = false,
  id,
  isCurrent = false,
  isPlaying = true,
}: {
  readonly allowMotion?: boolean;
  readonly id: ChapterId;
  readonly isCurrent?: boolean;
  readonly isPlaying?: boolean;
}) {
  const Plate = PLATES[id];
  return (
    <Plate
      allowMotion={allowMotion}
      isCurrent={isCurrent}
      isPlaying={isPlaying}
    />
  );
}
