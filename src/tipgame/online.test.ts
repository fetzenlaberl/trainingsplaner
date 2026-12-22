import { describe, expect, it, vi } from "vitest";
import {
  applyPull,
  cleanCode,
  codeFromHash,
  joinLink,
  memberGame,
  othersByMatch,
  othersFromData,
  publicGameData,
  standingsFromData,
  standingsOf,
  withJoined,
  type JoinedGame,
} from "./online";
import { OnlineError, rpc } from "./onlineApi";
import { createTipGame, tipGameFromData, type TipGame } from "./tipGame";

function sample(): TipGame {
  const g = createTipGame("tg1", 1, "2026/27");
  return {
    ...g,
    teams: [
      { id: "a", name: "Alpha", short: "ALP", color: "#dc2626" },
      { id: "b", name: "Beta", short: "BET", color: "#2563eb" },
    ],
    days: [
      {
        id: "d1",
        name: "1. Runde",
        matches: [
          {
            id: "m1",
            home: "a",
            away: "b",
            date: "2026-12-20",
            time: "15:00",
            result: null,
          },
        ],
      },
      {
        id: "d2",
        name: "2. Runde",
        matches: [
          {
            id: "m2",
            home: "b",
            away: "a",
            date: "2026-12-27",
            time: "15:00",
            result: null,
          },
        ],
      },
    ],
    players: [{ id: "p1", name: "Hansi" }],
    tips: { m1: { p1: { home: 1, away: 0 } } },
    jokerOn: true,
    online: { id: "u1", code: "K7M2QX", key: "secret" },
  };
}

describe("online tip game", () => {
  it("reads codes and links", () => {
    expect(cleanCode(" k7m-2qx ")).toBe("K7M2QX");
    expect(cleanCode("K7M2Q")).toBeNull();
    expect(
      joinLink("K7M2QX", "https://x.github.io/app/#tippschein=1.abc"),
    ).toBe("https://x.github.io/app/tipp/?v4#K7M2QX");
    expect(joinLink("K7M2QX", "https://x.github.io/app/index.html?x=1")).toBe(
      "https://x.github.io/app/tipp/?v4#K7M2QX",
    );
    expect(codeFromHash("#tipprunde=k7m2qx")).toBe("K7M2QX");
    expect(codeFromHash("#tippschein=1.abc")).toBeNull();
  });

  it("sends the game without tips and the key", () => {
    const data = publicGameData(sample());
    expect(data).not.toHaveProperty("tips");
    expect(data).not.toHaveProperty("online");
    expect(data.jokerOn).toBe(true);
    expect(data.days).toHaveLength(2);
  });

  it("keeps the online link in storage and backups", () => {
    const back = tipGameFromData(JSON.parse(JSON.stringify(sample())));
    expect(back?.online).toEqual({ id: "u1", code: "K7M2QX", key: "secret" });
    expect(
      tipGameFromData({
        ...sample(),
        online: { id: "u1", code: "bad", key: "x" },
      })?.online,
    ).toBeUndefined();
  });

  it("takes over new members, tips, deletions and jokers", () => {
    const { game, summary } = applyPull(
      sample(),
      {
        now: "2026-12-14T10:00:00Z",
        members: [
          { p: "p1", n: "Hansi" },
          { p: "on1", n: "Bertl" },
        ],
        tips: [
          { m: "m1", p: "on1", h: 2, a: 2 },
          { m: "m1", p: "p1", h: null, a: null },
          { m: "m2", p: "on1", h: 0, a: 3 },
          { m: "zz", p: "on1", h: 1, a: 1 },
          { m: "m2", p: "ghost", h: 1, a: 1 },
        ],
        jokers: [
          { d: "d2", p: "on1", m: "m2" },
          { d: "d1", p: "on1", m: "m2" },
        ],
      },
      99,
    );
    expect(summary).toEqual({ newPlayers: ["Bertl"], tips: 3, skipped: 2 });
    expect(game.players.map((p) => p.name)).toEqual(["Hansi", "Bertl"]);
    expect(game.tips).toEqual({
      m1: { on1: { home: 2, away: 2 } },
      m2: { on1: { home: 0, away: 3 } },
    });
    expect(game.jokers).toEqual({ d2: { on1: "m2" } });
    // unknown match / player: the fetch time stays so these tips are fetched again later
    expect(game.online?.since).toBeUndefined();
    expect(game.updatedAt).toBe(99);
  });

  it("moves the fetch time on when every tip could be taken over", () => {
    const { game, summary } = applyPull(
      sample(),
      { now: "2026-12-14T10:00:00Z", members: [{ p: "p1", n: "Hansi" }], tips: [{ m: "m1", p: "p1", h: 3, a: 1 }], jokers: [] },
      99,
    );
    expect(summary.skipped).toBeUndefined();
    expect(game.online?.since).toBe("2026-12-14T10:00:00Z");
  });

  it("changes nothing when nothing is new", () => {
    const g = sample();
    const { game, summary } = applyPull(
      g,
      {
        now: "x",
        members: [{ p: "p1", n: "Hansi" }],
        tips: [{ m: "m1", p: "p1", h: 1, a: 0 }],
        jokers: [],
      },
      99,
    );
    expect(summary).toEqual({ newPlayers: [], tips: 0 });
    expect(game.updatedAt).toBe(g.updatedAt);
  });

  it("builds the game a fellow player sees", () => {
    const data = publicGameData(sample());
    const g = memberGame("u1", {
      now: "x",
      player: "on1",
      name: "Bertl",
      data,
      tips: [{ m: "m2", h: 1, a: 2 }],
      jokers: { d2: "m2" },
    });
    expect(g?.players.map((p) => p.id)).toEqual(["p1", "on1"]);
    expect(g?.tips).toEqual({ m2: { on1: { home: 1, away: 2 } } });
    expect(g?.jokers).toEqual({ d2: { on1: "m2" } });
  });

  it("keeps one entry per joined game, newest first", () => {
    const a: JoinedGame = {
      game: "g1",
      code: "AAAAAA",
      name: "A",
      player: "p",
      token: "t",
      title: "Eins",
    };
    const b: JoinedGame = { ...a, game: "g2", title: "Zwei" };
    expect(
      withJoined(withJoined([a], b), { ...a, token: "t2" }).map((j) => [
        j.game,
        j.token,
      ]),
    ).toEqual([
      ["g1", "t2"],
      ["g2", "t"],
    ]);
  });
});

describe("online api", () => {
  const config = { url: "https://abc.supabase.co/", key: "sb_publishable_x" };

  it("posts to the database function with the key", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ saved: 1, late: [] }), { status: 200 }),
    );
    const out = await rpc<{ saved: number }>(
      "tip_save",
      { p_game: "g" },
      config,
      fetcher,
    );
    expect(out.saved).toBe(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://abc.supabase.co/rest/v1/rpc/tip_save");
    expect((init.headers as Record<string, string>).apikey).toBe(
      "sb_publishable_x",
    );
    expect(JSON.parse(init.body as string)).toEqual({ p_game: "g" });
  });

  it("turns errors into readable messages", async () => {
    const answer =
      (body: unknown, status = 200) =>
      async () =>
        new Response(JSON.stringify(body), { status });
    await expect(
      rpc("tip_join", {}, config, answer({ error: "pin", left: 2 })),
    ).rejects.toMatchObject({
      code: "pin",
      message: expect.stringContaining("Noch 2 Versuche"),
    });
    await expect(
      rpc("tip_join", {}, config, answer({ message: "x" }, 500)),
    ).rejects.toMatchObject({ code: "net" });
    await expect(
      rpc("tip_join", {}, config, async () => {
        throw new TypeError("offline");
      }),
    ).rejects.toBeInstanceOf(OnlineError);
    await expect(rpc("tip_join", {}, null)).rejects.toMatchObject({
      code: "config",
    });
  });

  it("sends the ranking without anybody's tips", () => {
    const g = sample();
    g.players = [...g.players, { id: "p2", name: "Bertl" }];
    g.tips = {
      m1: { p1: { home: 1, away: 0 }, p2: { home: 2, away: 0 } },
      m2: { p1: { home: 0, away: 0 } },
    };
    g.days[0].matches[0].result = { home: 2, away: 0 };
    const data = publicGameData(g);
    expect(JSON.stringify(data.standings)).not.toContain("home");
    const s = standingsOf(g);
    expect(s.matches).toBe(1);
    expect(s.lastDay).toBe("1. Runde");
    expect(s.rows.map((r) => [r.n, r.r, r.pts, r.ex, r.last])).toEqual([
      ["Bertl", 1, 5, 1, 5],
      ["Hansi", 2, 4, 0, 4],
    ]);
    expect(s.rows[0].dw).toBe(1);
    expect(s.days).toEqual([
      {
        name: "1. Runde",
        done: 1,
        total: expect.any(Number),
        rows: [
          { p: "p2", n: "Bertl", r: 1, pts: 5, ex: 1, td: 1 },
          { p: "p1", n: "Hansi", r: 2, pts: 4, ex: 0, td: 1 },
        ],
      },
    ]);
    expect(
      standingsFromData(JSON.parse(JSON.stringify(s)))?.days?.[0].rows,
    ).toHaveLength(2);
  });

  it("marks expert bonus in the ranking and the days beaten", () => {
    const g = sample();
    g.players = [...g.players, { id: "p2", name: "Bertl" }];
    g.days[0].matches.forEach((m) => {
      m.result = { home: 2, away: 0 };
      g.tips[m.id] = { p1: { home: 2, away: 0 }, p2: { home: 0, away: 3 } };
    });
    g.expert = { name: "Ivanov", tips: {}, bonus: 3 };
    const s = standingsOf(g);
    const hansi = s.rows.find((r) => r.p === "p1")!;
    const bertl = s.rows.find((r) => r.p === "p2")!;
    expect(hansi.xb).toBe(3);
    expect(bertl.xb).toBeUndefined();
    expect(s.days![0].rows.find((r) => r.p === "p1")!.xw).toBe(1);
    expect(s.days![0].rows.find((r) => r.p === "p2")!.xw).toBeUndefined();
    const back = standingsFromData(JSON.parse(JSON.stringify(s)))!;
    expect(back.rows.find((r) => r.p === "p1")!.xb).toBe(3);
    expect(back.days![0].rows.find((r) => r.p === "p1")!.xw).toBe(1);
    g.expert.bonus = 0;
    expect(standingsOf(g).rows.every((r) => r.xb === undefined)).toBe(true);
  });

  it("reads the ranking defensively", () => {
    expect(standingsFromData(undefined)).toBeNull();
    expect(standingsFromData({ rows: "x" })).toBeNull();
    const s = standingsFromData({
      matches: 3,
      lastDay: "R1",
      rows: [
        { p: "p1", n: "Hansi", r: 1, pts: 7, ex: -1, td: "x", t: 2, dw: 1 },
        { p: 5, n: "x" },
      ],
      expert: { name: "Prohaska", pts: 4 },
    });
    expect(s).toEqual({
      matches: 3,
      lastDay: "R1",
      rows: [{ p: "p1", n: "Hansi", r: 1, pts: 7, ex: 0, td: 0, t: 2, dw: 1 }],
      expert: { name: "Prohaska", pts: 4 },
    });
  });
});

describe("tips of the others", () => {
  it("drops own and broken entries, sorts by name and groups by match", () => {
    const list = othersFromData(
      { tips: [
        { m: "m1", p: "b", n: "Zora", h: 2, a: 1 },
        { m: "m1", p: "a", n: "Anna", h: 0, a: 0 },
        { m: "m1", p: "me", n: "Ich", h: 1, a: 1 },
        { m: "m2", p: "a", n: "Anna", h: null, a: 1 },
      ] },
      "me",
    );
    expect(list.map((t) => t.n)).toEqual(["Anna", "Zora"]);
    expect(Object.keys(othersByMatch(list))).toEqual(["m1"]);
  });
  it("gives an empty list for an error answer", () => {
    expect(othersFromData({ error: "token" }, "me")).toEqual([]);
    expect(othersFromData(null, "me")).toEqual([]);
  });
});
