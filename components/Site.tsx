"use client";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Globe2,
  ChevronDown,
  Menu,
  Play,
  FileSearch,
  Landmark,
  BookOpen,
  TrainFront,
  ScrollText,
  Layers3,
  MousePointer2,
  Check,
  ChevronRight,
} from "lucide-react";
import { locales, languages } from "@/lib/locales";
import {
  asMoney,
  asNumber,
  coverage,
  totals,
  countries,
  codes,
  region,
  kinds,
  repo,
  sources,
  type Country,
} from "@/lib/core";
import {
  Brand,
  Modal,
  GitHub,
  type Base,
  type Panel,
  type Child,
} from "./Shared";
import { CountryPanel, Explorer, ProjectPanel, type Filter } from "./Explorer";
import EuropeMap from "./Map";
import { useFeeds } from "./useFeeds";
import { Guide, Connect, MissionPanel } from "./Participate";
import { Findings, Leaderboard, About, Sources, Reviews } from "./Findings";
const nav = ["explore", "missions", "rank", "about"] as const;
const icons = [Landmark, BookOpen, FileSearch, TrainFront, ScrollText, Layers3];
function Campaigns({ t, show, lang }: Child) {
  const [latest, setLatest] = useState(true);
  const { section, data } = useFeeds(latest);
  const done = codes.filter((cc) => coverage(cc) > 0).length;
  return (
    <section id="missions" className="blue" ref={section}>
      <div className="wrap section split">
        <div>
          <h2>{t.board}</h2>
          <p>{t.boardText}</p>
          <div className="feed-toggle">
            <button aria-pressed={latest} onClick={() => setLatest(true)}>
              {t.latest}
            </button>
            <button aria-pressed={!latest} onClick={() => setLatest(false)}>
              {t.archive}
            </button>
          </div>
          <p className="window-note">
            {t.updateInfo}{" "}
            <a
              href={repo + "/blob/main/docs/updates.md"}
              className="feed-link"
              rel="noopener noreferrer"
              target="_blank"
            >
              {t.links} ↗
            </a>
          </p>
          <div className="target">
            <div>
              <strong>{t.target}</strong>
              <span>{done} / 27</span>
            </div>
            <div className="segments">
              {codes.map((cc) => (
                <i
                  key={cc}
                  title={region(cc, lang)}
                  className={coverage(cc) ? "filled" : ""}
                />
              ))}
            </div>
            <small>{t.targetText}</small>
          </div>
        </div>
        <div className="campaigns">
          {kinds.map((kind, i) => {
            const Icon = icons[i];
            const active = latest && kind !== "audit";
            const feed = data[kind];
            const records = feed?.items
              .slice()
              .sort((a, b) => Number(a.reviewed) - Number(b.reviewed));
            const first = records?.[0];
            const ready = !!first && feed?.status === "ok";
            const label = {
              grant: "CORDIS",
              output: "CORDIS",
              notice: "TED",
              fund: "Kohesio",
              commitment: "FTS",
              audit: "ECA",
            }[kind];
            const date = feed?.checkedAt?.slice(0, 16).replace("T", " ");
            return (
              <button
                key={kind}
                disabled={active && !ready}
                onClick={() =>
                  show({
                    type: "mission",
                    kind,
                    records: active
                      ? records?.map((item) => item.id)
                      : undefined,
                  })
                }
              >
                <Icon strokeWidth={1.6} />
                <span>
                  <b>
                    {t[kind]}
                    {active && ready && (
                      <span className="window-count"> · {records?.length}</span>
                    )}
                  </b>
                  {active ? (
                    <>
                      <small>
                        {label} ·{" "}
                        {!feed
                          ? t.loading
                          : ready
                            ? first.name + " · " + first.day
                            : t.delayed}
                      </small>
                      {date && (
                        <small className="timestamp">
                          {t.lastCheck} · {date} UTC
                        </small>
                      )}
                    </>
                  ) : (
                    <small>
                      {
                        [
                          "CORDIS · Horizon Europe",
                          "CORDIS · Horizon Europe",
                          "FTS 2025 × CORDIS",
                          "ECA 02/2026",
                          "TED · 27.11.2026",
                          "Kohesio · 2014–2020",
                        ][i]
                      }
                    </small>
                  )}
                </span>
                <ArrowUpRight />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
export default function Site({ lang, t }: Base) {
  const [stack, setStack] = useState<Panel[]>([]);
  const [filter, setFilter] = useState<Filter>({ sort: "date" });
  const show = (p: Panel) => setStack((v) => [...v, p]);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const mission = q.get("mission"),
      cc = q.get("country");
    if (
      mission &&
      /^(grant|eca|notice|output|fund|commitment)-[0-9A-Za-z-]{1,42}$/.test(
        mission,
      )
    )
      setStack([{ type: "mission", id: mission }]);
    else if (cc && codes.includes(cc as Country))
      setStack([{ type: "country", cc: cc as Country }]);
    else if (q.has("join")) setStack([{ type: "connect" }]);
  }, []);
  const panel = stack.at(-1),
    close = () => setStack([]),
    back = () => setStack((v) => v.slice(0, -1));
  const child = { lang, t, show };
  const go = (f: Filter) => {
    close();
    setFilter({ sort: "date", ...f });
    requestAnimationFrame(() => {
      location.hash = "explore";
      document.getElementById("explore")?.scrollIntoView();
    });
  };
  const openCountry = (cc: Country) => show({ type: "country", cc });
  const links = nav.map((k) => (
    <a href={"#" + (k === "rank" ? "leaderboard" : k)} key={k} onClick={close}>
      {t[k]}
    </a>
  ));
  const label =
    panel?.type === "country"
      ? region(panel.cc, lang)
      : panel?.type === "project"
        ? panel.p.name
        : panel?.type === "mission"
          ? t[
              panel.kind ||
                (panel.id?.startsWith("eca-")
                  ? "audit"
                  : kinds.find((k) => panel.id?.startsWith(k + "-")) || "grant")
            ]
          : panel
            ? {
                countries: t.countries,
                guide: t.how,
                connect: t.contribute,
                language: t.language,
                menu: t.menu,
                rank: t.rank,
                sources: t.data,
                reviews: t.reviewed,
              }[panel.type]
            : "";
  return (
    <>
      <header className="wrap top" id="home">
        <Brand />
        <nav>{links}</nav>
        <div className="tools">
          <button
            onClick={() => show({ type: "language" })}
            aria-label={t.language + " " + lang.toUpperCase()}
          >
            <Globe2 size={19} />
            {lang.toUpperCase()}
            <ChevronDown size={15} />
          </button>
          <a
            className="github"
            href={repo}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
          >
            <GitHub />
            <span>GitHub</span>
            <ArrowUpRight size={16} />
          </a>
          <button
            className="hamburger"
            aria-label={t.menu}
            onClick={() => show({ type: "menu" })}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        <div className="opening">
          <div className="hero wrap">
            <div className="message">
              <h1
                className={
                  t.question.length > 36
                    ? "long"
                    : t.question.length > 27
                      ? "mid"
                      : ""
                }
              >
                <span className="ink">{t.dear}</span>
                <span className="question">{t.question}</span>
              </h1>
              <p>{t.intro}</p>
              <div className="actions">
                <button
                  className="primary jumbo"
                  onClick={() => show({ type: "connect" })}
                >
                  {t.contribute}
                  <ArrowRight />
                </button>
                <button
                  className="demo"
                  aria-label={t.how}
                  onClick={() => show({ type: "guide" })}
                >
                  <span>
                    <Play size={11} fill="currentColor" />
                  </span>
                  <b>{t.how}</b>
                </button>
              </div>
            </div>
            <div className="mapspace">
              <div className="atlas">
                <EuropeMap lang={lang} t={t} select={openCountry} />
                <button
                  className="map-prompt"
                  onClick={() => show({ type: "countries" })}
                >
                  <MousePointer2 size={16} />
                  {t.press}
                </button>
              </div>
            </div>
          </div>
          <section className="metrics wrap" aria-label={t.progress}>
            {[
              [asNumber(totals.projects, lang), t.projects],
              [asMoney(totals.amount, lang, true), t.funding],
              [asNumber(codes.length, lang), t.countries],
              [asNumber(coverage(), lang), t.reviews],
            ].map(([v, name], i) => (
              <button
                key={name}
                onClick={() =>
                  i === 3
                    ? show({ type: "reviews" })
                    : i === 0
                      ? go({})
                      : i === 1
                        ? show({ type: "sources" })
                        : show({ type: "countries" })
                }
              >
                <b className={v.length > 9 ? "wide" : ""}>{v}</b>
                <span>
                  {name}
                  {i === 1 && <sup>↗</sup>}
                </span>
              </button>
            ))}
          </section>
          <div className="wrap footnote">
            {t.scope} · {sources.projects.archiveDate}
          </div>
        </div>
        <Campaigns {...child} />
        <Explorer {...child} filter={filter} setFilter={setFilter} />
        <Findings {...child} />
        <Leaderboard {...child} />
        <About {...child} />
      </main>
      <footer className="wrap">
        <Brand />
        <span>{t.independent}</span>
        <button onClick={() => show({ type: "language" })}>
          {languages[lang]}
        </button>
        <a href={repo}>GitHub ↗</a>
      </footer>
      {panel && (
        <Modal
          key={stack.length}
          close={close}
          back={stack.length > 1 ? back : undefined}
          title={label}
          t={t}
        >
          {panel.type === "countries" ? (
            <div className="country-list">
              <p>
                {t.reviews} / {t.projects}
              </p>
              {[...codes]
                .sort((a, b) =>
                  region(a, lang).localeCompare(region(b, lang), lang),
                )
                .map((c) => (
                  <button
                    className="choice"
                    key={c}
                    onClick={() => openCountry(c)}
                  >
                    <b>{region(c, lang)}</b>
                    <small>
                      {coverage(c)} / {asNumber(countries[c].projects, lang)}
                    </small>
                    <ChevronRight />
                  </button>
                ))}
            </div>
          ) : panel.type === "language" ? (
            <div className="languages">
              {locales.map((l) => (
                <a
                  key={l}
                  href={
                    (l === "en" ? "/" : "/" + l) +
                    (typeof location !== "undefined"
                      ? location.search + location.hash
                      : "")
                  }
                  lang={l}
                >
                  {languages[l]}
                  {l === lang && <Check size={18} />}
                </a>
              ))}
            </div>
          ) : panel.type === "menu" ? (
            <nav className="mobile-menu">
              {links}
              <a href={repo}>GitHub ↗</a>
            </nav>
          ) : panel.type === "country" ? (
            <CountryPanel cc={panel.cc} go={go} {...child} />
          ) : panel.type === "project" ? (
            <ProjectPanel p={panel.p} go={go} {...child} />
          ) : panel.type === "guide" ? (
            <Guide {...child} />
          ) : panel.type === "connect" ? (
            <Connect {...child} />
          ) : panel.type === "mission" ? (
            <MissionPanel
              {...child}
              {...panel}
              onSetup={(resume) =>
                setStack((prev) => [
                  ...prev.slice(0, -1),
                  { ...panel, resume },
                  { type: "connect" },
                ])
              }
            />
          ) : panel.type === "reviews" ? (
            <Reviews {...child} />
          ) : (
            <Sources {...child} />
          )}
        </Modal>
      )}
    </>
  );
}
