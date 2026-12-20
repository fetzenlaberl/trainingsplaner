import { useState } from "react";
import type { PublicDay, PublicStandings } from "../../tipgame/online";

/** The ranking of an online tip game as fellow players see it (computed by the game master's app). */
export function TipOnlineRanking({
  standings,
  me,
}: {
  standings: PublicStandings | null;
  me: string;
}) {
  const [view, setView] = useState<"day" | "all">("day");
  const [dayIndex, setDayIndex] = useState<number | null>(null);
  const days = standings?.days ?? [];
  if (!standings)
    return (
      <p className="text-sm text-slate-300">
        Die Rangliste kommt, sobald der Spielleiter seine App einmal mit der
        neuen Version geöffnet hat.
      </p>
    );
  if (!standings.rows.length)
    return <p className="text-sm text-slate-300">Noch keine Mitspieler.</p>;
  const leader = standings.rows[0];
  const mine = standings.rows.find((r) => r.p === me);
  const hasDays = days.length > 0;
  const index = Math.min(dayIndex ?? days.length - 1, days.length - 1);
  const showDay = hasDays && view === "day";
  return (
    <section aria-label="Rangliste" className="flex flex-col gap-2">
      {hasDays && (
        <div
          role="tablist"
          aria-label="Ansicht der Rangliste"
          className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1 text-sm"
        >
          {(["day", "all"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 font-medium ${view === v ? "bg-emerald-700 text-white" : "text-slate-300 hover:bg-slate-800"}`}
            >
              {v === "day" ? "Spieltag" : "Gesamt"}
            </button>
          ))}
        </div>
      )}
      {showDay && (
        <DayRanking days={days} index={index} onIndex={setDayIndex} me={me} />
      )}
      {!showDay && (
        <>
          <p className="text-xs text-slate-400">
            {standings.matches
              ? `Nach ${standings.matches} ${standings.matches === 1 ? "Spiel" : "Spielen"} mit Ergebnis`
              : "Noch keine Ergebnisse"}
            {standings.lastDay ? ` · zuletzt ${standings.lastDay}` : ""}
            {" · "}aktualisiert, wenn der Spielleiter abgleicht
          </p>
          {mine && standings.matches > 0 && (
            <p className="rounded-lg bg-emerald-900/40 px-3 py-2 text-sm text-emerald-100">
              Du bist auf Platz <span className="font-semibold">{mine.r}</span>{" "}
              mit {mine.pts} Punkten
              {mine.p !== leader.p && leader.pts > mine.pts
                ? ` – ${leader.pts - mine.pts} hinter ${leader.n}`
                : mine.r === 1
                  ? " – ganz vorne! 👑"
                  : ""}
              .
            </p>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900 text-xs text-slate-400">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-right">
                    Pl.
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-left">
                    Name
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right">
                    Punkte
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right"
                    title="Volltreffer (genaues Ergebnis)"
                  >
                    🎯
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right"
                    title="Richtige Tendenz"
                  >
                    Tend.
                  </th>
                  {standings.lastDay && (
                    <th
                      scope="col"
                      className="px-2 py-1.5 text-right"
                      title={`Punkte am letzten Spieltag (${standings.lastDay})`}
                    >
                      Letzter
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {standings.rows.map((r) => (
                  <tr
                    key={r.p}
                    className={`border-t border-slate-800 ${r.p === me ? "bg-emerald-950/60 font-semibold text-white" : ""}`}
                    aria-current={r.p === me ? "true" : undefined}
                  >
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.r}
                    </td>
                    <td className="max-w-[10rem] truncate px-2 py-1.5">
                      {r.r === 1 && standings.matches > 0 ? "👑 " : ""}
                      {r.n}
                      {r.dw > 0 && (
                        <span
                          className="ml-1 text-xs text-amber-200"
                          title="Spieltagssiege"
                        >
                          🏅{r.dw > 1 ? r.dw : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                      {r.pts}
                      {r.xb ? (
                        <span
                          className="block text-[10px] font-normal text-amber-200"
                          title="Bonus für Spieltage, an denen der Experte geschlagen wurde (in den Punkten enthalten)"
                        >
                          davon +{r.xb} 🎓
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.ex}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.td}
                    </td>
                    {standings.lastDay && (
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-300">
                        {r.last ?? "–"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {standings.rows.some((r) => r.xb) && (
            <p className="text-xs text-amber-200">
              🎓 = Bonus für Spieltage, an denen jemand den Experten geschlagen hat
            </p>
          )}
          {standings.expert && (
            <p className="text-xs text-amber-200">
              🎓 {standings.expert.name} (läuft außer Konkurrenz):{" "}
              {standings.expert.pts} Punkte
            </p>
          )}
        </>
      )}
    </section>
  );
}

function DayRanking({
  days,
  index,
  onIndex,
  me,
}: {
  days: PublicDay[];
  index: number;
  onIndex: (i: number) => void;
  me: string;
}) {
  const day = days[index];
  const mine = day.rows.find((r) => r.p === me);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Voriger Spieltag"
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
          className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800 text-lg disabled:opacity-30"
        >
          ‹
        </button>
        <select
          aria-label="Spieltag wählen"
          value={index}
          onChange={(e) => onIndex(Number(e.target.value))}
          className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-sm"
        >
          {days.map((d, i) => (
            <option key={i} value={i}>
              {d.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Nächster Spieltag"
          disabled={index === days.length - 1}
          onClick={() => onIndex(index + 1)}
          className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800 text-lg disabled:opacity-30"
        >
          ›
        </button>
      </div>
      <p className="text-xs text-slate-400">
        {day.done} von {day.total} {day.total === 1 ? "Spiel" : "Spielen"}{" "}
        gewertet{day.done < day.total ? " – der Spieltag läuft noch" : ""}
      </p>
      {!day.rows.length ? (
        <p className="text-sm text-slate-300">
          An diesem Spieltag hat niemand getippt.
        </p>
      ) : (
        <>
          {mine && (
            <p className="rounded-lg bg-emerald-900/40 px-3 py-2 text-sm text-emerald-100">
              Am Spieltag: Platz <span className="font-semibold">{mine.r}</span>{" "}
              mit {mine.pts} Punkten{mine.r === 1 ? " 🏅" : ""}.
            </p>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900 text-xs text-slate-400">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-right">
                    Pl.
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-left">
                    Name
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right">
                    Punkte
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right"
                    title="Volltreffer (genaues Ergebnis)"
                  >
                    🎯
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right"
                    title="Richtige Tendenz"
                  >
                    Tend.
                  </th>
                </tr>
              </thead>
              <tbody>
                {day.rows.map((r) => (
                  <tr
                    key={r.p}
                    className={`border-t border-slate-800 ${r.p === me ? "bg-emerald-950/60 font-semibold text-white" : ""}`}
                    aria-current={r.p === me ? "true" : undefined}
                  >
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.r}
                    </td>
                    <td className="max-w-[10rem] truncate px-2 py-1.5">
                      {r.r === 1 && r.pts > 0 ? "🏅 " : ""}
                      {r.n}
                      {r.xw ? (
                        <span
                          className="ml-1 text-xs"
                          title="Hat den Experten an diesem Spieltag geschlagen"
                        >
                          🎓
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                      {r.pts}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.ex}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {r.td}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
