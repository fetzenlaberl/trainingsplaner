// Online tip game ("🌐 Online"): the game master puts a tip game online and gets a short code;
// fellow players join with the code, their name and a 4-digit PIN and tip directly on their phone.
// The game master's app sends the game (without tips) to the server after changes and fetches
// new members and their tips. Everything here is plain data handling; the network is onlineApi.ts.

import { dayDuel, expertBonusPoints, expertTotal } from "./tipExpert";
import {
  dayPoints,
  matchPoints,
  ranking,
  tipGameFromData,
  type Score,
  type TipDay,
  type TipGame,
} from "./tipGame";

export type { TipOnline } from "./tipGame";

export const HASH_KEY = "tipprunde";
const CODE_RE = /^[A-Z0-9]{6}$/;

/** "k7m 2qx" → "K7M2QX" (null when it cannot be a code) */
export function cleanCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return CODE_RE.test(code) ? code : null;
}

/**
 * Raise when the invite preview (title, text, picture in public/tipp/) changes: WhatsApp keeps a
 * preview per address for a long time, and the "?v…" part makes it a new address.
 */
export const INVITE_PREVIEW_VERSION = 4;

/**
 * Short link for the group: "<app>tipp/?v4#K7M2QX". That page has its own preview in WhatsApp
 * (title "Tippspiel", a ball) and opens the app with "#tipprunde=K7M2QX".
 */
export function joinLink(code: string, base: string): string {
  const app = base.replace(/[#?].*$/, "").replace(/[^/]*$/, "");
  return `${app}tipp/?v${INVITE_PREVIEW_VERSION}#${code}`;
}

/** The code of a join link in the address, null without. */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${HASH_KEY}=([A-Za-z0-9-]+)`).exec(hash);
  return m ? cleanCode(m[1]) : null;
}

/** What the server keeps of a tip game: everything but tips, jokers, special tips and prizes. */
/**
 * What fellow players get. The expert's tips only go along when the server hides them until kick-off
 * (`withExpert`, server function tip_features since the expert tip).
 */
export function publicGameData(game: TipGame, withExpert = false) {
  return {
    name: game.name,
    season: game.season,
    rules: game.rules,
    teams: game.teams,
    days: game.days,
    players: game.players,
    ...(game.league ? { league: game.league } : {}),
    ...(game.jokerOn ? { jokerOn: true } : {}),
    ...(game.colors ? { colors: game.colors } : {}),
    ...(game.badges ? { badges: game.badges } : {}),
    ...(game.badgeTint ? { badgeTint: game.badgeTint } : {}),
    ...(game.news?.trim() ? { news: game.news.trim() } : {}),
    ...(game.picture ? { picture: game.picture } : {}),
    ...(game.link ? { link: game.link } : {}),
    ...(withExpert && game.expert ? { expert: game.expert } : {}),
    standings: standingsOf(game),
  };
}

// ---------------------------------------------------------------- ranking for fellow players

/** One line of the ranking as fellow players see it (short keys: it travels with every publish). */
export interface PublicStanding {
  /** player id */
  p: string;
  /** name */
  n: string;
  /** rank (shared on a tie) */
  r: number;
  /** points (with special tips and expert bonus) */
  pts: number;
  /** exact hits */
  ex: number;
  /** right tendencies */
  td: number;
  /** tips on finished matches */
  t: number;
  /** match days won */
  dw: number;
  /** expert bonus points contained in `pts` (missing = none) */
  xb?: number;
  /** points on the last match day with a result (only when the player tipped there) */
  last?: number;
}

/** One player's result on one match day (only players who tipped there). */
export interface PublicDayRow {
  p: string;
  n: string;
  /** rank on that day (shared on a tie) */
  r: number;
  pts: number;
  ex: number;
  td: number;
  /** beat the expert on this (finished) day */
  xw?: 1;
}

/** The ranking of one match day that has at least one result. */
export interface PublicDay {
  name: string;
  /** matches with a result / matches of the day */
  done: number;
  total: number;
  rows: PublicDayRow[];
}

/** The ranking the game master's app computes and sends along with the game. */
export interface PublicStandings {
  /** Ranking per match day with a result, oldest first (missing when the game master's app is older) */
  days?: PublicDay[];
  /** Matches with a result so far */
  matches: number;
  /** Name of the last match day with a result */
  lastDay?: string;
  rows: PublicStanding[];
  /** Expert's points (not ranked, shown below) */
  expert?: { name: string; pts: number };
}

/**
 * The ranking for fellow players: computed on the game master's device (only there are all tips,
 * special tips and the expert), so the server needs no change and nobody sees other players' tips.
 */
export function standingsOf(game: TipGame): PublicStandings {
  const lastDay = [...game.days]
    .reverse()
    .find((d) => d.matches.some((m) => m.result));
  const lastPoints = lastDay ? dayPoints(game, lastDay) : {};
  const tippedLast = new Set(
    lastDay
      ? lastDay.matches
          .filter((m) => m.result)
          .flatMap((m) => Object.keys(game.tips[m.id] ?? {}))
      : [],
  );
  const xb = expertBonusPoints(game);
  const rows = ranking(game).map(
    (r): PublicStanding => ({
      p: r.playerId,
      n: r.name,
      r: r.rank,
      pts: r.points,
      ex: r.exact,
      td: r.tendencies,
      t: r.tipped,
      dw: r.dayWins,
      ...(xb[r.playerId] ? { xb: xb[r.playerId] } : {}),
      ...(tippedLast.has(r.playerId)
        ? { last: lastPoints[r.playerId] ?? 0 }
        : {}),
    }),
  );
  const days = game.days
    .filter((d) => d.matches.some((m) => m.result))
    .slice(-MAX_DAYS)
    .map((d) => dayStandingOf(game, d));
  return {
    ...(days.length ? { days } : {}),
    matches: game.days.reduce(
      (n, d) => n + d.matches.filter((m) => m.result).length,
      0,
    ),
    ...(lastDay ? { lastDay: lastDay.name } : {}),
    rows,
    ...(game.expert
      ? { expert: { name: game.expert.name, pts: expertTotal(game) } }
      : {}),
  };
}

const MAX_DAYS = 60;

/** Ranking of one match day: points, then exact hits, then tendencies, then name (only players who tipped on it). */
export function dayStandingOf(game: TipGame, day: TipDay): PublicDay {
  const done = day.matches.filter((m) => m.result);
  const duel = dayDuel(game, day);
  const beat = duel?.finished && game.expert?.bonus ? duel : null;
  const rows = game.players
    .filter((pl) => day.matches.some((m) => game.tips[m.id]?.[pl.id]))
    .map((pl) => {
      let pts = 0;
      let ex = 0;
      let td = 0;
      for (const m of done) {
        const tip = game.tips[m.id]?.[pl.id];
        if (!tip || !m.result) continue;
        const r = matchPoints(game, day.id, m.id, pl.id, tip, m.result);
        pts += r.points;
        if (r.exact) ex++;
        if (r.tendency) td++;
      }
      const xw = beat?.players[pl.id]?.outcome === "won" ? (1 as const) : undefined;
      return { p: pl.id, n: pl.name, r: 0, pts, ex, td, ...(xw ? { xw } : {}) };
    })
    .sort(
      (a, b) =>
        b.pts - a.pts ||
        b.ex - a.ex ||
        b.td - a.td ||
        a.n.localeCompare(b.n, "de"),
    );
  rows.forEach((r, i) => {
    const b = rows[i - 1];
    r.r = b && b.pts === r.pts && b.ex === r.ex && b.td === r.td ? b.r : i + 1;
  });
  return { name: day.name, done: done.length, total: day.matches.length, rows };
}

const count = (v: unknown, max = 100000): number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : 0;

/** The ranking from the data a fellow player received (null when the game master's app is older). */
export function standingsFromData(v: unknown): PublicStandings | null {
  if (
    !v ||
    typeof v !== "object" ||
    !Array.isArray((v as { rows?: unknown }).rows)
  )
    return null;
  const o = v as Record<string, unknown>;
  const rows: PublicStanding[] = [];
  for (const x of o.rows as unknown[]) {
    if (!x || typeof x !== "object" || rows.length >= 200) continue;
    const r = x as Record<string, unknown>;
    if (typeof r.p !== "string" || typeof r.n !== "string" || !r.n.trim())
      continue;
    rows.push({
      p: r.p,
      n: r.n.slice(0, 80),
      r: Math.max(1, count(r.r, 999)),
      pts: count(r.pts),
      ex: count(r.ex),
      td: count(r.td),
      t: count(r.t),
      dw: count(r.dw),
      ...(count(r.xb, 1000) ? { xb: count(r.xb, 1000) } : {}),
      ...(typeof r.last === "number" ? { last: count(r.last) } : {}),
    });
  }
  const days: PublicDay[] = [];
  if (Array.isArray(o.days))
    for (const x of o.days.slice(-MAX_DAYS) as unknown[]) {
      if (
        !x ||
        typeof x !== "object" ||
        !Array.isArray((x as { rows?: unknown }).rows)
      )
        continue;
      const d = x as Record<string, unknown>;
      const dr: PublicDayRow[] = [];
      for (const y of d.rows as unknown[]) {
        if (!y || typeof y !== "object" || dr.length >= 200) continue;
        const r = y as Record<string, unknown>;
        if (typeof r.p !== "string" || typeof r.n !== "string" || !r.n.trim())
          continue;
        dr.push({
          p: r.p,
          n: r.n.slice(0, 80),
          r: Math.max(1, count(r.r, 999)),
          pts: count(r.pts),
          ex: count(r.ex),
          td: count(r.td),
          ...(r.xw === 1 ? { xw: 1 as const } : {}),
        });
      }
      days.push({
        name: typeof d.name === "string" ? d.name.slice(0, 80) : "Spieltag",
        done: count(d.done, 999),
        total: count(d.total, 999),
        rows: dr,
      });
    }
  const e = o.expert as Record<string, unknown> | undefined;
  return {
    ...(days.length ? { days } : {}),
    matches: count(o.matches),
    ...(typeof o.lastDay === "string" && o.lastDay
      ? { lastDay: o.lastDay.slice(0, 80) }
      : {}),
    rows,
    ...(e && typeof e === "object" && typeof e.name === "string"
      ? { expert: { name: e.name.slice(0, 80), pts: count(e.pts) } }
      : {}),
  };
}

// ---------------------------------------------------------------- game master: fetch tips

export interface OwnerPull {
  now: string;
  members: { p: string; n: string }[];
  tips: { m: string; p: string; h: number | null; a: number | null }[];
  jokers: { d: string; p: string; m: string | null }[];
}

export interface PullSummary {
  newPlayers: string[];
  tips: number;
  /** New expert tips that came in over an expert link */
  expertTips?: number;
  expertName?: string;
  /** Tips or jokers of matches/days this device does not know yet (e.g. the game is older here than on the PC) */
  skipped?: number;
}

const isGoal = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 99;

/**
 * Adds new members as fellow players (the server keeps the id of a player the game master had
 * entered) and takes over their tips and jokers. Tips of unknown matches are skipped.
 */
export function applyPull(
  game: TipGame,
  pull: OwnerPull,
  now: number,
): { game: TipGame; summary: PullSummary } {
  const players = [...game.players];
  const newPlayers: string[] = [];
  for (const m of pull.members ?? []) {
    if (
      typeof m?.p !== "string" ||
      typeof m.n !== "string" ||
      players.some((p) => p.id === m.p)
    )
      continue;
    players.push({ id: m.p, name: m.n.slice(0, 80) });
    newPlayers.push(m.n);
  }
  const playerIds = new Set(players.map((p) => p.id));
  const matchDay = new Map<string, string>();
  for (const d of game.days)
    for (const m of d.matches) matchDay.set(m.id, d.id);
  const tips = { ...game.tips };
  let changed = 0;
  let skipped = 0;
  for (const t of pull.tips ?? []) {
    if (!t || !matchDay.has(t.m) || !playerIds.has(t.p)) {
      if (t) skipped++;
      continue;
    }
    const before = tips[t.m]?.[t.p];
    const byPlayer = { ...(tips[t.m] ?? {}) };
    if (isGoal(t.h) && isGoal(t.a)) {
      if (before && before.home === t.h && before.away === t.a) continue;
      byPlayer[t.p] = { home: t.h, away: t.a } satisfies Score;
    } else {
      if (!before) continue;
      delete byPlayer[t.p];
    }
    changed++;
    if (Object.keys(byPlayer).length) tips[t.m] = byPlayer;
    else delete tips[t.m];
  }
  const jokers: Record<string, Record<string, string>> = {
    ...(game.jokers ?? {}),
  };
  for (const j of pull.jokers ?? []) {
    if (!j || !playerIds.has(j.p) || !game.days.some((d) => d.id === j.d)) {
      if (j) skipped++;
      continue;
    }
    const byPlayer = { ...(jokers[j.d] ?? {}) };
    if (j.m && matchDay.get(j.m) === j.d) byPlayer[j.p] = j.m;
    else delete byPlayer[j.p];
    if (Object.keys(byPlayer).length) jokers[j.d] = byPlayer;
    else delete jokers[j.d];
  }
  const next: TipGame = {
    ...game,
    players,
    tips,
    ...(Object.keys(jokers).length ? { jokers } : {}),
    // with skipped tips the point in time stays, so they are fetched again once the match is here
    ...(game.online ? { online: { ...game.online, since: skipped ? game.online.since : pull.now } } : {}),
  };
  if (!Object.keys(jokers).length) delete next.jokers;
  if (
    newPlayers.length ||
    changed ||
    JSON.stringify(next.jokers ?? {}) !== JSON.stringify(game.jokers ?? {})
  )
    next.updatedAt = now;
  return { game: next, summary: { newPlayers, tips: changed, ...(skipped ? { skipped } : {}) } };
}

// ---------------------------------------------------------------- fellow player

export interface MemberState {
  now: string;
  player: string;
  name: string;
  data: Record<string, unknown>;
  tips: { m: string; h: number; a: number }[];
  jokers: Record<string, string>;
}

/** The game as the fellow player sees it: a normal TipGame with only the own tips. */
export function memberGame(gameId: string, state: MemberState): TipGame | null {
  const tips: Record<string, Record<string, Score>> = {};
  for (const t of state.tips ?? [])
    if (isGoal(t.h) && isGoal(t.a))
      tips[t.m] = { [state.player]: { home: t.h, away: t.a } };
  const jokers: Record<string, Record<string, string>> = {};
  for (const [day, match] of Object.entries(state.jokers ?? {}))
    jokers[day] = { [state.player]: match };
  const data = state.data ?? {};
  const players = Array.isArray(data.players)
    ? (data.players as unknown[])
    : [];
  const withMe = players.some(
    (p) => (p as { id?: unknown })?.id === state.player,
  )
    ? players
    : [...players, { id: state.player, name: state.name }];
  return tipGameFromData({
    ...data,
    id: gameId,
    players: withMe,
    tips,
    jokers,
  });
}

/** A tip game this device has joined (localStorage). */
export interface JoinedGame {
  game: string;
  code: string;
  name: string;
  player: string;
  token: string;
  /** Name of the tip game when it was last opened */
  title: string;
}

const JOINED_KEY = "trainingsplaner.tipOnlineJoined";

export function loadJoined(): JoinedGame[] {
  try {
    const list = JSON.parse(
      localStorage.getItem(JOINED_KEY) ?? "[]",
    ) as unknown;
    return Array.isArray(list)
      ? list.filter(
          (j): j is JoinedGame =>
            !!j &&
            typeof j === "object" &&
            ["game", "code", "name", "player", "token"].every(
              (k) => typeof (j as Record<string, unknown>)[k] === "string",
            ),
        )
      : [];
  } catch {
    return [];
  }
}

export function saveJoined(list: JoinedGame[]): void {
  try {
    localStorage.setItem(JOINED_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // storage full – the player can join again with name and PIN
  }
}

/** Adds or replaces the entry of that online game (newest first). */
export function withJoined(
  list: JoinedGame[],
  entry: JoinedGame,
): JoinedGame[] {
  return [entry, ...list.filter((j) => j.game !== entry.game)];
}

// ---------------------------------------------------------------- tips of the others (after kick-off)

/** One tip of another fellow player for a match that has kicked off (server function tip_match_tips). */
export interface OtherTip {
  m: string;
  p: string;
  n: string;
  h: number;
  a: number;
}

/** The answer of tip_match_tips; anything unreadable gives an empty list (older server). */
export function othersFromData(v: unknown, me: string): OtherTip[] {
  const list = (v as { tips?: unknown } | null)?.tips;
  if (!Array.isArray(list)) return [];
  const out: OtherTip[] = [];
  for (const x of list.slice(0, 20000) as unknown[]) {
    const t = x as Record<string, unknown> | null;
    if (!t || typeof t.m !== "string" || typeof t.p !== "string" || typeof t.n !== "string") continue;
    if (t.p === me || !isGoal(t.h) || !isGoal(t.a)) continue;
    out.push({ m: t.m, p: t.p, n: t.n.slice(0, 80), h: t.h, a: t.a });
  }
  return out.sort((x, y) => x.n.localeCompare(y.n, "de"));
}

/** The tips of the others grouped by match id. */
export function othersByMatch(tips: OtherTip[]): Record<string, OtherTip[]> {
  const by: Record<string, OtherTip[]> = {};
  for (const t of tips) (by[t.m] ??= []).push(t);
  return by;
}
