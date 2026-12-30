"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import {
  asMoney,
  asNumber,
  codes,
  countries,
  coverage,
  region,
  cordis,
  deliverable,
  ftsHelp,
  paper,
  type Country,
  type Project,
  catalog,
  ted,
  koh,
} from "@/lib/core";
import { Outside, type Child } from "./Shared";
export type Filter = {
  country?: Country;
  q?: string;
  status?: string;
  sort?: string;
  filter?: string;
  page?: string;
};
export function Explorer({
  t,
  lang,
  show,
  filter,
  setFilter,
}: { filter: Filter; setFilter: (v: Filter) => void } & Child) {
  const [data, setData] = useState<{
    total: number;
    results: Project[];
    page: number;
  }>();
  const [failed, setFailed] = useState(false);
  const [load, setLoad] = useState(0);
  const query = new URLSearchParams(
    filter as Record<string, string>,
  ).toString();
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setData(undefined);
    const timer = setTimeout(() => {
      fetch("/api/projects?" + query, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((v) => {
          if (!controller.signal.aborted) setData(v);
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, load]);
  const update = (patch: Filter) =>
    setFilter({ ...filter, page: "1", ...patch });
  const page = (i: number) => {
    update({ page: String(i) });
    document.getElementById("explore")?.scrollIntoView();
  };
  return (
    <section className="section wrap" id="explore">
      <div className="section-head">
        <div>
          <h2>{t.explore}</h2>
          <p>{t.scope}</p>
        </div>
        <button className="line-link" onClick={() => show({ type: "sources" })}>
          {t.data} <ArrowUpRight />
        </button>
      </div>
      <div className="controls">
        <select
          aria-label={t.country}
          value={filter.country || ""}
          onChange={(e) => update({ country: e.target.value as Country })}
        >
          <option value="">{t.all}</option>
          {[...codes]
            .sort((a, b) =>
              region(a, lang).localeCompare(region(b, lang), lang),
            )
            .map((c) => (
              <option key={c} value={c}>
                {region(c, lang)}
              </option>
            ))}
        </select>
        <select
          aria-label={t.anyStatus}
          value={filter.status || ""}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">{t.anyStatus}</option>
          {(["CLOSED", "SIGNED", "TERMINATED"] as const).map((s) => (
            <option key={s} value={s}>
              {t[s]}
            </option>
          ))}
        </select>
        <select
          aria-label={t.sort}
          value={filter.sort || "date"}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="date">{t.date}</option>
          <option value="amount">{t.amount}</option>
          <option value="name">{t.name}</option>
        </select>
        <button
          className="circle"
          title={t.reset}
          aria-label={t.reset}
          onClick={() => setFilter({ sort: "date" })}
        >
          <RotateCcw size={18} />
        </button>
      </div>
      <div className="tabs filters">
        {[
          ["", t.projects],
          ["output", t.documents],
          ["commitment", "FTS 2025"],
          ["institution", t.coordinator],
          ["missing", t.costMissing],
          ["outputsMissing", t.outputsMissing],
        ].map(([f, label]) => (
          <button
            key={f}
            aria-pressed={(filter.filter || "") === f}
            onClick={() => update({ filter: f })}
          >
            {label}
          </button>
        ))}
      </div>
      {(filter.filter === "missing" || filter.filter === "outputsMissing") && (
        <p className="hint">{t.absenceNote}</p>
      )}
      {filter.q && (
        <button className="quiet" onClick={() => update({ q: "" })}>
          PIC {filter.q} ×
        </button>
      )}
      <div className="rows" aria-busy={!data && !failed}>
        <div className="tableRow headings">
          <span>{t.project}</span>
          <span>{t.country}</span>
          <span>{t.ceiling}</span>
          <span />
        </div>
        {failed ? (
          <button className="quiet" onClick={() => setLoad(load + 1)}>
            {t.error} {t.retry}
          </button>
        ) : !data ? (
          <p role="status">{t.loading}</p>
        ) : data.total === 0 ? (
          <p role="status">{t.empty}</p>
        ) : (
          data.results.map((p) => (
            <button
              className="tableRow"
              key={p.id}
              onClick={() => show({ type: "project", p })}
            >
              <span>
                <b>{p.name}</b> <small>{p.id}</small>
                <span className="truncate">
                  {filter.filter === "institution" ? p.org : p.title}
                </span>
              </span>
              <span>{region(p.country, lang)}</span>
              <strong>{asMoney(p.amount, lang)}</strong>
              <ArrowUpRight size={20} />
            </button>
          ))
        )}
      </div>
      {data && data.total > 0 && (
        <div className="pager">
          <span>
            {asNumber((data.page - 1) * 8 + 1, lang)}–
            {asNumber(Math.min(data.page * 8, data.total), lang)} /{" "}
            {asNumber(data.total, lang)}
          </span>
          <button
            aria-label={t.prev}
            className="circle"
            disabled={data.page <= 1}
            onClick={() => page(data.page - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label={t.next}
            className="circle"
            disabled={data.page * 8 >= data.total}
            onClick={() => page(data.page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <p className="hint">
        {t.note} {t.countryText}
      </p>
    </section>
  );
}
export function CountryPanel({
  cc,
  t,
  lang,
  show,
  go,
}: { cc: Country; go: (f: Filter) => void } & Child) {
  const s = countries[cc],
    done = coverage(cc);
  return (
    <>
      <p>{t.scope}</p>
      <dl>
        {[
          [t.projects, asNumber(s.projects, lang)],
          [t.funding, asMoney(s.amount, lang)],
          [t.CLOSED, asNumber(s.closed, lang)],
          ["FTS 2025", asNumber(s.linked, lang)],
          [t.reviews, done + " / " + asNumber(s.projects, lang)],
        ].map(([key, v]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">
        {t.countryText} {t.note}
      </p>
      <div className="actions">
        <button
          className="primary"
          onClick={() => show({ type: "mission", cc })}
        >
          {t.start}
          <ArrowRight />
        </button>
        <button className="quiet" onClick={() => go({ country: cc })}>
          {t.details}
        </button>
      </div>
      <details>
        <summary>Kohesio · 2014–2020</summary>
        {catalog.cohesion.map((v, i) =>
          v.country !== cc ? null : (
            <button
              className="choice"
              key={v.fund}
              onClick={() =>
                show({ type: "mission", id: "fund-" + cc + "-" + i })
              }
            >
              {v.fund} · {asNumber(v.operations, lang)}
              <ArrowRight />
            </button>
          ),
        )}
        <Outside href={koh}>Kohesio</Outside>
      </details>
      {catalog.procurement.some((v) => v.country === cc) && (
        <details>
          <summary>TED · 27.11.2026</summary>
          {catalog.procurement
            .filter((v) => v.country === cc)
            .map((v) => (
              <div className="record" key={v.id}>
                <Outside href={ted(v.id)}>
                  {v.id} · {v.category}
                </Outside>
                <button
                  className="choice"
                  onClick={() =>
                    show({ type: "mission", id: "notice-" + v.id })
                  }
                >
                  {asMoney(v.amount, lang)}
                  <ArrowRight />
                </button>
              </div>
            ))}
        </details>
      )}
    </>
  );
}
export function ProjectPanel({
  p,
  t,
  lang,
  show,
  go,
}: { p: Project; go: (f: Filter) => void } & Child) {
  return (
    <>
      <p>{p.title}</p>
      <Outside href={cordis(p.id)}>CORDIS · {p.id}</Outside>
      <dl>
        {[
          [t.country, region(p.country, lang)],
          [t.coordinator, p.org || "PIC " + p.orgId],
          [t[p.status], p.start + " / " + p.end],
          [t.ceiling, asMoney(p.amount, lang)],
          [t.cost, p.cost ? asMoney(p.cost, lang) : t.unknown],
          [t.documents, p.docs],
          [t.papers, p.papers],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">
        {t.note} {t.rights}
      </p>
      <button
        className="primary"
        onClick={() => show({ type: "mission", id: "grant-" + p.id })}
      >
        {t.grant}
        <ArrowRight />
      </button>
      <button className="choice" onClick={() => go({ q: p.orgId })}>
        {t.related} · {p.orgId}
        <ArrowRight />
      </button>
      <div className="record">
        <Outside href={cordis(p.id) + "/results"}>CORDIS · {t.results}</Outside>
        {p.doi && <Outside href={paper(p)}>DOI · {p.doi}</Outside>}
        {p.doc && (
          <>
            <Outside href={deliverable(p)}>
              {t.documents} · {p.doc}
            </Outside>
            <button
              className="choice"
              onClick={() => show({ type: "mission", id: "output-" + p.id })}
            >
              {t.output}
              <ArrowRight />
            </button>
          </>
        )}
      </div>
      {p.fts && (
        <div className="record">
          <Outside href={ftsHelp}>FTS 2025</Outside>
          <dl>
            <div>
              <dt>{t.budget}</dt>
              <dt>{t.contracted} (A)</dt>
            </div>
            {p.fts.map(([k, n]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{asMoney(n, lang)}</dd>
              </div>
            ))}
          </dl>
          <button
            className="choice"
            onClick={() => show({ type: "mission", id: "commitment-" + p.id })}
          >
            {t.commitment}
            <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}
