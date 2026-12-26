// app/games/carrom/CarromGame.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, Clock, Users, Lock, Maximize2, Minimize2, RotateCcw, Trophy, Volume2, VolumeX } from "lucide-react";
import { DT } from "../../dashboard/_components/DashboardText";
import { useI18n } from "@/components/i18n/I18nProvider";
import { assistShot } from "./strikerAssist";
import { boardChime, loseTone, playHits, playSound, pullMove, pullRelease, pullStop, slideMove, timerEnd, timerTick, versusCash, versusHit, winFanfare } from "./carromSound";
import { CarromConfetti } from "./CarromConfetti";
import { useCarromWallet } from "./useCarromWallet";
import { ENTRY_FEE, POT } from "./walletRules";
import { TakaStack } from "./TakaArt";
import {
  NORMAL_GLIDE,
  STRIKERS,
  canUseStriker,
  getStriker,
  readOwnedStrikers,
  readPickedStriker,
  savePickedStriker,
  type StrikerSkin,
  type StrikerSpec,
} from "./strikers";
import { CASH, CarromHud, CarromStartBanner, CarromVersus, VERSUS_MS, useCarromPlayer } from "./CarromIntro";
import { HIDE_BOT_IDENTITY, makeOpponent, nameInText, possessiveBn, type Opponent } from "./opponentNames";
import CarromChallengeList from "./CarromChallengeList";
import { useCarromLobby, type AcceptedMatch } from "./useCarromLobby";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { toCanonicalOnlineSnapshot, toLocalOnlineSnapshot, type OnlineBoardResult, type OnlineGameSnapshot, type OnlinePlayerSide } from "./onlineMatch";
import { planShot } from "./carromBot";
import { DEFAULT_BOT_CONFIG, adaptiveMultiplier, humanizeShot, sanitizeBotConfig, type CarromBotConfig } from "./botConfig";
import {
  BASE_MAX,
  BASE_MIN,
  BASE_Y,
  B,
  BOT_BASE_Y,
  FOUL_PENALTY,
  L,
  MATCH_TARGET,
  MAX_DRAG,
  MAX_SPEED,
  POCKETS,
  POCKET_R,
  POINTS,
  R,
  SIZE,
  STRIKER_R,
  T,
  FRAME,
  anyMoving,
  baseYOf,
  cloneMatch,
  createCoins,
  makeBody,
  newMatch,
  nextBoardMatch,
  placeStriker,
  resolveShot,
  stepPhysics,
  type Kind,
  type MatchState,
  type Msg,
  type PhysWorld,
  type Side,
} from "./carromEngine";

/* The board, the physics and the match rules live in carromEngine.ts, the bot in carromBot.ts. */
const CANCEL_DRAG = 24; // pull less than this (or bring the hand back to the striker) and letting go cancels the shot
const HAND_NEAR = 46; // how close the pointer must be to the striker to grab it
const HAND_NEAR_MIN_PX = 34; // ...but never smaller than this many screen px, so small phones stay easy to use

/* space kept around the board inside the canvas, so the hand is never cut off */
const MARGIN_X = 14;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 86; // baseline -> bottom edge = 96 + 86 units, the whole hand fits in it
const BAKE_PAD = 36; // room around the pre-rendered board for its drop shadow

interface Aim {
  sx: number;
  sy: number;
  px: number;
  py: number;
  bot?: boolean; // the bot (or the online opponent) is lining up its shot: this board cannot grab it
  remote?: boolean; // the online opponent's live aim: draw the full guide (zone, arrow, dotted lines) like for a human
}
interface View {
  s: number; // css px per board unit
  ox: number;
  oy: number;
  k: number; // device px per css px
}
interface Game extends PhysWorld {
  pending: { vx: number; vy: number; power: number } | null; // released, finger not yet touching
  shooting: boolean;
  shots: number;
  aim: Aim | null;
  message: string;
  messageBn: string | null;
  match: MatchState | null; // null = solo practice
  live: boolean; // the board accepts shots (false while a menu or a result covers it)
  botBusy: boolean; // the bot is thinking or lining up its shot
  botChain: number; // coins the bot has pocketed in a row in its current turn (it gets more tired)
  over: boolean; // the board has been decided
  replay?: boolean; // the opponent's shot is being replayed here (the rules and the save belong to the shooter)
  remoteStrikerTargetX?: number; // smooth preview of the opponent moving along their baseline
  remoteAimTarget?: { ox: number; oy: number } | null; // the opponent's pull-back offset (local view), null = not aiming
  remoteAimCur?: { ox: number; oy: number }; // smoothed copy of remoteAimTarget that is actually drawn
}
interface Ui {
  score: number;
  shots: number;
  white: number;
  black: number;
  queen: number;
  message: string;
  messageBn: string | null;
  shooting: boolean;
  strikerX: number;
  power: number;
  match: MatchState | null;
  botBusy: boolean;
  live: boolean;
}

/* ------------------------------------------------------------------ */
/* Game setup                                                          */
/* ------------------------------------------------------------------ */
/** gives the striker the weight and glide of the chosen striker (the bot always plays with the classic one) */
function applyStriker(g: Game, sp: StrikerSpec) {
  g.striker.m = sp.mass;
  g.striker.fr = sp.glide === NORMAL_GLIDE ? undefined : sp.glide;
}

function createGame(): Game {
  return {
    pending: null,
    sinks: [],
    coins: createCoins(),
    striker: makeBody(SIZE / 2, BASE_Y, "striker"),
    shooting: false,
    score: 0,
    shots: 0,
    aim: null,
    events: [],
    hits: [],
    message: "Grab the striker, pull back and release to shoot.",
    messageBn: null,
    match: null,
    live: false,
    botBusy: false,
    botChain: 0,
    over: false,
  };
}

/* How the last boards against the bot went in this browser (used by the bot's adaptive difficulty),
   plus an anonymous counter for the admin ("Carrom Bot" tab). */
const HISTORY_KEY = "carrom-bot-history";
function readHistory(): ("bot" | "you")[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((x): x is "bot" | "you" => x === "bot" || x === "you").slice(-12) : [];
  } catch {
    return [];
  }
}
function recordResult(winner: Side) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([...readHistory(), winner].slice(-12)));
  } catch {}
  try {
    void fetch("/api/games/carrom-result", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winner }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

/** can the person at the keyboard shoot right now? */
function humanCanShoot(g: Game): boolean {
  return g.live && !g.shooting && !g.over && !g.botBusy && (!g.match || g.match.turn === "you");
}

/* ------------------------------------------------------------------ */
/* Drawing helpers                                                     */
/* ------------------------------------------------------------------ */
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** small seeded random so the wood grain looks the same on every redraw */
function seeded(seed: number) {
  let v = seed;
  return () => {
    v = (v * 16807) % 2147483647;
    return (v - 1) / 2147483646;
  };
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width: number) {
  circle(ctx, x, y, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function brass(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#FFF1C1");
  g.addColorStop(0.25, "#D9B25F");
  g.addColorStop(0.5, "#8C6422");
  g.addColorStop(0.75, "#E8C877");
  g.addColorStop(1, "#7A551B");
  return g;
}

/** thin wavy lines inside the current clip = wood grain */
function grain(ctx: CanvasRenderingContext2D, seed: number, count: number, dark: string, light: string) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const y = rnd() * (SIZE + 40) - 20;
    const amp = 1 + rnd() * 6;
    const freq = 0.006 + rnd() * 0.012;
    const phase = rnd() * TAU;
    ctx.beginPath();
    for (let x = -10; x <= SIZE + 10; x += 12) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1) * 0.8;
      if (x === -10) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = rnd() > 0.3 ? dark : light;
    ctx.lineWidth = 0.4 + rnd() * 1.8;
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* The board (rendered once per resize, then reused as an image)       */
/* ------------------------------------------------------------------ */
function drawFrame(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.roundRect(0, 0, SIZE, SIZE, 30);
  ctx.fillStyle = "#2B0F08";
  ctx.fill();
  ctx.restore();

  // four mitred rails of polished mahogany
  const rails: [number, number[][]][] = [
    [0, [[0, 0], [SIZE, 0], [R, T], [L, T]]],
    [Math.PI / 2, [[SIZE, 0], [SIZE, SIZE], [R, B], [R, T]]],
    [Math.PI, [[SIZE, SIZE], [0, SIZE], [L, B], [R, B]]],
    [-Math.PI / 2, [[0, SIZE], [0, 0], [L, T], [L, B]]],
  ];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, SIZE, SIZE, 30);
  ctx.clip();
  rails.forEach(([rot, pts], i) => {
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    ctx.translate(SIZE / 2, SIZE / 2);
    ctx.rotate(rot);
    ctx.translate(-SIZE / 2, -SIZE / 2);
    const g = ctx.createLinearGradient(0, 0, 0, FRAME);
    g.addColorStop(0, "#2A0D07");
    g.addColorStop(0.18, "#7B3218");
    g.addColorStop(0.42, "#5A2010");
    g.addColorStop(0.85, "#3B130A");
    g.addColorStop(1, "#1D0804");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, FRAME);
    grain(ctx, 71 + i * 13, 150, "rgba(20,4,0,0.38)", "rgba(255,170,110,0.13)");
    // lacquer reflection
    ctx.fillStyle = "rgba(255,225,190,0.16)";
    ctx.fillRect(0, 5, SIZE, 2.5);
    ctx.restore();
  });
  ctx.restore();

  // brass edges
  ctx.strokeStyle = brass(ctx, 0, 0, SIZE, SIZE);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, SIZE - 2, SIZE - 2, 29);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeRect(L - 5, T - 5, R - L + 10, B - T + 10);
}

function drawSurface(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(L, T, R - L, B - T);
  ctx.clip();
  const sur = ctx.createRadialGradient(SIZE / 2, SIZE / 2 - 60, 30, SIZE / 2, SIZE / 2, 420);
  sur.addColorStop(0, "#FBE9BE");
  sur.addColorStop(0.55, "#EFD297");
  sur.addColorStop(1, "#D5AA66");
  ctx.fillStyle = sur;
  ctx.fillRect(L, T, R - L, B - T);
  grain(ctx, 9, 230, "rgba(150,92,30,0.11)", "rgba(255,250,225,0.2)");
  // shadow cast by the raised rails
  ctx.shadowColor = "rgba(50,20,0,0.75)";
  ctx.shadowBlur = 16;
  ctx.strokeStyle = "#2B0F08";
  ctx.lineWidth = 14;
  ctx.strokeRect(L - 7, T - 7, R - L + 14, B - T + 14);
  ctx.restore();
}

function drawMarkings(ctx: CanvasRenderingContext2D) {
  const C = SIZE / 2;
  const INK = "#3A1D0B";
  const RED = "#9E1B24";

  // fine inlay border
  ctx.strokeStyle = "rgba(58,29,11,0.55)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(L + 13, T + 13, R - L - 26, B - T - 26);
  ctx.strokeStyle = "rgba(158,27,36,0.45)";
  ctx.lineWidth = 0.7;
  ctx.strokeRect(L + 17, T + 17, R - L - 34, B - T - 34);

  // the four baselines
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(C, C);
    ctx.rotate((side * Math.PI) / 2);
    ctx.translate(-C, -C);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(BASE_MIN, BASE_Y + 9);
    ctx.lineTo(BASE_MAX, BASE_Y + 9);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(BASE_MIN, BASE_Y - 9);
    ctx.lineTo(BASE_MAX, BASE_Y - 9);
    ctx.stroke();
    for (const x of [BASE_MIN, BASE_MAX]) {
      circle(ctx, x, BASE_Y, 10);
      const g = ctx.createRadialGradient(x - 3, BASE_Y - 3, 1, x, BASE_Y, 10);
      g.addColorStop(0, "#D9414B");
      g.addColorStop(1, "#8E121C");
      ctx.fillStyle = g;
      ctx.fill();
      ring(ctx, x, BASE_Y, 10, INK, 1.4);
      ring(ctx, x, BASE_Y, 6.5, "rgba(255,226,170,0.75)", 0.9);
    }
    ctx.restore();
  }

  // corner arrows pointing into the pockets
  for (const [px, py] of POCKETS) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(C - py, C - px));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(44, 0);
    ctx.lineTo(168, 0);
    ctx.stroke();
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(50, -6);
    ctx.lineTo(46, 0);
    ctx.lineTo(50, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(146, 0, 23, -Math.PI * 0.72, Math.PI * 0.72);
    ctx.stroke();
    for (const k of [-1, 1]) {
      circle(ctx, 146 + Math.cos(Math.PI * 0.72) * 23, k * Math.sin(Math.PI * 0.72) * 23, 2.6);
      ctx.fill();
    }
    ctx.restore();
  }

  // centre rosette
  ring(ctx, C, C, 84, INK, 2);
  ring(ctx, C, C, 79, INK, 0.7);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    circle(ctx, C + Math.cos(a) * 73.5, C + Math.sin(a) * 73.5, i % 2 ? 1.1 : 2);
    ctx.fillStyle = i % 2 ? INK : RED;
    ctx.fill();
  }
  ring(ctx, C, C, 68, RED, 1.2);
  // eight-point star, each point split in light / dark
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const len = i % 2 ? 50 : 66;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(C, C);
      ctx.lineTo(C + Math.cos(a + side * 0.39) * 24, C + Math.sin(a + side * 0.39) * 24);
      ctx.lineTo(C + Math.cos(a) * len, C + Math.sin(a) * len);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? (i % 2 ? "#5A3115" : "#9E1B24") : i % 2 ? "#C79A55" : "#D9696F";
      ctx.globalAlpha = 0.82;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ring(ctx, C, C, 31, INK, 1.4);
  ring(ctx, C, C, 13, RED, 1.6);
}

function drawPockets(ctx: CanvasRenderingContext2D) {
  for (const [px, py] of POCKETS) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 8;
    circle(ctx, px, py, POCKET_R + 4);
    ctx.fillStyle = brass(ctx, px - 28, py - 28, px + 28, py + 28);
    ctx.fill();
    ctx.restore();

    circle(ctx, px, py, POCKET_R - 0.5);
    const hole = ctx.createRadialGradient(px, py - 5, 2, px, py, POCKET_R);
    hole.addColorStop(0, "#000000");
    hole.addColorStop(0.7, "#0D0603");
    hole.addColorStop(1, "#2E1A0C");
    ctx.fillStyle = hole;
    ctx.fill();
    // net
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(235,215,180,0.17)";
    ctx.lineWidth = 0.8;
    for (let i = -50; i <= 50; i += 7) {
      ctx.beginPath();
      ctx.moveTo(px + i - 28, py - 28);
      ctx.lineTo(px + i + 28, py + 28);
      ctx.moveTo(px + i + 28, py - 28);
      ctx.lineTo(px + i - 28, py + 28);
      ctx.stroke();
    }
    ctx.restore();
    ring(ctx, px, py, POCKET_R - 0.5, "rgba(0,0,0,0.8)", 2);
    ring(ctx, px, py, POCKET_R + 4, "#5E4114", 1);
  }
}

function bakeBoard(pixelsPerUnit: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const side = SIZE + BAKE_PAD * 2;
  c.width = Math.max(1, Math.round(side * pixelsPerUnit));
  c.height = c.width;
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / side, c.height / side);
  ctx.translate(BAKE_PAD, BAKE_PAD);
  drawFrame(ctx);
  drawSurface(ctx);
  drawMarkings(ctx);
  drawPockets(ctx);
  // brass screws on the corners
  for (const x of [11, SIZE - 11]) {
    for (const y of [11, SIZE - 11]) {
      circle(ctx, x, y, 4);
      ctx.fillStyle = brass(ctx, x - 4, y - 4, x + 4, y + 4);
      ctx.fill();
      ctx.strokeStyle = "#4A3210";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - 2.4, y + 2.4);
      ctx.lineTo(x + 2.4, y - 2.4);
      ctx.stroke();
    }
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Coins and striker                                                   */
/* ------------------------------------------------------------------ */
const COIN_STYLE: Record<Kind, { hi: string; mid: string; lo: string; side: string; line: string }> = {
  white: { hi: "#FFFDF4", mid: "#F3E3BC", lo: "#D2B47C", side: "#9C7B45", line: "rgba(120,88,40,0.45)" },
  black: { hi: "#6E6A68", mid: "#2A2625", lo: "#0C0A0A", side: "#000000", line: "rgba(255,255,255,0.2)" },
  queen: { hi: "#FF8E93", mid: "#C51F35", lo: "#710A1B", side: "#4A0611", line: "rgba(255,225,200,0.45)" },
  striker: { hi: "#FFFFFF", mid: "#EDE6D6", lo: "#BFB295", side: "#82744F", line: "rgba(120,90,30,0.55)" },
};

/** the striker, painted in the colours of the chosen skin */
function drawStrikerSkin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: StrikerSkin) {
  ctx.save();
  ctx.shadowColor = "rgba(45,20,0,0.55)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 4;
  circle(ctx, x, y + 1.6, r);
  ctx.fillStyle = k.side;
  ctx.fill();
  ctx.restore();

  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, k.hi);
  g.addColorStop(0.5, k.mid);
  g.addColorStop(1, k.lo);
  circle(ctx, x, y - 0.4, r - 0.3);
  ctx.fillStyle = g;
  ctx.fill();
  ring(ctx, x, y - 0.4, r * 0.78, k.ring, 0.9);
  ring(ctx, x, y - 0.4, r * 0.56, k.ring, 0.7);
  ring(ctx, x, y - 0.4, r - 2, k.ring, 1.8);
  ctx.beginPath();
  const n = k.points * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const d = i % 2 ? r * 0.2 : r * 0.54;
    const px = x + Math.cos(a) * d;
    const py = y - 0.4 + Math.sin(a) * d;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = k.star;
  ctx.fill();
  circle(ctx, x, y - 0.4, r * 0.14);
  ctx.fillStyle = k.centre;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 0.4, r * 0.86, Math.PI * 1.08, Math.PI * 1.55);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** small picture of a striker for the chooser buttons */
function StrikerPreview({ skin }: { skin: StrikerSkin }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = 120;
    canvas.height = 120;
    ctx.clearRect(0, 0, 120, 120);
    ctx.scale(2, 2);
    drawStrikerSkin(ctx, 30, 29, 25, skin);
  }, [skin]);
  return <canvas ref={ref} className="h-[52px] w-[52px]" aria-hidden="true" />;
}

function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kind: Kind) {
  const c = COIN_STYLE[kind];
  ctx.save();
  ctx.shadowColor = "rgba(45,20,0,0.55)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 4;
  circle(ctx, x, y + 1.6, r);
  ctx.fillStyle = c.side; // visible thickness of the coin
  ctx.fill();
  ctx.restore();

  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, c.hi);
  g.addColorStop(0.5, c.mid);
  g.addColorStop(1, c.lo);
  circle(ctx, x, y - 0.4, r - 0.3);
  ctx.fillStyle = g;
  ctx.fill();
  ring(ctx, x, y - 0.4, r * 0.78, c.line, 0.9);
  ring(ctx, x, y - 0.4, r * 0.56, c.line, 0.7);

  if (kind === "striker") {
    ring(ctx, x, y - 0.4, r - 2, "#B8862B", 1.8);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const d = i % 2 ? r * 0.2 : r * 0.54;
      const px = x + Math.cos(a) * d;
      const py = y - 0.4 + Math.sin(a) * d;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#B11F2C";
    ctx.fill();
    circle(ctx, x, y - 0.4, r * 0.14);
    ctx.fillStyle = "#F0CF7A";
    ctx.fill();
  } else {
    circle(ctx, x, y - 0.4, r * 0.2);
    ctx.fillStyle = c.line;
    ctx.fill();
  }
  // gloss
  ctx.beginPath();
  ctx.arc(x, y - 0.4, r * 0.86, Math.PI * 1.08, Math.PI * 1.55);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** short wooden "tok" made in the browser, no audio file needed */
/* ------------------------------------------------------------------ */
/* One frame                                                           */
/* ------------------------------------------------------------------ */
function drawGame(
  ctx: CanvasRenderingContext2D,
  g: Game,
  board: HTMLCanvasElement,
  view: View,
  power: number,
  now: number,
  striker: StrikerSpec,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const z = view.s * view.k;
  ctx.setTransform(z, 0, 0, z, view.ox * view.k, view.oy * view.k);
  ctx.drawImage(board, -BAKE_PAD, -BAKE_PAD, SIZE + BAKE_PAD * 2, SIZE + BAKE_PAD * 2);

  for (const s of g.sinks) {
    const e = s.t * s.t;
    ctx.save();
    ctx.globalAlpha = 1 - e;
    drawCoin(ctx, lerp(s.x, s.px, Math.min(1, s.t * 2)), lerp(s.y, s.py, Math.min(1, s.t * 2)), s.r * (1 - 0.45 * s.t), s.kind);
    ctx.restore();
  }
  for (const c of g.coins) if (c.alive) drawCoin(ctx, c.x, c.y, c.r, c.kind);

  // aim helper (looks like the pro carrom games): soft pull zone around the striker, a red arrow in the
  // shot direction, a white dotted line for the path, a black dotted line back to the finger and the finger dot
  if (g.aim && !g.shooting) {
    const isBot = !!g.aim.bot;
    const helper = !isBot || !!g.aim.remote; // the opponent's live aim gets the same guide as our own
    const sp = isBot ? STRIKERS[0] : striker;
    const sx = g.striker.x;
    const sy = g.striker.y;
    const dx = g.aim.sx - g.aim.px;
    const dy = g.aim.sy - g.aim.py;
    const len = Math.hypot(dx, dy);
    const cancelling = len < CANCEL_DRAG;
    const pw = g.aim.remote ? (cancelling ? 0 : Math.min(len, MAX_DRAG) / MAX_DRAG) : power;

    if (helper) {
      // the pull zone: pull to its edge for full power
      ctx.save();
      circle(ctx, sx, sy, MAX_DRAG);
      ctx.fillStyle = "rgba(96,62,20,0.12)";
      ctx.fill();
      ctx.setLineDash([2, 5]);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(sx, sy, MAX_DRAG, 0, TAU);
      ctx.strokeStyle = "rgba(70,45,15,0.45)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    if (helper && cancelling) {
      // let go inside this small ring and nothing is shot
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(sx, sy, CANCEL_DRAG, 0, TAU);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (len >= CANCEL_DRAG) {
      const nx = dx / len;
      const ny = dy / len;

      // black dotted line: from the striker back to the finger
      if (helper) {
        for (let d = STRIKER_R + 5; d < len; d += 6.5) {
          circle(ctx, sx - nx * d, sy - ny * d, 1.7);
          ctx.fillStyle = "rgba(25,16,8,0.78)";
          ctx.fill();
        }
      }

      // white dotted path of the shot, stopped by the walls; longer for the better strikers
      const reach = (90 + pw * 280) * sp.guide;
      let t = reach;
      if (nx > 0) t = Math.min(t, (R - 6 - sx) / nx);
      if (nx < 0) t = Math.min(t, (L + 6 - sx) / nx);
      if (ny > 0) t = Math.min(t, (B - 6 - sy) / ny);
      if (ny < 0) t = Math.min(t, (T + 6 - sy) / ny);
      const arrowLen = 20 + pw * 46;
      const start = STRIKER_R + 6 + arrowLen + 6;
      for (let d = start; d < t; d += 6.5) {
        const fade = 1 - 0.6 * ((d - start) / Math.max(1, t - start));
        const x = sx + nx * d;
        const y = sy + ny * d;
        circle(ctx, x, y + 0.8, 2);
        ctx.fillStyle = `rgba(40,24,6,${0.28 * fade})`;
        ctx.fill();
        circle(ctx, x, y, 1.8);
        ctx.fillStyle = `rgba(255,255,255,${0.95 * fade})`;
        ctx.fill();
      }

      // the red arrow: thin at the striker, wider towards the point
      const a0 = STRIKER_R + 4;
      const a1 = STRIKER_R + 6 + arrowLen;
      const px = -ny;
      const py = nx;
      const w0 = 1.6;
      const w1 = 5.2;
      const headLen = 13;
      const headW = 8.5;
      const bx = sx + nx * (a1 - headLen);
      const by = sy + ny * (a1 - headLen);
      ctx.save();
      ctx.shadowColor = "rgba(60,10,0,0.45)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1.5;
      const grad = ctx.createLinearGradient(sx + nx * a0, sy + ny * a0, sx + nx * a1, sy + ny * a1);
      grad.addColorStop(0, "#FF9A2B");
      grad.addColorStop(1, "#E3202B");
      ctx.beginPath();
      ctx.moveTo(sx + nx * a0 + px * w0, sy + ny * a0 + py * w0);
      ctx.lineTo(bx + px * w1, by + py * w1);
      ctx.lineTo(bx + px * headW, by + py * headW);
      ctx.lineTo(sx + nx * a1, sy + ny * a1);
      ctx.lineTo(bx - px * headW, by - py * headW);
      ctx.lineTo(bx - px * w1, by - py * w1);
      ctx.lineTo(sx + nx * a0 - px * w0, sy + ny * a0 - py * w0);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    // the finger dot, where the pointer is
    if (helper) {
      ctx.save();
      ctx.shadowColor = "rgba(120,200,235,0.85)";
      ctx.shadowBlur = 10;
      circle(ctx, g.aim.px, g.aim.py, 7.5);
      ctx.fillStyle = "rgba(196,230,246,0.96)";
      ctx.fill();
      ctx.restore();
    }
  }
  if (g.striker.alive) {
    if (humanCanShoot(g) && !g.aim) {
      // pulsing ring: tells the player the striker can be grabbed
      const active = false;
      const pulse = (Math.sin(now / 300) + 1) / 2;
      ring(
        ctx,
        g.striker.x,
        g.striker.y,
        STRIKER_R + 5 + pulse * 3,
        active ? "rgba(158,27,36,0.95)" : `rgba(158,27,36,${0.3 + pulse * 0.35})`,
        active ? 2.6 : 1.8,
      );
    }
    drawStrikerSkin(ctx, g.striker.x, g.striker.y, g.striker.r, (g.match?.turn === "bot" ? STRIKERS[0] : striker).skin);
  }
}

/* ------------------------------------------------------------------ */
/* React component                                                     */
/* ------------------------------------------------------------------ */
function countLeft(g: Game) {
  const left = (k: Kind) => g.coins.filter((c) => c.alive && c.kind === k).length;
  return { white: left("white"), black: left("black"), queen: left("queen") };
}

type Screen = "menu" | "finding" | "versus" | "play";
type OnlineError = "login" | "open" | "turn" | "sync" | "connection";
interface BoardResult {
  winner: Side;
  points: number;
  penalty: number;
  penalised: Side | null;
  reason: Msg;
  totals: Record<Side, number>;
  board: number;
  over: boolean;
  matchWinner: Side | null;
}

/** seconds the player has to take a shot in a match before the turn is skipped */
const TURN_SECONDS = 20;
const TURN_WARN = 5; // the clock turns red at this many seconds left

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function makeOnlineOpponent(name: string): Opponent {
  const clean = name.trim().slice(0, 40) || "Player";
  const short = clean.split(/\s+/)[0] || clean;
  const initials = clean.slice(0, 2).toUpperCase();
  return { name: clean, nameBn: clean, short, shortBn: short, initials, hue: 204 };
}

export default function CarromGame() {
  const { locale } = useI18n();
  const tr = (en: string, bn: string) => (locale === "en" ? en : bn);
  const roomRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null); // striker slider is driven straight from the DOM (no React re-render while dragging)
  const viewRef = useRef<View>({ s: 1, ox: 0, oy: 0, k: 1 });
  const [isFull, setIsFull] = useState(false);
  const [canFull, setCanFull] = useState(false); // browsers that really support full screen (not iPhone Safari)
  const [strikerId, setStrikerId] = useState<string>("classic"); // the striker the player picked
  const strikerRef = useRef<StrikerSpec>(STRIKERS[0]);
  const [owned, setOwned] = useState<string[]>(["classic"]);
  const [sound, setSound] = useState(true);
  const soundRef = useRef(true);
  const audioRef = useRef<AudioContext | null>(null);

  const chooseStriker = useCallback((next: StrikerSpec, owns: string[]) => {
    if (!canUseStriker(next, owns)) return;
    strikerRef.current = next;
    setStrikerId(next.id);
    savePickedStriker(next.id);
    const g = gameRef.current;
    // a striker change shows at once, unless a shot is flying or it is the bot's turn
    if (!g.shooting && (!g.match || g.match.turn === "you")) applyStriker(g, next);
  }, []);
  useEffect(() => {
    const have = readOwnedStrikers();
    setOwned(have);
    chooseStriker(getStriker(readPickedStriker()), have);
  }, [chooseStriker]);
  const toggleSound = () => {
    soundRef.current = !soundRef.current;
    setSound(soundRef.current);
  };
  const unlockAudio = () => {
    try {
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume();
    } catch {}
  };
  const gameRef = useRef<Game>(createGame());
  const powerRef = useRef(0);
  const humanX = useRef(SIZE / 2); // where the person's striker stood last
  const botCfgRef = useRef<CarromBotConfig>(DEFAULT_BOT_CONFIG); // the admin's bot settings
  const loadBotConfig = useCallback(async () => {
    try {
      const response = await fetch("/api/games/carrom-config", { cache: "no-store", credentials: "include" });
      const data = await response.json();
      botCfgRef.current = sanitizeBotConfig(data?.config);
    } catch {
      // no connection: the built-in defaults are fine
    }
  }, []);
  const [screen, setScreen] = useState<Screen>("menu");
  // VS screen sounds: a hit when "VS" lands, then the money. Leaving the screen (also "Skip") stops them
  useEffect(() => {
    const audio = audioRef.current;
    if ((screen !== "finding" && screen !== "versus") || !soundRef.current || !audio) return;
    if (screen === "finding") return versusHit(audio, 0.4);
    const stopHit = versusHit(audio, 0.95);
    const stopCash = versusCash(audio, CASH);
    return () => {
      stopHit();
      stopCash();
    };
  }, [screen]);
  const [toss, setToss] = useState<Side>("you");
  const wallet = useCarromWallet();
  const payoutRef = useRef(wallet.finish);
  payoutRef.current = wallet.finish;
  const refreshOnlineWallet = useCallback((_id: string) => {
    void wallet.refresh();
  }, [wallet.refresh]);
  // strikers this player can use now (the server list wins over the old browser-only list)
  const strikerKey = wallet.strikers ? `${wallet.strikers.join(",")}|${wallet.matchStrikers.join(",")}` : null;
  const inMatchRef = useRef(false); // true from "finding an opponent" until the player goes back to the menu
  useEffect(() => {
    if (strikerKey === null) return;
    const [open, inUse] = strikerKey.split("|").map((part) => part.split(",").filter(Boolean));
    // a striker already used in the running match stays usable until that match ends
    const have = [...new Set([...STRIKERS.filter((x) => x.price === 0).map((x) => x.id), ...open, ...(inMatchRef.current ? inUse : [])])];
    setOwned(have);
    const want = inMatchRef.current ? strikerRef.current : getStriker(readPickedStriker());
    chooseStriker(canUseStriker(want, have) ? want : STRIKERS[0], have);
  }, [strikerKey, screen, chooseStriker]);
  const lobby = useCarromLobby(() => inMatchRef.current); // real players and their challenges
  const [onlineMatchId, setOnlineMatchId] = useState<string | null>(null);
  const onlineMatchIdRef = useRef<string | null>(null);
  const onlineSideRef = useRef<OnlinePlayerSide | null>(null);
  const onlineVersionRef = useRef(-1);
  const onlineSavingRef = useRef(false);
  const replayedShotRef = useRef(-1); // version of the opponent's shot that was already replayed here
  const liveStrikerSyncRef = useRef({
    lastSentAt: 0,
    timer: null as number | null,
    pendingX: null as number | null,
    pendingAim: null as { ox: number; oy: number } | null,
    inFlight: false,
    generation: 0,
  });
  const wsRef = useRef<WebSocket | null>(null); // live WebSocket to the match room (HTTP polling stays as the fallback)
  const wsSyncRef = useRef({ timer: null as number | null, last: 0, x: null as number | null, aim: null as { ox: number; oy: number } | null });
  const lastWsAimAtRef = useRef(0); // when the opponent's aim last arrived over the WebSocket (it is fresher than polling)
  const lastAimSentRef = useRef(0); // last time our own aim was sent (a heartbeat keeps it alive while the finger is still)
  const consumedOnlineTicketRef = useRef<string | null>(null);
  const [onlineError, setOnlineError] = useState<OnlineError | null>(null);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const me = useCarromPlayer(); // the logged in player (name + photo) for the VS screen and the top bar
  const onlineErrorText = onlineError === "login"
    ? tr("Please log in again to join this match.", "এই ম্যাচে যোগ দিতে আবার লগইন করুন।")
    : onlineError === "open"
      ? tr("The online match could not be opened. Please return to the lobby and try again.", "অনলাইন ম্যাচটি খোলা যায়নি। লবিতে ফিরে আবার চেষ্টা করুন।")
      : onlineError === "turn"
        ? tr("It is not your turn. The board could not be refreshed.", "এখন আপনার পালা নয়। বোর্ড আপডেট করা যায়নি।")
        : onlineError === "sync"
          ? tr("Your move could not be synced. Please check your connection.", "আপনার চাল সিঙ্ক হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।")
          : onlineError === "connection"
            ? tr("Connection lost. Reconnect to sync your next move.", "সংযোগ বিচ্ছিন্ন হয়েছে। পরের চাল সিঙ্ক করতে আবার সংযুক্ত হন।")
            : null;
  // who the player sees as the opponent (null = the plain "Carrom Pro Bot" look); a new name for every match
  const [opp, setOpp] = useState<Opponent | null>(null);
  const oppEn = opp ? opp.short : "Bot";
  const oppBn = opp ? opp.shortBn : "বট";
  const oppBnOf = opp ? possessiveBn(opp.shortBn) : "বটের";
  const [banner, setBanner] = useState<Side | null>(null); // "You start!" banner on the board
  const [result, setResult] = useState<BoardResult | null>(null);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS); // seconds left of the player's shot clock
  const timers = useRef<number[]>([]);
  const botRef = useRef<(g: Game) => void>(() => {});
  const finishRef = useRef<(g: Game) => void>(() => {});
  const [ui, setUi] = useState<Ui>(() => {
    const g = createGame();
    return {
      score: 0,
      shots: 0,
      ...countLeft(g),
      message: g.message,
      messageBn: null,
      shooting: false,
      strikerX: SIZE / 2,
      power: 0,
      match: null,
      botBusy: false,
      live: false,
    };
  });

  const sync = useCallback((extra?: Partial<Ui>) => {
    const g = gameRef.current;
    if (sliderRef.current && (!g.match || g.match.turn === "you")) sliderRef.current.value = String(Math.round(g.striker.x));
    setUi((prev) => ({
      ...prev,
      score: g.score,
      shots: g.shots,
      ...countLeft(g),
      message: g.message,
      messageBn: g.messageBn,
      shooting: g.shooting,
      strikerX: g.striker.x,
      match: g.match ? cloneMatch(g.match) : null,
      botBusy: g.botBusy,
      live: g.live,
      ...extra,
    }));
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timers.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timers.current = [];
    const positionSync = liveStrikerSyncRef.current;
    if (positionSync.timer !== null) window.clearTimeout(positionSync.timer);
    positionSync.timer = null;
    positionSync.pendingX = null;
    positionSync.pendingAim = null;
    positionSync.inFlight = false;
    positionSync.lastSentAt = 0;
    positionSync.generation += 1;
    const wsSync = wsSyncRef.current;
    if (wsSync.timer !== null) window.clearTimeout(wsSync.timer);
    wsSync.timer = null;
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  /* ---------- starting games ---------- */
  /** a fresh board; the old one (and a bot that is still thinking about it) is dropped */
  const freshGame = useCallback(
    (match: MatchState | null, live: boolean) => {
      clearTimers();
      const g = createGame();
      g.match = match;
      g.live = live;
      applyStriker(g, strikerRef.current);
      gameRef.current = g;
      powerRef.current = 0;
      humanX.current = SIZE / 2;
      setResult(null);
      return g;
    },
    [clearTimers],
  );

  const beginTurn = useCallback(
    (g: Game) => {
      const m = g.match;
      if (!m) return;
      applyStriker(g, m.turn === "you" ? strikerRef.current : STRIKERS[0]);
      if (m.turn === "you") {
        placeStriker(g, humanX.current, BASE_Y);
        sync({ power: 0 });
      } else {
        placeStriker(g, SIZE / 2, BOT_BASE_Y);
        sync({ power: 0 });
        botRef.current(g);
      }
    },
    [sync],
  );

  const applyOnlineSnapshot = useCallback(
    (data: { version: number; playerSide?: OnlinePlayerSide; state: OnlineGameSnapshot }) => {
      const side = onlineSideRef.current || data.playerSide;
      if (!side || !data.state) return;
      const local = toLocalOnlineSnapshot(data.state, side);
      setBanner(null);
      const g = freshGame(local.match, true);
      g.coins = local.coins.map((body) => ({ ...body }));
      g.striker = { ...local.striker };
      if (local.match.turn === "you") applyStriker(g, strikerRef.current);
      g.shots = local.shots;
      g.score = local.score;
      g.events = [];
      g.sinks = [];
      g.hits = [];
      g.pending = null;
      g.aim = null;
      g.remoteStrikerTargetX = undefined;
      g.remoteAimTarget = null;
      g.remoteAimCur = undefined;
      g.shooting = false;
      g.botBusy = false;
      g.live = true;
      g.over = local.match.over;
      g.message = local.lastResult?.reason.en || (local.match.turn === "you" ? "Your turn. Pull back and release." : "Opponent's turn.");
      g.messageBn = local.lastResult?.reason.bn || (local.match.turn === "you" ? "আপনার পালা। টেনে ছেড়ে শট নিন।" : "প্রতিপক্ষের পালা।");
      humanX.current = local.match.turn === "you" ? g.striker.x : SIZE / 2;
      onlineVersionRef.current = data.version;
      setResult(local.lastResult ? (local.lastResult as BoardResult) : null);
      setOnlineError(null);
      sync({ power: 0 });
    },
    [freshGame, sync],
  );

  /** Share the striker's baseline position and (while it is pulled back) the pull-back offset, so the opponent sees the arrow live. */
  const queueLiveStrikerPosition = useCallback((x: number, immediate = false, aim: { ox: number; oy: number } | null = null) => {
    const initialMatchId = onlineMatchIdRef.current;
    if (!initialMatchId || !Number.isFinite(x)) return;

    const state = liveStrikerSyncRef.current;
    state.pendingX = x;
    state.pendingAim = aim;
    lastAimSentRef.current = Date.now();

    // fast lane: over the WebSocket the opponent gets it in a few milliseconds
    const socket = wsRef.current;
    const wsOpen = !!socket && socket.readyState === WebSocket.OPEN;
    if (wsOpen) {
      const w = wsSyncRef.current;
      w.x = x;
      w.aim = aim;
      const flush = () => {
        w.timer = null;
        const cur = wsRef.current;
        if (!cur || cur.readyState !== WebSocket.OPEN || w.x === null) return;
        w.last = Date.now();
        try {
          cur.send(JSON.stringify({ type: "aim", base: onlineVersionRef.current, x: w.x, aim: w.aim }));
        } catch {
          // the HTTP lane below still carries it
        }
      };
      if (immediate) {
        if (w.timer !== null) window.clearTimeout(w.timer);
        flush();
      } else if (w.timer === null) {
        w.timer = window.setTimeout(flush, Math.max(0, 30 - (Date.now() - w.last)));
      }
    }
    const httpGap = () => (wsRef.current?.readyState === WebSocket.OPEN ? 200 : 70); // HTTP is only the fallback lane when the socket is up

    const schedule = (delay: number) => {
      if (state.timer !== null || state.inFlight || state.pendingX === null) return;
      state.timer = window.setTimeout(() => {
        state.timer = null;
        const nextX = state.pendingX;
        const nextAim = state.pendingAim;
        state.pendingX = null;
        state.pendingAim = null;
        const matchId = onlineMatchIdRef.current;
        const side = onlineSideRef.current;
        if (!matchId || !side || nextX === null) return;

        const generation = state.generation;
        state.inFlight = true;
        state.lastSentAt = Date.now();
        void fetch("/api/games/carrom-match", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
          credentials: "include",
          cache: "no-store",
          body: JSON.stringify({
            action: "strikerMove",
            matchId,
            expectedVersion: onlineVersionRef.current,
            x: nextX,
            aim: nextAim,
          }),
        }).catch(() => {}).finally(() => {
          if (state.generation !== generation) return;
          state.inFlight = false;
          if (state.pendingX !== null) {
            schedule(Math.max(0, httpGap() - (Date.now() - state.lastSentAt)));
          }
        });
      }, delay);
    };

    if (immediate && state.timer !== null) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    schedule(immediate ? 0 : Math.max(0, httpGap() - (Date.now() - state.lastSentAt)));
  }, []);

  /** tell the server (and so the opponent) that a shot has just been released */
  const sendShotStart = useCallback((g: Game, shot: { vx: number; vy: number }, power: number) => {
    const matchId = onlineMatchIdRef.current;
    if (!matchId) return;
    if (wsSyncRef.current.timer !== null) {
      window.clearTimeout(wsSyncRef.current.timer); // a stale aim must not arrive after the shot
      wsSyncRef.current.timer = null;
    }
    const payload = {
      action: "shotStart",
      matchId,
      expectedVersion: onlineVersionRef.current,
      shot: {
        x: g.striker.x,
        y: g.striker.y,
        vx: shot.vx,
        vy: shot.vy,
        m: g.striker.m,
        fr: g.striker.fr ?? null,
        power,
        pocketBonus: g.pocketBonus ?? 0,
        bonusKinds: g.bonusKinds ?? [],
      },
    };

    // Retry brief network/server hiccups so the opponent does not have to wait for the final board save.
    void (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch("/api/games/carrom-match", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
            credentials: "include",
            cache: "no-store",
            body: JSON.stringify(payload),
          });
          const data = await response.json().catch(() => null);
          if (response.ok && data?.success) return;
          // A stale version or invalid turn cannot be fixed by retrying this same event.
          if (response.status >= 400 && response.status < 500) return;
        } catch {
          // Retry a temporary network failure below.
        }
        if (attempt < 2) await sleep(100 * (attempt + 1));
      }
    })();
  }, []);

  /** the opponent released a shot: play the very same shot here, with sound, so it is seen live */
  const startOpponentReplay = useCallback(
    (ls: any, base: number) => {
      const g = gameRef.current;
      const side = onlineSideRef.current;
      if (!side || g.shooting || !g.match || g.match.turn !== "bot" || g.over) return;
      replayedShotRef.current = base;
      const flip = ls.by !== side; // the two players see the board from opposite ends
      g.striker.x = ls.x;
      g.striker.y = flip ? SIZE - ls.y : ls.y;
      g.striker.vx = 0;
      g.striker.vy = 0;
      g.striker.alive = true;
      g.striker.m = ls.m;
      g.striker.fr = ls.fr ?? undefined;
      g.pocketBonus = ls.pocketBonus || 0;
      g.bonusKinds = Array.isArray(ls.bonusKinds) ? ls.bonusKinds : [];
      g.remoteStrikerTargetX = undefined;
      g.remoteAimTarget = null;
      g.remoteAimCur = undefined;
      g.aim = null;
      powerRef.current = 0;
      g.pending = { vx: ls.vx, vy: flip ? -ls.vy : ls.vy, power: Number(ls.power) || 0 };
      g.events = [];
      g.hits = [];
      g.replay = true;
      g.shooting = true;
      g.message = "Opponent's shot...";
      g.messageBn = "প্রতিপক্ষ মারছে...";
      sync({ power: 0 });
    },
    [sync],
  );

  const startOnlineMatch = useCallback(
    async (ticket: AcceptedMatch) => {
      if (onlineMatchIdRef.current === ticket.id) {
        lobby.clearAcceptedMatch();
        return;
      }
      clearTimers();
      try {
        const response = await fetch(`/api/games/carrom-match?matchId=${encodeURIComponent(ticket.id)}`, {
          headers: { ...getClientAuthHeaders() },
          credentials: "include",
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok || !data.success || !data.state || (data.playerSide !== "player1" && data.playerSide !== "player2")) {
          throw new Error(data.reason === "login" ? "login" : "open");
        }

        onlineMatchIdRef.current = ticket.id;
        onlineSideRef.current = data.playerSide;
        onlineVersionRef.current = Number(data.version) || 0;
        replayedShotRef.current = -1;
        onlineSavingRef.current = false;
        setOnlineMatchId(ticket.id);
        refreshOnlineWallet(ticket.id);
        setOpp(makeOnlineOpponent(data.opponentName || ticket.opponentName));
        setScreen("play");
        applyOnlineSnapshot(data);
        const local = toLocalOnlineSnapshot(data.state as OnlineGameSnapshot, data.playerSide as OnlinePlayerSide);
        setBanner(local.match.turn);
        timers.current.push(window.setTimeout(() => setBanner(null), 2100));
        lobby.clearAcceptedMatch();
      } catch (error) {
        const message = error instanceof Error ? error.message : "open";
        setOnlineError(message === "login" ? "login" : "open");
        setScreen("menu");
        lobby.clearAcceptedMatch();
      }
    },
    [applyOnlineSnapshot, clearTimers, lobby.clearAcceptedMatch, refreshOnlineWallet],
  );

  const refreshOnlineSnapshot = useCallback(async () => {
    const matchId = onlineMatchIdRef.current;
    if (!matchId) return false;
    try {
      const response = await fetch(`/api/games/carrom-match?matchId=${encodeURIComponent(matchId)}`, {
        headers: { ...getClientAuthHeaders() },
        credentials: "include",
        cache: "no-store",
      });
      const data = await response.json();
      const version = Number(data?.version);
      if (!response.ok || !data?.success || !Number.isFinite(version) || version < onlineVersionRef.current) return false;
      applyOnlineSnapshot(data);
      if (data.status === "finished") refreshOnlineWallet(matchId);
      return true;
    } catch {
      return false;
    }
  }, [applyOnlineSnapshot, refreshOnlineWallet]);

  const submitOnlineSnapshot = useCallback(async (g: Game, lastResult: OnlineBoardResult | null = null) => {
    const matchId = onlineMatchIdRef.current;
    const side = onlineSideRef.current;
    if (!matchId || !side || !g.match || onlineSavingRef.current) return;
    onlineSavingRef.current = true;
    const local: OnlineGameSnapshot = {
      coins: g.coins,
      striker: g.striker,
      match: g.match,
      shots: g.shots,
      score: g.score,
      lastResult,
    };
    const state = toCanonicalOnlineSnapshot(local, side);
    try {
      const response = await fetch("/api/games/carrom-match", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ action: "shot", matchId, expectedVersion: onlineVersionRef.current, state }),
        credentials: "include",
        cache: "no-store",
      });
      const data = await response.json();
      if (response.ok && data.success) {
        onlineVersionRef.current = Number(data.version);
        setOnlineError(null);
        if (data.status === "finished") refreshOnlineWallet(matchId);
      } else {
        const refreshed = await refreshOnlineSnapshot();
        if (!refreshed) {
          setOnlineError(data.reason === "turn" ? "turn" : "sync");
        }
      }
    } catch {
      const refreshed = await refreshOnlineSnapshot();
      if (!refreshed) setOnlineError("connection");
    } finally {
      onlineSavingRef.current = false;
    }
  }, [refreshOnlineSnapshot, refreshOnlineWallet]);

  useEffect(() => {
    const ticket = lobby.acceptedMatch;
    if (!ticket || consumedOnlineTicketRef.current === ticket.id) return;
    consumedOnlineTicketRef.current = ticket.id;
    void startOnlineMatch(ticket);
  }, [lobby.acceptedMatch, startOnlineMatch]);

  useEffect(() => {
    if (!onlineMatchId) return;
    let stopped = false;
    let inFlight = false;
    const poll = async () => {
      if (stopped || inFlight || onlineSavingRef.current || document.visibilityState !== "visible") return;
      const matchId = onlineMatchIdRef.current;
      if (!matchId) return;
      inFlight = true;
      try {
        const response = await fetch(`/api/games/carrom-match?matchId=${encodeURIComponent(matchId)}`, {
          headers: { ...getClientAuthHeaders() },
          credentials: "include",
          cache: "no-store",
        });
        const data = await response.json();
        if (!stopped && response.ok && data.success) {
          const currentGame = gameRef.current;
          const livePosition = data.liveStriker;
          const wsIsFeeding = Date.now() - lastWsAimAtRef.current < 800; // the WebSocket already gave a fresher aim
          if (wsIsFeeding) {
            // nothing to do: the socket drives the opponent's striker and arrow
          } else if (
            livePosition &&
            livePosition.by !== onlineSideRef.current &&
            Number(livePosition.base) === onlineVersionRef.current &&
            currentGame.match?.turn === "bot" &&
            !currentGame.shooting &&
            Number.isFinite(Number(livePosition.x)) &&
            Number(livePosition.x) >= BASE_MIN &&
            Number(livePosition.x) <= BASE_MAX
          ) {
            currentGame.remoteStrikerTargetX = Number(livePosition.x);
            // the opponent's pull-back: the server keeps it in player-1 view, so flip it when we are player 2
            const liveAim = livePosition.aim;
            if (liveAim && Number.isFinite(Number(liveAim.ox)) && Number.isFinite(Number(liveAim.oy))) {
              currentGame.remoteAimTarget = {
                ox: Number(liveAim.ox),
                oy: onlineSideRef.current === "player2" ? -Number(liveAim.oy) : Number(liveAim.oy),
              };
            } else {
              currentGame.remoteAimTarget = null;
            }
          } else if (currentGame.remoteAimTarget) {
            currentGame.remoteAimTarget = null;
          }

          if (Number(data.version) > onlineVersionRef.current && !currentGame.shooting) {
            applyOnlineSnapshot(data);
            if (data.status === "finished") refreshOnlineWallet(matchId);
          } else if (
            data.liveShot &&
            Number(data.version) === onlineVersionRef.current &&
            data.liveShot.base === onlineVersionRef.current &&
            replayedShotRef.current !== data.liveShot.base &&
            data.liveShot.by !== onlineSideRef.current &&
            !gameRef.current.shooting
          ) {
            startOpponentReplay(data.liveShot, data.liveShot.base);
          }
        }
      } catch {
        // The next poll retries; never interrupt a shot because of a temporary network error.
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 160); // quick live updates for striker movement and released shots
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [onlineMatchId, applyOnlineSnapshot, refreshOnlineWallet, startOpponentReplay]);

  /* live WebSocket: the opponent's aim, released shot and saved board arrive instantly (polling above is the fallback) */
  useEffect(() => {
    if (!onlineMatchId || typeof window === "undefined" || typeof WebSocket === "undefined") return;
    let closed = false;
    let retryTimer: number | null = null;
    let attempts = 0;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      let socket: WebSocket;
      try {
        socket = new WebSocket(`${protocol}//${window.location.host}/ws/carrom?matchId=${encodeURIComponent(onlineMatchId)}`);
      } catch {
        return;
      }
      wsRef.current = socket;
      socket.onopen = () => {
        attempts = 0;
      };
      socket.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const g = gameRef.current;
        const side = onlineSideRef.current;
        if (msg?.type === "aim") {
          if (msg.by === side || Number(msg.base) !== onlineVersionRef.current || g.match?.turn !== "bot" || g.shooting) return;
          const x = Number(msg.x);
          if (!Number.isFinite(x) || x < BASE_MIN || x > BASE_MAX) return;
          lastWsAimAtRef.current = Date.now();
          g.remoteStrikerTargetX = x;
          const a = msg.aim;
          if (a && Number.isFinite(Number(a.ox)) && Number.isFinite(Number(a.oy))) {
            g.remoteAimTarget = { ox: Number(a.ox), oy: side === "player2" ? -Number(a.oy) : Number(a.oy) };
          } else {
            g.remoteAimTarget = null;
          }
        } else if (msg?.type === "shot") {
          const ls = msg.liveShot;
          if (ls && ls.by !== side && Number(ls.base) === onlineVersionRef.current && replayedShotRef.current !== ls.base && !g.shooting) {
            startOpponentReplay(ls, ls.base);
          }
        } else if (msg?.type === "version") {
          if (Number(msg.version) > onlineVersionRef.current && !g.shooting) void refreshOnlineSnapshot();
        }
      };
      socket.onclose = () => {
        if (wsRef.current === socket) wsRef.current = null;
        if (closed) return;
        attempts += 1;
        if (attempts > 8) return; // give up quietly: HTTP polling keeps the match working
        retryTimer = window.setTimeout(connect, Math.min(1000 * attempts, 5000));
      };
      socket.onerror = () => {
        try {
          socket.close();
        } catch {
          // ignore
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      const socket = wsRef.current;
      wsRef.current = null;
      try {
        socket?.close();
      } catch {
        // ignore
      }
    };
  }, [onlineMatchId, refreshOnlineSnapshot, startOpponentReplay]);

  const startPractice = useCallback(() => {
    unlockAudio();
    onlineMatchIdRef.current = null;
    onlineSideRef.current = null;
    onlineVersionRef.current = -1;
    onlineSavingRef.current = false;
    setOnlineMatchId(null);
    setOnlineError(null);
    const g = freshGame(null, true);
    setScreen("play");
    sync({ power: 0 });
    return g;
  }, [freshGame, sync]);

  const startMatch = useCallback(
    (first: Side) => {
      const g = freshGame(newMatch(first), true);
      setScreen("play");
      g.message = first === "you" ? "You break with white. Good luck!" : "Bot breaks with white.";
      g.messageBn = first === "you" ? "আপনি সাদা নিয়ে ব্রেক করবেন। শুভকামনা!" : "বট সাদা নিয়ে ব্রেক করবে।";
      setBanner(first);
      timers.current.push(window.setTimeout(() => setBanner(null), 2300));
      beginTurn(g);
    },
    [freshGame, beginTurn],
  );

  const nextBoard = useCallback(() => {
    const old = gameRef.current.match;
    if (!old) return;
    void loadBotConfig();
    const m = nextBoardMatch(old);
    const g = freshGame(m, true);
    setScreen("play");
    const youWhite = m.color.you === "white";
    g.message = youWhite ? "New board. You play white and break." : "New board. Bot plays white and breaks.";
    g.messageBn = youWhite ? "নতুন বোর্ড। আপনি সাদা, আপনি ব্রেক করবেন।" : "নতুন বোর্ড। বট সাদা, বট ব্রেক করবে।";
    setBanner(youWhite ? "you" : "bot");
    timers.current.push(window.setTimeout(() => setBanner(null), 2300));
    beginTurn(g);
  }, [freshGame, beginTurn, loadBotConfig]);

  const toMenu = useCallback(() => {
    onlineMatchIdRef.current = null;
    onlineSideRef.current = null;
    onlineVersionRef.current = -1;
    onlineSavingRef.current = false;
    setOnlineMatchId(null);
    setLeaveConfirm(false);
    lobby.clearAcceptedMatch();
    freshGame(null, false);
    setBanner(null);
    setScreen("menu");
    sync({ power: 0 });
  }, [freshGame, lobby.clearAcceptedMatch, sync]);


  const leaveOnlineMatch = useCallback(async () => {
    const matchId = onlineMatchIdRef.current;
    if (!matchId) {
      setLeaveConfirm(false);
      return;
    }
    try {
      const response = await fetch("/api/games/carrom-match", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ action: "leave", matchId }),
        credentials: "include",
        cache: "no-store",
        keepalive: true,
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setOnlineError("sync");
        setLeaveConfirm(false);
        return;
      }
      setLeaveConfirm(false);
      await refreshOnlineSnapshot();
      refreshOnlineWallet(matchId);
    } catch {
      setOnlineError("connection");
      setLeaveConfirm(false);
    }
  }, [refreshOnlineSnapshot, refreshOnlineWallet]);

  const startingRef = useRef(false); // one entry fee at a time (Start button and an accepted challenge)
  const enterMatch = async () => {
    if (startingRef.current) return false;
    startingRef.current = true;
    const paid = await wallet.payEntry();
    startingRef.current = false;
    if (!paid) toMenu(); // the menu shows why
    return paid;
  };

  /** a player from the challenge list said yes: no search, straight to the VS screen */
  const startChallenge = async (rival: Opponent) => {
    unlockAudio();
    if (!(await enterMatch())) return;
    clearTimers();
    void loadBotConfig();
    const first: Side = Math.random() < 0.5 ? "you" : "bot";
    setToss(first);
    setOpp(rival);
    setScreen("versus");
    timers.current.push(window.setTimeout(() => startMatch(first), VERSUS_MS));
  };

  /** "Start": look for an opponent, show who it is, then the match begins */
  const startFinding = async () => {
    unlockAudio();
    if (!(await enterMatch())) return;
    clearTimers();
    void loadBotConfig();
    const first: Side = Math.random() < 0.5 ? "you" : "bot";
    setToss(first);
    setOpp(HIDE_BOT_IDENTITY ? makeOpponent(me.name) : null);
    setScreen("finding");
    timers.current.push(
      window.setTimeout(() => {
        setScreen("versus");
        timers.current.push(window.setTimeout(() => startMatch(first), VERSUS_MS));
      }, HIDE_BOT_IDENTITY ? 2300 + Math.floor(Math.random() * 2200) : 1900), // a search takes a different time each match
    );
  };

  const resetPractice = () => {
    startPractice();
  };

  /* ---------- the bot's turn ---------- */
  const runBot = useCallback(
    async (g: Game) => {
      const token = g;
      const alive = () => gameRef.current === token && !g.over && !!g.match && g.match.turn === "bot";
      const animate = async (ms: number, step: (t: number) => void) => {
        const t0 = performance.now();
        for (;;) {
          if (!alive()) return;
          const t = Math.min(1, (performance.now() - t0) / ms);
          step(t);
          if (t >= 1) return;
          await nextFrame();
        }
      };
      g.botBusy = true;
      g.message = "Bot is thinking...";
      g.messageBn = "বট ভাবছে...";
      sync({ power: 0 });
      const cfg = botCfgRef.current;
      await sleep(cfg.thinkingMs);
      if (!alive()) return;
      const planned = await planShot(g.coins, g.match!, "bot", {
        budgetMs: 3500,
        yieldFn: () => new Promise<void>((r) => setTimeout(r, 0)),
        cancelled: () => !alive(),
      });
      if (!planned || !alive()) return;
      // the bot found the best shot; now it plays it the way a good (but human) player would
      const human = humanizeShot(planned, cfg, { chain: g.botChain, adapt: adaptiveMultiplier(cfg, readHistory()) });
      const plan = { x: planned.x, vx: human.vx, vy: human.vy, power: human.power };

      // slide the striker along its line
      const from = g.striker.x;
      await animate(Math.min(700, 220 + Math.abs(plan.x - from) * 2.2), (t) => {
        g.striker.x = from + (plan.x - from) * easeInOut(t);
      });
      if (!alive()) return;
      g.striker.x = plan.x;

      // line up the shot: the hand turns and pulls back, the power bar fills
      const sp = Math.hypot(plan.vx, plan.vy) || 1;
      const dirX = plan.vx / sp;
      const dirY = plan.vy / sp;
      const finalLen = Math.max(CANCEL_DRAG + 8, plan.power * MAX_DRAG);
      const aim: Aim = { sx: plan.x, sy: BOT_BASE_Y, px: plan.x, py: BOT_BASE_Y, bot: true };
      g.aim = aim;
      let lastPower = -1;
      await animate(900, (t) => {
        const len = 18 + (finalLen - 18) * easeInOut(t);
        aim.px = aim.sx - dirX * len;
        aim.py = aim.sy - dirY * len;
        const p = len < CANCEL_DRAG ? 0 : Math.min(len, MAX_DRAG) / MAX_DRAG;
        powerRef.current = p;
        if (Math.abs(p - lastPower) > 0.03) {
          lastPower = p;
          setUi((prev) => ({ ...prev, power: p }));
        }
      });
      if (!alive()) return;
      await sleep(180);
      if (!alive()) return;

      // let go
      g.aim = null;
      g.pocketBonus = 0;
      powerRef.current = 0;
      g.pending = { vx: plan.vx, vy: plan.vy, power: plan.power };
      g.shooting = true;
      g.shots += 1;
      g.events = [];
      g.message = "Shot fired...";
      g.messageBn = null;
      sync({ power: 0 });
    },
    [sync],
  );
  botRef.current = runBot;

  /* ---------- a match shot has come to rest: apply the rules ---------- */
  const finishMatchShot = useCallback(
    (g: Game) => {
      const m = g.match;
      if (!m) return;
      const online = !!onlineMatchIdRef.current;
      const shooter = m.turn;
      const res = resolveShot(g, m, shooter, g.events);
      g.events = [];
      g.botChain = !online && shooter === "bot" && res.continues ? g.botChain + 1 : 0;
      g.message = res.msg.en;
      g.messageBn = res.msg.bn;
      g.botBusy = false;

      if (res.boardEnd) {
        const end = res.boardEnd;
        const snap: BoardResult = {
          winner: end.winner,
          points: end.points,
          penalty: end.penalty,
          penalised: end.penalised,
          reason: end.reason,
          totals: { ...m.totals },
          board: m.board,
          over: m.over,
          matchWinner: m.winner,
        };

        if (online && !m.over) {
          // The next board is prepared once and shared, so both players move forward together.
          const nextMatch = nextBoardMatch(m);
          const nextGame = freshGame(nextMatch, true);
          placeStriker(nextGame, SIZE / 2, baseYOf(nextMatch.turn));
          nextGame.message = `Board ${m.board} complete. Board ${nextMatch.board} is ready.`;
          nextGame.messageBn = `${m.board} নম্বর বোর্ড শেষ। ${nextMatch.board} নম্বর বোর্ড শুরু হচ্ছে।`;
          humanX.current = SIZE / 2;
          setBanner(nextMatch.turn);
          timers.current.push(window.setTimeout(() => setBanner(null), 1700));
          sync({ power: 0 });
          void submitOnlineSnapshot(nextGame, null);
          return;
        }

        g.over = true;
        sync({ power: 0 });
        if (online) {
          void submitOnlineSnapshot(g, snap);
        } else {
          recordResult(end.winner);
          if (m.over) payoutRef.current(m.winner);
        }
        timers.current.push(
          window.setTimeout(() => {
            if (gameRef.current === g) setResult(snap);
          }, 1400),
        );
        return;
      }

      const x = placeStriker(g, res.next === "you" ? humanX.current : SIZE / 2, baseYOf(res.next));
      sync({ strikerX: x, power: 0 });
      if (online) {
        void submitOnlineSnapshot(g, null);
        return;
      }
      if (res.next === "bot") botRef.current(g);
    },
    [freshGame, submitOnlineSnapshot, sync],
  );
  finishRef.current = finishMatchShot;

  /* ---------- shot clock: the player has TURN_SECONDS to shoot, otherwise the turn is skipped ---------- */
  const timeUp = useCallback((g: Game) => {
    const m = g.match;
    if (gameRef.current !== g || g.over || g.shooting || !m || m.turn !== "you") return;
    if (soundRef.current && audioRef.current) timerEnd(audioRef.current);
    g.aim = null;
    powerRef.current = 0;
    g.events = [];
    finishRef.current(g); // counts as a missed shot: the rules hand the turn over (and return an uncovered queen)
    if (!g.over) {
      g.message = "Time's up! Your turn was skipped.";
      g.messageBn = "সময় শেষ! আপনার পালা বাদ গেল।";
      sync({ power: 0 });
    }
  }, [sync]);

  const clockEndRef = useRef(0); // when the current shot clock ends
  const humanClock = screen === "play" && !!ui.match && ui.match.turn === "you" && ui.live && !ui.shooting && !result && !banner;
  useEffect(() => {
    if (!humanClock) return;
    const g = gameRef.current;
    const end = Date.now() + TURN_SECONDS * 1000;
    clockEndRef.current = end;
    setTimeLeft(TURN_SECONDS);
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTimeLeft((prev) => (prev === left ? prev : left));
      if (left <= 0) {
        window.clearInterval(id);
        timeUp(g);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [humanClock, ui.shots, ui.match?.board, timeUp]);

  // last seconds of the shot clock: a beep every second (twice, higher, in the last two) + a short buzz on phones
  useEffect(() => {
    if (!humanClock || timeLeft > TURN_WARN || timeLeft <= 0) return;
    if (Math.ceil((clockEndRef.current - Date.now()) / 1000) !== timeLeft) return; // an old value from the last turn
    if (soundRef.current && audioRef.current) timerTick(audioRef.current, timeLeft);
    try {
      navigator.vibrate?.(timeLeft <= 2 ? [70, 40, 70] : 50);
    } catch {
      /* no vibration on this device */
    }
  }, [humanClock, timeLeft]);

  // win / lose sounds when the result box opens
  useEffect(() => {
    if (!result || !soundRef.current || !audioRef.current) return;
    const a = audioRef.current;
    if (result.over) {
      if (result.matchWinner === "you") winFanfare(a);
      else if (result.matchWinner === "bot") loseTone(a);
    } else if (result.winner === "you") boardChime(a);
  }, [result]);

  /* Esc cancels a shot that is being aimed */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const g = gameRef.current;
      if (!g.aim || g.aim.bot) return;
      g.aim = null;
      if (onlineMatchIdRef.current) queueLiveStrikerPosition(g.striker.x, true, null);
      powerRef.current = 0;
      sync({ power: 0 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sync]);

  /* main loop */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let board: HTMLCanvasElement | null = null;
    let bakedAt = 0;

    /* fit the board into whatever space the canvas has */
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const k = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * k);
      canvas.height = Math.round(rect.height * k);
      const unitsW = SIZE + MARGIN_X * 2;
      const unitsH = SIZE + MARGIN_TOP + MARGIN_BOTTOM;
      const s = Math.min(rect.width / unitsW, rect.height / unitsH);
      viewRef.current = {
        s,
        k,
        ox: (rect.width - SIZE * s) / 2,
        oy: (rect.height - unitsH * s) / 2 + MARGIN_TOP * s,
      };
      if (!board || Math.abs(bakedAt - s * k) > 0.005) {
        bakedAt = s * k;
        board = bakeBoard(bakedAt);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const FIXED = 1000 / 60;

    const update = (now: number) => {
      const g = gameRef.current;
      for (const sink of g.sinks) sink.t += 0.06;
      if (g.sinks.length) g.sinks = g.sinks.filter((sink) => sink.t < 1);
      if (!g.shooting && typeof g.remoteStrikerTargetX === "number") {
        const distance = g.remoteStrikerTargetX - g.striker.x;
        if (Math.abs(distance) < 0.35) {
          g.striker.x = g.remoteStrikerTargetX;
          g.remoteStrikerTargetX = undefined;
        } else {
          g.striker.x += distance * 0.34;
        }
        if (sliderRef.current && g.match?.turn === "bot") {
          sliderRef.current.value = String(Math.round(g.striker.x));
        }
      }
      // the opponent's live aim (arrow, dotted path, pull zone), smoothed between the 160ms polls
      if (onlineMatchIdRef.current) {
        if (!g.shooting && g.match?.turn === "bot" && g.remoteAimTarget) {
          const target = g.remoteAimTarget;
          const cur = g.remoteAimCur ?? { ox: 0, oy: 0 };
          cur.ox += (target.ox - cur.ox) * 0.4;
          cur.oy += (target.oy - cur.oy) * 0.4;
          g.remoteAimCur = cur;
          g.aim = { sx: g.striker.x, sy: g.striker.y, px: g.striker.x + cur.ox, py: g.striker.y + cur.oy, bot: true, remote: true };
        } else if (g.aim?.remote) {
          g.aim = null;
          g.remoteAimCur = undefined;
        }
        // our own aim: keep telling the opponent while the finger is held still
        if (g.aim && !g.aim.bot && !g.shooting && Date.now() - lastAimSentRef.current > 1000) {
          queueLiveStrikerPosition(g.striker.x, false, { ox: g.aim.px - g.aim.sx, oy: g.aim.py - g.aim.sy });
        }
      }
      if (!g.shooting) return;
      if (g.pending) {
        g.striker.vx = g.pending.vx;
        g.striker.vy = g.pending.vy;
        if (soundRef.current && audioRef.current) playSound(audioRef.current, "flick", g.pending.power * MAX_SPEED, g.striker.x);
        g.pending = null;
      }
      stepPhysics(g);
      if (g.hits?.length) {
        if (soundRef.current && audioRef.current) playHits(audioRef.current, g.hits);
        g.hits.length = 0;
      }
      if (!anyMoving(g)) {
        // shot finished
        g.shooting = false;
        if (g.replay) {
          // the opponent's shot has come to rest here: the shooter's saved result arrives next and replaces this board
          g.replay = false;
          g.events = [];
          g.message = "Opponent's turn.";
          g.messageBn = "প্রতিপক্ষের পালা।";
          sync();
          return;
        }
        if (g.match) {
          finishRef.current(g);
          return;
        }
        const gained = g.events.filter((e) => e !== "foul");
        const foul = g.events.includes("foul");
        const pts = gained.reduce((s, k) => s + POINTS[k as keyof typeof POINTS], 0);
        const x = placeStriker(g, g.striker.alive ? g.striker.x : SIZE / 2, BASE_Y);
        const left = countLeft(g);
        if (left.white + left.black + left.queen === 0) {
          g.message = `Board cleared! Final score ${g.score} in ${g.shots} shots.`;
        } else if (foul && gained.length) {
          g.message = `Striker pocketed (-${FOUL_PENALTY}), but you also scored ${pts}.`;
        } else if (foul) {
          g.message = `Foul! Striker pocketed (-${FOUL_PENALTY}).`;
        } else if (gained.length) {
          g.message = `Nice! +${pts} points.`;
        } else {
          g.message = "No coin pocketed. Try again.";
        }
        g.events = [];
        sync({ strikerX: x });
      }
    };

    const frame = (now: number) => {
      acc += Math.min(now - last, 100);
      last = now;
      while (acc >= FIXED) {
        update(now);
        acc -= FIXED;
      }
      if (board) drawGame(ctx, gameRef.current, board, viewRef.current, powerRef.current, now, strikerRef.current);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [sync]);

  /* phone held sideways: bring the board into view once so the whole game fits the screen */
  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 600px) and (pointer: coarse)");
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      if (!mq.matches) return;
      clearTimeout(t);
      t = setTimeout(() => roomRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
    };
    go();
    mq.addEventListener("change", go);
    return () => {
      clearTimeout(t);
      mq.removeEventListener("change", go);
    };
  }, []);

  /* full screen */
  useEffect(() => {
    setCanFull(!!document.fullscreenEnabled);
    const onChange = () => setIsFull(document.fullscreenElement === roomRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void roomRef.current?.requestFullscreen?.();
  };

  /* pointer: pull back anywhere, release to shoot */
  const toBoard = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const view = viewRef.current;
    return {
      x: (e.clientX - rect.left - view.ox) / view.s,
      y: (e.clientY - rect.top - view.oy) / view.s,
    };
  };
  const nearStriker = (g: Game, p: { x: number; y: number }) =>
    g.striker.alive &&
    Math.hypot(p.x - g.striker.x, p.y - g.striker.y) <= Math.max(HAND_NEAR, HAND_NEAR_MIN_PX / Math.max(viewRef.current.s, 0.1));
  const setCursor = (el: HTMLCanvasElement, cursor: string) => {
    el.style.cursor = cursor;
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!humanCanShoot(g)) return;
    const p = toBoard(e);
    if (!nearStriker(g, p)) return; // the hand only grabs the striker
    e.currentTarget.setPointerCapture(e.pointerId);
    unlockAudio();
    g.aim = { sx: p.x, sy: p.y, px: p.x, py: p.y };
    if (onlineMatchIdRef.current) queueLiveStrikerPosition(g.striker.x, true, { ox: 0, oy: 0 }); // the opponent sees the pull zone at once
    setCursor(e.currentTarget, "grabbing");
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (g.aim?.bot) return;
    const p = toBoard(e);
    if (!g.aim) {
      // hovering: show the open hand + grab cursor when the pointer is over the striker
      if (!humanCanShoot(g)) {
        setCursor(e.currentTarget, "default");
        return;
      }
      const near = nearStriker(g, p);
      setCursor(e.currentTarget, near ? "grab" : "default");
      return;
    }
    if (g.shooting) return;
    g.aim.px = p.x;
    g.aim.py = p.y;
    if (onlineMatchIdRef.current) queueLiveStrikerPosition(g.striker.x, false, { ox: p.x - g.aim.sx, oy: p.y - g.aim.sy });
    const drag = Math.hypot(g.aim.sx - p.x, g.aim.sy - p.y);
    const power = drag < CANCEL_DRAG ? 0 : Math.min(drag, MAX_DRAG) / MAX_DRAG;
    powerRef.current = power;
    // the stretch sound while pulling the striker back
    if (soundRef.current && audioRef.current) pullMove(audioRef.current, power);
    setUi((prev) => (Math.abs(prev.power - power) > 0.01 ? { ...prev, power } : prev));
  };
  const onLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (g.aim) return;
    setCursor(e.currentTarget, "default");
  };
  /** the player changed their mind: drop the striker, nothing is shot */
  const cancelAim = (canvas?: HTMLCanvasElement | null) => {
    const g = gameRef.current;
    if (!g.aim || g.aim.bot) return;
    g.aim = null;
    if (onlineMatchIdRef.current) queueLiveStrikerPosition(g.striker.x, true, null); // the opponent's arrow disappears
    powerRef.current = 0;
    if (audioRef.current) pullStop(audioRef.current);
    if (canvas) setCursor(canvas, "default");
    sync({ power: 0 });
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    const aim = g.aim;
    if (!aim || aim.bot) return;
    g.aim = null;
    if (g.shooting) return;
    const dx = aim.sx - aim.px;
    const dy = aim.sy - aim.py;
    const drag = Math.hypot(dx, dy);
    powerRef.current = 0;
    if (audioRef.current) pullStop(audioRef.current);
    if (onlineMatchIdRef.current && drag < CANCEL_DRAG) queueLiveStrikerPosition(g.striker.x, true, null); // cancelled: hide the arrow on the other board
    const stillNear = nearStriker(g, toBoard(e));
    if (drag < CANCEL_DRAG) {
      setCursor(e.currentTarget, stillNear ? "grab" : "default");
      sync({ power: 0 });
      return;
    }
    const power = Math.min(drag, MAX_DRAG) / MAX_DRAG;
    if (soundRef.current && audioRef.current) pullRelease(audioRef.current, power); // the string springs back
    humanX.current = g.striker.x;
    const boost = strikerRef.current.speed;
    const sp = strikerRef.current;
    const m = g.match;
    let good: Kind[] = ["white", "black", "queen"]; // practice: every coin counts
    if (m) {
      const own = m.color.you;
      good = [own];
      if (m.queen === "board" && m.scored.you > 0) good.push("queen");
      // the last own coin must not go in while the queen is still on the board
      if (m.queen === "board" && g.coins.filter((c) => c.alive && c.kind === own).length === 1) good = good.filter((k) => k !== own);
    }
    // first shot with a paid striker in this match: one of its free matches is used
    if (m && !onlineMatchIdRef.current && sp.price > 0 && !wallet.unlimited.includes(sp.id) && !wallet.matchStrikers.includes(sp.id)) wallet.markStriker(sp.id);
    g.pocketBonus = sp.pocket;
    g.bonusKinds = good;
    const shot = assistShot({
      coins: g.coins,
      striker: g.striker,
      vx: (dx / drag) * power * MAX_SPEED * boost,
      vy: (dy / drag) * power * MAX_SPEED * boost,
      maxDeg: sp.assist,
      pocketBonus: sp.pocket,
      good,
    });
    g.pending = { ...shot, power };
    g.shooting = true;
    g.shots += 1;
    g.events = [];
    g.message = "Shot fired...";
    g.messageBn = null;
    if (onlineMatchIdRef.current) sendShotStart(g, shot, power); // the opponent watches this shot live
    setCursor(e.currentTarget, "default");
    sync({ power: 0 });
  };

  const onSlider = (value: number) => {
    const g = gameRef.current;
    if (!humanCanShoot(g)) return;
    const x = placeStriker(g, value, BASE_Y);
    humanX.current = x;
    queueLiveStrikerPosition(x);
    // the striker rubbing on the board: a friction sound that follows how fast the slider moves
    if (soundRef.current && audioRef.current) slideMove(audioRef.current, x);
    // no setState here: re-rendering the whole page on every finger move is what made the slider lag on phones
    if (sliderRef.current && Math.round(x) !== value) sliderRef.current.value = String(Math.round(x));
  };

  const match = ui.match;
  const powerPct = Math.round(ui.power * 100);
  const sliderOff = ui.shooting || ui.botBusy || !ui.live || (!!match && match.turn !== "you");
  const message = locale !== "en" && ui.messageBn ? nameInText(ui.messageBn, opp, "bn") : null;

  const chip =
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] px-3.5 py-2.5 text-[14px] font-semibold text-[color:var(--t-ink)] transition-colors hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]";
  const gold =
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[color:var(--t-accent)] px-4 py-3 text-[15px] font-bold text-white shadow-[0_8px_18px_-10px_rgba(0,0,0,0.5)] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-ink)]";
  const pieceName = (p: "white" | "black") => (p === "white" ? tr("White", "সাদা") : tr("Black", "কালো"));

  const coins = (n: number) => n.toLocaleString(locale === "en" ? "en-US" : "bn-BD");
  const balanceText = wallet.balance === null ? "…" : `৳${coins(wallet.balance)}`;
  const walletProblem =
    wallet.error === "login"
      ? tr("Log in to play matches.", "ম্যাচ খেলতে লগইন করুন।")
      : wallet.error === "striker"
        ? tr("This striker has no free matches left. Classic is always free.", "এই স্ট্রাইকারের ফ্রি ম্যাচ শেষ। ক্লাসিক সবসময় ফ্রি।")
        : wallet.botMatch
        ? tr(`Your last match was left unfinished and cannot be resumed. Close it to start a new one (the ${coins(ENTRY_FEE)} entry fee is not returned).`, `আপনার আগের ম্যাচটি অসম্পূর্ণ রয়ে গেছে, এটিতে আর ফেরা যাবে না। নতুন ম্যাচ খেলতে এটি বন্ধ করুন (${coins(ENTRY_FEE)} এন্ট্রি ফি ফেরত হবে না)।`)
        : wallet.error === "active" || wallet.activeMatch
        ? tr("You already have a match in progress. Return to it before starting another.", "আপনার একটি ম্যাচ চলছে। নতুন ম্যাচ শুরুর আগে চলমান ম্যাচে ফিরে যান।")
        : wallet.error === "coins" || (wallet.balance !== null && wallet.balance < ENTRY_FEE && screen === "menu")
          ? tr("Not enough game coins. A free refill arrives once a day; practice is always free.", "পর্যাপ্ত গেম কয়েন নেই। দিনে একবার ফ্রি রিফিল পাবেন; প্র্যাকটিস সবসময় ফ্রি।")
          : wallet.error === "server"
          ? tr("Could not reach your balance. Try again.", "ব্যালেন্স আনা যায়নি। আবার চেষ্টা করুন।")
          : "";

  inMatchRef.current = screen === "finding" || screen === "versus" || (screen === "play" && !!match);

  const overlayBox = "w-full max-w-[430px] rounded-3xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] p-5 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] sm:p-6";

  return (
    <div
      ref={roomRef}
      className="carrom-room relative flex w-full flex-col overflow-hidden rounded-3xl border border-[color:var(--t-line-2)] text-[color:var(--t-ink)] shadow-[0_18px_44px_-30px_rgba(0,0,0,0.45)] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(250px,300px)]"
    >
      {onlineError && screen === "menu" ? (
        <div role="alert" className="absolute left-1/2 top-3 z-40 w-[min(92%,420px)] -translate-x-1/2 rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] px-4 py-3 text-center text-[13px] font-semibold text-[color:var(--t-accent)] shadow-lg">
          {onlineErrorText}
          <button type="button" className="ml-2 underline" onClick={() => setOnlineError(null)}>{tr("Dismiss", "বন্ধ করুন")}</button>
        </div>
      ) : null}
      {/* another player is asking for a match */}
      {lobby.incoming && !inMatchRef.current ? (
        <div role="alertdialog" className="absolute left-1/2 top-3 z-40 w-[min(92%,360px)] -translate-x-1/2 rounded-2xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] p-4 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
          <p className="text-[15px] font-bold">{tr(`${lobby.incoming.name} challenged you!`, `${lobby.incoming.name} আপনাকে চ্যালেঞ্জ দিয়েছে!`)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className={gold} onClick={() => void lobby.respond(lobby.incoming!.id, true)}>{tr("Accept", "রাজি")}</button>
            <button type="button" className={chip} onClick={() => void lobby.respond(lobby.incoming!.id, false)}>{tr("Decline", "না")}</button>
          </div>
          <p className="mt-2 text-[12px] text-[color:var(--t-muted)]">{tr(`Each player pays ${coins(ENTRY_FEE)} game coins. The winner receives ${coins(POT)}; a draw returns both fees. Leaving is a forfeit. If one player is offline for 90 seconds, the other wins; if both are offline, both fees are returned.`, `দুজনের কাছ থেকে ${coins(ENTRY_FEE)} গেম কয়েন করে কাটা হবে। বিজয়ী ${coins(POT)} পাবে; ড্র হলে দুজনের ফি ফেরত যাবে। ম্যাচ ছেড়ে দিলে হার হিসেবে গণ্য হবে। একজন ৯০ সেকেন্ড সংযোগ বিচ্ছিন্ন থাকলে অন্যজন জিতবেন; দুজনই বিচ্ছিন্ন হলে দুজনের ফি ফেরত যাবে।`)}</p>
        </div>
      ) : null}
      {leaveConfirm && !onlineMatchId && screen !== "menu" && !ui.match?.over ? (
        <div role="alertdialog" aria-modal="true" className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className={`${overlayBox} carrom-pop`}>
            <h2 className="text-xl font-extrabold">{tr("Leave this match?", "ম্যাচ ছেড়ে যাবেন?")}</h2>
            <p className="mt-2 text-sm leading-6 text-[color:var(--t-muted)]">{tr("Leaving now counts as a loss. Your 10,000-coin entry fee will not be returned.", "এখন ম্যাচ ছেড়ে গেলে হার হিসেবে গণ্য হবে। আপনার ১০,০০০ গেম কয়েনের এন্ট্রি ফি ফেরত দেওয়া হবে না।")}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className={chip} onClick={() => setLeaveConfirm(false)}>{tr("Continue playing", "খেলা চালিয়ে যান")}</button>
              <button type="button" className={gold} onClick={() => { void wallet.abandon(); toMenu(); }}>{tr("Leave the match", "ছেড়ে দিন")}</button>
            </div>
          </div>
        </div>
      ) : null}
      {leaveConfirm && onlineMatchId && screen === "play" && !result ? (
        <div role="alertdialog" aria-modal="true" className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className={`${overlayBox} carrom-pop`}>
            <h2 className="text-xl font-extrabold">{tr("Leave this match?", "ম্যাচ ছেড়ে যাবেন?")}</h2>
            <p className="mt-2 text-sm leading-6 text-[color:var(--t-muted)]">{tr("Leaving now counts as a forfeit. Your opponent will win the 20,000-coin prize, and your 10,000-coin entry fee will not be returned.", "এখন ম্যাচ ছেড়ে গেলে আপনি হেরে যাবেন। প্রতিপক্ষ ২০,০০০ গেম কয়েন পাবে এবং আপনার ১০,০০০ গেম কয়েনের এন্ট্রি ফি ফেরত দেওয়া হবে না।")}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className={chip} onClick={() => setLeaveConfirm(false)}>{tr("Continue playing", "খেলা চালিয়ে যান")}</button>
              <button type="button" className={gold} onClick={() => void leaveOnlineMatch()}>{tr("Leave and forfeit", "ছেড়ে দিন")}</button>
            </div>
          </div>
        </div>
      ) : null}
      <style>{`
        .carrom-room { background: var(--t-bg-2); }
        @media (min-width: 1024px) {
          .carrom-room { height: max(520px, calc((100vh - 64px * var(--nav-s, 1)) / var(--nav-s, 1) - 16px)); }
        }
        .carrom-room:fullscreen { border-radius: 0; border: 0; overflow: auto; }
        /* short landscape screens (phones held sideways): 3 columns that fit the screen height */
        @media (orientation: landscape) and (max-height: 600px) {
          .carrom-room.carrom-room {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(170px, 250px);
            grid-template-rows: minmax(0, 1fr);
            height: max(280px, calc(100dvh - 8px));
            border-radius: 18px;
          }
          .carrom-room.carrom-room:fullscreen { height: 100dvh; border-radius: 0; }
          .carrom-room .carrom-center { order: 1; height: 100%; }
          .carrom-room .carrom-board-wrap { aspect-ratio: auto; flex: 1 1 0%; }
          .carrom-room .carrom-controls { margin-top: 0; }
          .carrom-room .carrom-right { order: 2; overflow-y: auto; padding: 10px; gap: 8px; -webkit-overflow-scrolling: touch; }
        }
        .carrom-range { -webkit-appearance: none; appearance: none; width: 100%; height: 32px; background: transparent; cursor: pointer;
          touch-action: none; margin: -8px 0; display: block; }
        .carrom-range::-webkit-slider-runnable-track { height: 8px; border-radius: 99px; background: var(--t-line-2); }
        .carrom-range::-moz-range-track { height: 8px; border-radius: 99px; background: var(--t-line-2); }
        .carrom-range::-webkit-slider-thumb { -webkit-appearance: none; width: 28px; height: 28px; margin-top: -10px; border-radius: 50%; border: 3px solid var(--t-accent);
          background: radial-gradient(circle, var(--t-accent) 0 32%, var(--t-card) 36%); box-shadow: 0 3px 8px rgba(0,0,0,.5); }
        .carrom-range::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; border: 3px solid var(--t-accent);
          background: radial-gradient(circle, var(--t-accent) 0 32%, var(--t-card) 36%); box-shadow: 0 3px 8px rgba(0,0,0,.5); }
        .carrom-range:disabled { opacity: .45; cursor: not-allowed; }
        @keyframes carrom-pop { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
        .carrom-pop { animation: carrom-pop .28s ease-out both; }
        @keyframes carrom-pulse { 0%,100% { opacity: .45; } 50% { opacity: 1; } }
        .carrom-dot { animation: carrom-pulse 1s ease-in-out infinite; }
        @keyframes carrom-alarm { 0%,100% { box-shadow: inset 0 0 0 0 rgba(229,56,74,0); } 50% { box-shadow: inset 0 0 46px 10px rgba(229,56,74,.6); } }
        .carrom-alarm { animation: carrom-alarm .5s ease-in-out infinite; }
        @keyframes carrom-prize { 0% { transform: scale(.55); opacity: 0; } 60% { transform: scale(1.1); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        .carrom-prize { animation: carrom-prize .7s cubic-bezier(.2,1.2,.3,1) .35s both; }
        @keyframes carrom-bounce { 0%,100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-9px) rotate(4deg); } }
        .carrom-bounce { animation: carrom-bounce 1.1s ease-in-out infinite; }
        @keyframes carrom-shine-text { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
        .carrom-congrats { background: linear-gradient(90deg, #C99A45, #FFE39A, #C99A45); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: carrom-shine-text 2.4s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .carrom-alarm, .carrom-bounce, .carrom-congrats { animation: none; } }
      `}</style>

      {/* match start: finding an opponent -> VS cards -> entry fee coins fly into the prize pot */}
      {screen === "finding" || screen === "versus" ? (
        <CarromVersus
          phase={screen}
          you={me}
          toss={toss}
          locale={locale}
          tr={tr}
          matchTarget={MATCH_TARGET}
          opp={opp}
          onSkip={() => startMatch(toss)}
        />
      ) : null}

      {/* Board + striker position / power bar underneath */}
      <div className="carrom-center relative z-10 order-1 flex min-h-0 w-full flex-col lg:order-1 lg:h-full">
        {screen === "play" && match ? (
          <CarromHud
            opp={opp}
            you={me}
            turn={match.turn}
            colors={match.color}
            pocketed={{
              you: 9 - (match.color.you === "white" ? ui.white : ui.black),
              bot: 9 - (match.color.bot === "white" ? ui.white : ui.black),
            }}
            totals={match.totals}
            target={MATCH_TARGET}
            locale={locale}
            tr={tr}
            queen={match.queen === "board" ? null : { by: match.queenBy, covered: match.queen === "covered" }}
          />
        ) : null}
        <div className="carrom-board-wrap relative aspect-[628/700] min-h-0 w-full lg:aspect-auto lg:flex-1">
          <canvas
            ref={canvasRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={(e) => cancelAim(e.currentTarget)}
            onContextMenu={(e) => {
              e.preventDefault();
              cancelAim(e.currentTarget);
            }}
            onPointerLeave={onLeave}
            className="absolute inset-0 block h-full w-full select-none"
            style={{ touchAction: "none" }}
            aria-label="Carrom board"
          />

          {/* last seconds of the shot clock: the board edge pulses red */}
          {humanClock && timeLeft <= TURN_WARN && timeLeft > 0 ? <div aria-hidden className="carrom-alarm pointer-events-none absolute inset-0 z-[5] rounded-3xl" /> : null}

          {onlineError && screen === "play" ? (
            <div role="status" className="absolute bottom-3 left-3 right-3 z-20 mx-auto max-w-[560px] rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)]/95 px-3 py-2 text-center text-[12px] font-semibold text-[color:var(--t-accent)] shadow-lg">
              {onlineErrorText}
            </div>
          ) : null}

          {/* whose turn is it */}
          {screen === "play" && match && !result ? (
            <div className="pointer-events-none absolute left-1/2 top-1.5 z-10 -translate-x-1/2">
              <div
                className={`carrom-pop flex items-center gap-2 rounded-full border px-4 py-1.5 text-[13.5px] font-bold shadow-[0_6px_16px_-6px_rgba(0,0,0,0.8)] backdrop-blur ${
                  match.turn === "you" ? "border-white/40 bg-[color:var(--t-accent)] text-white" : "border-white/30 bg-[color:var(--t-ink)] text-white"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${match.turn === "you" ? "bg-white" : "carrom-dot bg-[#F2B93B]"}`} />
                {match.turn === "you" ? tr("Your turn", "আপনার পালা") : ui.botBusy && !ui.shooting ? tr(`${oppEn} is thinking…`, `${oppBn} ভাবছে…`) : tr(`${oppEn}'s turn`, `${oppBnOf} পালা`)}
                <span className="text-[12px] font-semibold opacity-70">· {pieceName(match.color[match.turn])}</span>
                {match.turn === "you" && !banner && !ui.shooting ? (
                  <span
                    className={`ml-0.5 inline-flex min-w-[46px] items-center justify-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-extrabold tabular-nums ${
                      timeLeft <= TURN_WARN ? "carrom-dot scale-110 bg-white text-[#C21F2B] ring-2 ring-[#FF3B4E]" : "bg-black/25 text-white"
                    }`}
                    role="timer"
                    aria-label={tr("Time left to shoot", "শট নেওয়ার বাকি সময়")}
                  >
                    <Clock size={13} />0:{String(timeLeft).padStart(2, "0")}
                  </span>
                ) : null}
              </div>
              {match.turn === "you" && !banner && !ui.shooting ? (
                <div className="mx-3 mt-1 h-1 overflow-hidden rounded-full bg-black/25">
                  <div
                    className="h-full rounded-full transition-[width] duration-1000 ease-linear"
                    style={{ width: `${(timeLeft / TURN_SECONDS) * 100}%`, background: timeLeft <= TURN_WARN ? "#E5384A" : "#F2B93B" }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {screen === "play" && match && banner ? <CarromStartBanner first={banner} color={match.color[banner]} tr={tr} opp={opp} /> : null}

          {/* start menu (the finding / VS screens are a full-room overlay, see CarromVersus) */}
          {screen === "menu" ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[color:var(--t-ink)]/45 p-3 backdrop-blur-[3px] overflow-y-auto">
              {screen === "menu" ? (
                <div className="m-auto flex w-full flex-col-reverse items-center gap-3 md:flex-row md:items-center md:justify-center">
                <CarromChallengeList
                  yourName={me.name}
                  disabled={wallet.balance === null || wallet.balance < ENTRY_FEE || wallet.activeMatch}
                  tr={tr}
                  onAccept={startChallenge}
                  lobby={lobby}
                />
                <div className={`${overlayBox} carrom-pop`}>
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b max-sm:hidden from-[#F6DFA4] to-[#C99A45] text-[#2B1707]">
                    <Trophy size={30} />
                  </div>
                  <h2 className="text-2xl font-extrabold text-[color:var(--t-ink)]">{HIDE_BOT_IDENTITY ? tr("Play online", "অনলাইনে খেলুন") : tr("Play vs Bot", "বটের সাথে খেলুন")}</h2>
                  <p className="mx-auto mt-2 max-w-[320px] text-[14px] leading-6 text-[color:var(--t-muted)]">
                    {HIDE_BOT_IDENTITY
                      ? tr(
                          "Find an online player and play a match. Real carrom rules: you keep the turn while you pocket your own coins.",
                          "অনলাইনে একজন খেলোয়াড় খুঁজে নিয়ে ম্যাচ খেলুন। আসল ক্যারামের নিয়ম: নিজের গুটি পকেট করলে আবার খেলার সুযোগ পাবেন।",
                        )
                      : tr(
                          "A pro bot with perfect aim. Real carrom rules: you keep the turn while you pocket your own coins.",
                          "নিখুঁত নিশানার একজন প্রো বট। আসল ক্যারামের নিয়ম: নিজের গুটি পকেট করলে আবার খেলার সুযোগ পাবেন।",
                        )}
                  </p>
                  <dl className="mt-4 grid grid-cols-3 divide-x divide-[color:var(--t-line)] rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] py-2.5">
                    {[
                      [tr("Balance", "ব্যালেন্স"), balanceText],
                      [tr("Entry fee", "এন্ট্রি ফি"), `৳${coins(ENTRY_FEE)}`],
                      [tr("Prize", "পুরস্কার"), `৳${coins(POT)}`],
                    ].map(([label, value]) => (
                      <div key={label} className="px-1">
                        <dt className="text-[12px] text-[color:var(--t-muted)]">{label}</dt>
                        <dd className="text-[17px] font-extrabold tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {walletProblem ? <p role="alert" className="mt-2 text-[13px] font-semibold text-[color:var(--t-accent)]">{walletProblem}</p> : null}
                  {wallet.botMatch ? (
                    <button type="button" onClick={() => void wallet.abandon()} className={`${chip} mt-2 w-full`}>
                      {tr("Close the old match", "আগের ম্যাচ বন্ধ করুন")}
                    </button>
                  ) : null}
                  <p className="mt-2 text-[11.5px] leading-5 text-[color:var(--t-muted)]">{tr("Game coins only. They are not real money and cannot be withdrawn.", "শুধু গেম কয়েন। এগুলো আসল টাকা নয় এবং উত্তোলন করা যায় না।")}</p>
                  <div className="mt-4 flex flex-col gap-2.5">
                    <button type="button" onClick={startFinding} disabled={wallet.balance === null || wallet.balance < ENTRY_FEE || wallet.activeMatch} className={gold}>
                      {tr("Start match", "ম্যাচ শুরু করুন")}
                    </button>
                    <button type="button" onClick={startPractice} className={chip}>
                      {tr("Solo practice", "একা প্র্যাকটিস")}
                    </button>
                  </div>
                </div>
                </div>
              ) : null}

            </div>
          ) : null}

          {/* board / game result */}
          {screen === "play" && match && result ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[color:var(--t-ink)]/45 p-3 backdrop-blur-[2px]">
              {result.over && result.matchWinner === "you" ? <CarromConfetti count={110} big /> : !result.over && result.winner === "you" ? <CarromConfetti count={32} /> : null}
              <div className={`${overlayBox} carrom-pop relative z-10`}>
                <div
                  className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${result.over && result.matchWinner === "you" ? "carrom-bounce " : ""}${
                    (result.over ? result.matchWinner : result.winner) === "you"
                      ? "bg-gradient-to-b from-[#F6DFA4] to-[#C99A45] text-[#2B1707]"
                      : "bg-[color:var(--t-card-3)] text-[color:var(--t-ink)]"
                  }`}
                >
                  {(result.over ? result.matchWinner : result.winner) === "bot" && !opp ? <Bot size={30} /> : <Trophy size={30} />}
                </div>
                {result.over && result.matchWinner === "you" ? (
                  <p className="carrom-congrats text-[34px] font-black leading-tight">{tr("Congratulations!", "অভিনন্দন!")}</p>
                ) : null}
                <h2 className="text-2xl font-extrabold text-[color:var(--t-ink)]">
                  {result.over
                    ? result.matchWinner === "you"
                      ? tr("You won the game! 🎉", "আপনি ম্যাচ জিতলেন! 🎉")
                      : result.matchWinner === "bot"
                        ? tr(`${oppEn} won the game`, `${oppBn} ম্যাচ জিতেছে`)
                        : tr("The game is a draw", "ম্যাচ ড্র হয়েছে")
                    : result.winner === "you"
                      ? tr("You won the board!", "আপনি বোর্ড জিতলেন!")
                      : tr(`${oppEn} won the board`, `${oppBn} বোর্ড জিতেছে`)}
                </h2>
                <p className="mx-auto mt-2 max-w-[330px] text-[14px] leading-6 text-[color:var(--t-muted)]">{locale === "en" ? result.reason.en : result.reason.bn}</p>
                <p className="mt-1 text-[13.5px] font-semibold text-[color:var(--t-ink)]">
                  {result.points > 0
                    ? tr(`${result.winner === "you" ? "You" : oppEn} scored +${result.points} this board.`, `${result.winner === "you" ? "আপনি" : oppBn} এই বোর্ডে +${result.points} পয়েন্ট পেয়েছে।`)
                    : result.penalty > 0
                      ? tr(`${result.penalised === "you" ? "You lose" : `${oppEn} loses`} ${result.penalty} points.`, `${result.penalised === "you" ? "আপনার" : oppBnOf} ${result.penalty} পয়েন্ট কাটা গেল।`)
                      : ""}
                </p>
                {result.over && onlineMatchId ? (
                  <div className="mt-3 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-3 py-2.5 text-[13px] font-semibold text-[color:var(--t-muted)]">
                    {result.matchWinner === "you"
                      ? tr(`You received ${coins(POT)} game coins!`, `আপনি ${coins(POT)} গেম কয়েন পেয়েছেন!`)
                      : result.matchWinner === "bot"
                        ? tr(`You lost the ${coins(ENTRY_FEE)} game-coin entry fee.`, `আপনার ${coins(ENTRY_FEE)} গেম কয়েনের এন্ট্রি ফি কাটা গেছে।`)
                        : tr("Draw: both entry fees were returned.", "ড্র: দুজনের এন্ট্রি ফি ফেরত দেওয়া হয়েছে।")}
                    <span className="mt-1 block">{tr("Game coins have no cash value and cannot be withdrawn.", "গেম কয়েনের কোনো নগদ মূল্য নেই এবং এগুলো উত্তোলন করা যায় না।")}</span>
                  </div>
                ) : result.over ? (
                  <div
                    className={`mt-3 rounded-xl px-3 py-2.5 ${
                      result.matchWinner === "you"
                        ? "carrom-prize bg-gradient-to-b from-[#FFF3C4] to-[#F6DFA4] text-[#4A2F00]"
                        : "border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink)]"
                    }`}
                  >
                    <p className="text-[19px] font-extrabold tabular-nums">
                      {result.matchWinner === "you"
                        ? tr(`+৳${coins(POT)} won!`, `+৳${coins(POT)} জিতেছেন!`)
                        : result.matchWinner === "bot"
                          ? tr(`-৳${coins(ENTRY_FEE)} entry fee lost`, `-৳${coins(ENTRY_FEE)} এন্ট্রি ফি গেছে`)
                          : tr(`Entry fee ৳${coins(ENTRY_FEE)} returned`, `এন্ট্রি ফি ৳${coins(ENTRY_FEE)} ফেরত পেয়েছেন`)}
                    </p>
                    <p className="text-[12.5px] font-semibold opacity-80">
                      {tr("Your balance", "আপনার ব্যালেন্স")}: {balanceText}
                    </p>
                  </div>
                ) : null}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {(["you", "bot"] as Side[]).map((s) => (
                    <div key={s} className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-3 py-2.5">
                      <p className="text-[12.5px] text-[color:var(--t-muted)]">{s === "you" ? tr("You", "আপনি") : tr(oppEn, oppBn)}</p>
                      <p className="text-3xl font-extrabold tabular-nums text-[color:var(--t-ink)]">{result.totals[s]}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-col gap-2.5">
                  {result.over ? (
                    onlineMatchId ? (
                      <button type="button" onClick={toMenu} className={gold}>
                        {tr("Main menu", "মেনুতে ফিরুন")}
                      </button>
                    ) : (
                      <>
                        <button type="button" onClick={startFinding} className={gold}>
                          {tr("Play again", "আবার খেলুন")}
                        </button>
                        <button type="button" onClick={toMenu} className={chip}>
                          {tr("Main menu", "মেনুতে ফিরুন")}
                        </button>
                      </>
                    )
                  ) : (
                    <button type="button" onClick={nextBoard} className={gold}>
                      {tr("Next board", "পরের বোর্ড")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* phone / tablet: pull the controls up into the empty strip under the board (not while a menu or result covers it) */}
        <div className={`carrom-controls relative z-10 mx-auto w-full max-w-[720px] shrink-0 px-3 pb-3 pt-1 lg:mt-0 lg:px-4`}>
          <div className="grid grid-cols-1 gap-x-8 gap-y-3 rounded-2xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] px-4 py-3 sm:grid-cols-2 sm:items-center">
            <div>
              <p className="mb-2 text-[14px] font-bold">
                <DT>{"Striker position"}</DT>
              </p>
              <input
                type="range"
                min={BASE_MIN}
                max={BASE_MAX}
                step={1}
                ref={sliderRef}
                defaultValue={Math.round(SIZE / 2)}
                disabled={sliderOff}
                onChange={(e) => onSlider(Number(e.target.value))}
                onPointerDown={unlockAudio}
                onPointerUp={() => queueLiveStrikerPosition(gameRef.current.striker.x, true)}
                className="carrom-range"
                aria-label="Striker position"
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between text-[14px] font-semibold">
                <span>
                  <DT>{"Power"}</DT>
                </span>
                <span className="tabular-nums">{powerPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[color:var(--t-line)]">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${powerPct}%`,
                    background: powerPct > 75 ? "var(--t-accent-darker)" : powerPct > 40 ? "var(--t-accent)" : "#F2B93B",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Side panel: only what is needed while playing */}
      <aside className="carrom-right relative z-10 order-2 flex min-h-0 flex-col gap-3 border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] p-4 lg:overflow-y-auto lg:border-l">
        <div className="flex shrink-0 items-center gap-2">
          <h1 className="mr-auto text-2xl font-extrabold text-[color:var(--t-ink)]">{tr("Gutibaaz", "গুটিবাজ")}</h1>
          <button type="button" onClick={toggleSound} className={chip} aria-pressed={sound} aria-label={tr("Sound", "শব্দ")} title={tr("Sound", "শব্দ")}>
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button type="button" onClick={toggleFull} className={`${chip} ${canFull ? "" : "hidden lg:inline-flex"}`} aria-label={tr("Full screen", "ফুল স্ক্রিন")} title={tr("Full screen", "ফুল স্ক্রিন")}>
            {isFull ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>

        <div className={`flex shrink-0 items-center gap-3 rounded-2xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] px-3.5 py-3`}>
          <TakaStack width={66} className="shrink-0 drop-shadow-[0_3px_4px_rgba(0,0,0,0.25)]" />
          <span className="min-w-0 leading-tight">
            <span className="block text-[12.5px] text-[color:var(--t-muted)]">{tr("My game taka", "আমার গেম টাকা")}</span>
            <b className="block truncate text-[24px] font-extrabold tabular-nums text-[color:var(--t-ink)]">{balanceText}</b>
          </span>
        </div>

        {screen === "play" ? (
          <div role="status" aria-live="polite" className="shrink-0 text-[13.5px] font-medium leading-6 text-[color:var(--t-muted)]">
            {message ?? (opp && locale === "en" ? nameInText(ui.message, opp, "en") : <DT>{ui.message}</DT>)}
            {!match ? <b className="block text-[color:var(--t-ink)]">{tr(`Score ${ui.score}, shots ${ui.shots}`, `স্কোর ${ui.score}, শট ${ui.shots}`)}</b> : null}
          </div>
        ) : null}

        <div role="radiogroup" aria-label={tr("Choose your striker", "আপনার স্ট্রাইকার বেছে নিন")} className="flex shrink-0 flex-col gap-1.5">
          {STRIKERS.map((sp) => {
            const left = wallet.strikerUses[sp.id] ?? 0; // free matches left (paid strikers only)
            const open = wallet.unlimited.includes(sp.id); // unlocked by the admin: no limit
            const usable = canUseStriker(sp, owned);
            const picked = strikerId === sp.id;
            // any open striker can be picked, also during a match; only not while your own shot is moving
            const lockedNow = ui.shooting && (!match || match.turn === "you") && !picked;
            const more = Math.round((sp.speed - 1) * 100);
            const powers = sp.assist
              ? [
                  tr(`Power +${more}%`, `শক্তি +${more}%`),
                  tr(`Aim help ${sp.assist}°`, `নিশানা সহায়তা ${sp.assist}°`),
                  tr(`Wider pocket +${sp.pocket}`, `পকেট টান +${sp.pocket}`),
                ]
              : [tr("No extra power", "বাড়তি ক্ষমতা নেই")];
            return (
              <button
                key={sp.id}
                type="button"
                role="radio"
                aria-checked={picked}
                aria-disabled={!usable || lockedNow}
                onClick={() => { if (!lockedNow && usable) chooseStriker(sp, owned); }}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)] ${
                  picked ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:bg-[color:var(--t-hover)]"
                }`}
              >
                <span className={`shrink-0 ${usable && !lockedNow ? "" : "opacity-55"}`}>
                  <StrikerPreview skin={sp.skin} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-[14px] font-bold">
                    {tr(sp.name, sp.nameBn)}
                    <span className="flex items-center gap-1 text-[11.5px] font-medium text-[color:var(--t-muted)]">
                      {!usable ? <Lock size={11} /> : null}
                      {sp.price === 0
                        ? tr("Free", "ফ্রি")
                        : !usable
                          ? `৳${sp.price}`
                          : open
                            ? tr("Unlocked", "খোলা")
                            : left > 0
                              ? tr(`${left} left`, `${left}টি ম্যাচ বাকি`)
                              : tr("On this match", "এই ম্যাচে চালু")}
                    </span>
                  </span>
                  <span className={`block text-[11.5px] leading-4 ${picked ? "text-[color:var(--t-ink)]" : "text-[color:var(--t-muted)]"}`}>{powers.join(", ")}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            if (onlineMatchId && screen === "play" && !ui.match?.over && !result) setLeaveConfirm(true);
            else if (!onlineMatchId && !ui.match?.over && (screen === "finding" || screen === "versus" || (screen === "play" && match))) setLeaveConfirm(true);
            else if (match || screen !== "play") toMenu();
            else resetPractice();
          }}
          className={`${gold} shrink-0 lg:mt-auto`}
        >
          <RotateCcw size={17} />
          {onlineMatchId && screen === "play" && !ui.match?.over && !result ? tr("Leave match", "ম্যাচ ছাড়ুন") : match || screen !== "play" ? tr("New match", "নতুন ম্যাচ") : tr("New game", "নতুন খেলা")}
        </button>
        {screen === "play" && !match ? (
          <button type="button" onClick={toMenu} className={`${chip} shrink-0`}>
            {HIDE_BOT_IDENTITY ? <Users size={16} /> : <Bot size={16} />}
            {HIDE_BOT_IDENTITY ? tr("Play online", "অনলাইনে খেলুন") : tr("Play vs Bot", "বটের সাথে খেলুন")}
          </button>
        ) : null}

        <details className="shrink-0 text-[13px] leading-6 text-[color:var(--t-muted)]">
          <summary className="cursor-pointer font-bold text-[color:var(--t-ink)]">{tr("Rules", "নিয়ম")}</summary>
          {match ? (
            <ol className="list-decimal space-y-0.5 pl-5">
              <li>{tr("White breaks. Pocket your own coin and you shoot again.", "সাদা আগে খেলে। নিজের গুটি পকেট করলে আবার খেলবেন।")}</li>
              <li>{tr("Miss, or pocket the opponent's coin: your turn ends (that coin stays pocketed).", "মিস করলে বা প্রতিপক্ষের গুটি ঢোকালে পালা শেষ (গুটিটা পকেটেই থাকে)।")}</li>
              <li>{tr("Striker in a pocket = foul: one of your coins goes back to the centre.", "স্ট্রাইকার পকেটে পড়লে ফাউল: আপনার একটি গুটি মাঝখানে ফিরে আসবে।")}</li>
              <li>{tr("Queen: only after your first coin. Cover it with your own coin on the very next shot, or it goes back.", "রানি: নিজের প্রথম গুটির পর। পরের শটেই নিজের গুটি ঢুকিয়ে কভার করতে হবে, না হলে রানি ফেরত যাবে।")}</li>
              <li>{tr("Clear all your coins after the queen is covered to win the board. Pocket your last coin while the queen is still on the board and the opponent gets 3 points. Pocket the opponent's last coin and you lose the board too. No points are taken from you.", "রানি কভারের পর নিজের সব গুটি ঢোকালে বোর্ড জিতবেন। রানি বোর্ডে রেখে নিজের শেষ গুটি ঢোকালে প্রতিপক্ষ ৩ পয়েন্ট পাবে। প্রতিপক্ষের শেষ গুটি ঢোকালেও বোর্ড হারবেন। আপনার পয়েন্ট কাটা যাবে না।")}</li>
              <li>{tr("Winner gets 1 point per opponent coin left, +3 for the queen. First to 25 wins.", "বিজয়ী প্রতিপক্ষের বাকি প্রতিটি গুটির জন্য ১ পয়েন্ট, রানির জন্য +৩ পায়। আগে ২৫ পয়েন্ট পেলে জয়।")}</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-0.5 pl-5">
              <li>
                <DT>{"Move the slider to place the striker on the bottom line."}</DT>
              </li>
              <li>
                <DT>{"Grab the striker, pull back and release to shoot."}</DT>
              </li>
              <li>
                <DT>{"The farther you pull, the stronger the shot."}</DT>
              </li>
              <li>
                <DT>{"Changed your mind? Bring the hand back into the dashed ring and let go, or press Esc or right-click."}</DT>
              </li>
              <li>
                <DT>{"Pocket all coins. If the striker falls in a pocket, you lose points."}</DT>
              </li>
            </ol>
          )}
        </details>

        <Link href="/games" className={`${chip} shrink-0`}>
          <ArrowLeft size={16} />
          <DT>{"Back to games"}</DT>
        </Link>
      </aside>
    </div>
  );
}
