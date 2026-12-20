import { quoteUpdate } from "./change-tracking.js";
import { useCallback, useEffect, useRef, useState } from "react";

export const FX_URL =
  "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL";
export const HISTORY_URL =
  "https://economia.awesomeapi.com.br/json/daily/USD-BRL/30";
export const EUR_HISTORY_URL =
  "https://economia.awesomeapi.com.br/json/daily/EUR-BRL/30";
export const DEFINITIONS = {
  usd: {
    name: "Dólar comercial",
    symbol: "USD/BRL",
    unit: "BRL",
    source: "AwesomeAPI",
    url: "https://docs.awesomeapi.com.br/api-de-moedas",
    cadence: "Consulta a cada 60s",
    kind: "fx",
  },
  eur: {
    name: "Euro comercial",
    symbol: "EUR/BRL",
    unit: "BRL",
    source: "AwesomeAPI",
    url: "https://docs.awesomeapi.com.br/api-de-moedas",
    cadence: "Consulta a cada 60s",
    kind: "fx",
  },
  selic: {
    name: "Selic meta",
    symbol: "SELIC",
    unit: "% a.a.",
    source: "Banco Central · SGS 432",
    url: "https://dadosabertos.bcb.gov.br/dataset/432-taxa-de-juros---meta-selic-definida-pelo-copom",
    cadence: "Conforme decisão do Copom",
    series: 432,
    kind: "macro",
  },
  cdi: {
    name: "CDI anualizado",
    symbol: "CDI",
    unit: "% a.a.",
    source: "Banco Central · SGS 4389",
    url: "https://www3.bcb.gov.br/sgspub/detalhes?ids=4389",
    cadence: "Referência diária",
    series: 4389,
    kind: "macro",
  },
  ipca: {
    name: "IPCA em 12 meses",
    symbol: "IPCA",
    unit: "%",
    source: "Banco Central · SGS 13522",
    url: "https://www3.bcb.gov.br/sgspub/detalhes?ids=13522",
    cadence: "Referência mensal",
    series: 13522,
    kind: "macro",
  },
};

const empty = () =>
  Object.fromEntries(
    Object.keys(DEFINITIONS).map((key) => [
      key,
      {
        value: null,
        status: navigator.onLine ? "loading" : "unavailable",
        reference: null,
        checkedAt: null,
        error: "",
        history: [],
      },
    ]),
  );
export const number = (value) => {
  if (
    value === null ||
    value === undefined ||
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  )
    return null;
  const text = String(value).trim();
  if (!/^-?\d+(?:[.,]\d+)?$/.test(text)) return null;
  const parsed = Number(text.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
};
export function dateBR(value) {
  if (typeof value !== "string" || !/^\d{2}\/\d{2}\/\d{4}$/.test(value))
    return null;
  const [day, month, year] = value.split("/").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCDate() === day &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCFullYear() === year
    ? date.toISOString().slice(0, 10)
    : null;
}
export const todayBR = (now = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
function validReference(value, now = Date.now()) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return (
      dateBR(`${day}/${month}/${year}`) === value &&
      value >= "1990-01-01" &&
      value <= todayBR(now)
    );
  }
  const date =
    typeof value === "string"
      ? Date.parse(value.length === 10 ? `${value}T12:00:00-03:00` : value)
      : NaN;
  return (
    Number.isFinite(date) && date > Date.UTC(1990, 0, 1) && date <= now + 60000
  );
}
export function parseFx(raw, now = Date.now()) {
  const value = number(raw?.bid);
  const timestamp = number(raw?.timestamp);
  const reference =
    timestamp === null ? null : new Date(timestamp * 1000).toISOString();
  if (value === null || value <= 0 || !validReference(reference, now))
    throw new Error("Cotação sem valor ou horário válido.");
  const optional = (key) => {
    const n = number(raw[key]);
    return n !== null && n > 0 ? n : null;
  };
  return {
    value,
    reference,
    ask: optional("ask"),
    high: optional("high"),
    low: optional("low"),
    change: number(raw.pctChange),
  };
}
export function parseHistory(raw, now = Date.now()) {
  if (!Array.isArray(raw)) throw new Error("Histórico inválido.");
  const points = new Map();
  for (const row of raw) {
    try {
      const point = parseFx(row, now);
      points.set(point.reference.slice(0, 10), {
        date: point.reference,
        value: point.value,
      });
    } catch {
      /* Reject invalid observations; never synthesize points. */
    }
  }
  const result = [...points.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (!result.length) throw new Error("Sem observações válidas.");
  return result;
}
export function parseMacro(raw, today = todayBR()) {
  if (!Array.isArray(raw))
    throw new Error("Resposta inválida do Banco Central.");
  const history = raw
    .map((row) => ({ date: dateBR(row.data), value: number(row.valor) }))
    .filter((row) => row.date && row.date <= today && row.value !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!history.length)
    throw new Error("Nenhuma observação válida até a data atual.");
  const last = history.at(-1);
  return { value: last.value, reference: last.date, history };
}
function macroUrl(series) {
  const end = todayBR();
  const start = new Date(`${end}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 45);
  const br = (iso) => iso.slice(0, 10).split("-").reverse().join("/");
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${series}/dados?formato=json&dataInicial=${br(start.toISOString())}&dataFinal=${br(end)}`;
}
async function json(url, signal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? "Limite do provedor atingido. A próxima consulta será automática."
        : `Fonte indisponível (HTTP ${response.status}).`,
    );
  return response.json();
}

export function useMarketData() {
  const [items, setItems] = useState(empty);
  const [eurHistory, setEurHistory] = useState({
    points: [],
    status: "loading",
    reference: null,
  });
  const [history, setHistory] = useState({
    points: [],
    status: "loading",
    reference: null,
  });
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [lastCheck, setLastCheck] = useState(null);
  const busy = useRef(false);
  const controller = useRef(null);
  const due = useRef({ fx: 0, history: 0, macro: 0 });
  const lastManual = useRef(0);

  const refresh = useCallback(async (manual = false) => {
    if (busy.current || !navigator.onLine) return;
    const now = Date.now();
    if (manual && now - lastManual.current < 15000) return;
    if (manual) lastManual.current = now;
    busy.current = true;
    setLoading(true);
    const abort = new AbortController();
    controller.current = abort;
    const jobs = [];
    const update = (key, patch) => {
      if (!abort.signal.aborted)
        setItems((previous) => ({
          ...previous,
          [key]: quoteUpdate(previous[key], patch, new Date().toISOString()),
        }));
    };
    const fail = (key, error) => {
      if (!abort.signal.aborted)
        setItems((previous) => ({
          ...previous,
          [key]: {
            ...previous[key],
            status: previous[key].value === null ? "unavailable" : "stale",
            error: error.message,
            checkedAt: new Date().toISOString(),
          },
        }));
    };
    if (manual || now >= due.current.fx) {
      due.current.fx = now + 60000;
      jobs.push(
        json(FX_URL, abort.signal)
          .then((raw) => {
            for (const [key, code] of [
              ["usd", "USDBRL"],
              ["eur", "EURBRL"],
            ]) {
              try {
                update(key, { ...parseFx(raw[code]), status: "verified" });
              } catch (error) {
                fail(key, error);
              }
            }
          })
          .catch((error) => {
            fail("usd", error);
            fail("eur", error);
          }),
      );
    }
    if (manual || now >= due.current.history) {
      due.current.history = now + 15 * 60000;
      for (const [url, setter] of [
        [HISTORY_URL, setHistory],
        [EUR_HISTORY_URL, setEurHistory],
      ]) {
        jobs.push(
          json(url, abort.signal)
            .then((raw) => {
              const points = parseHistory(raw);
              if (!abort.signal.aborted)
                setter({
                  points,
                  status: "verified",
                  reference: points.at(-1).date,
                });
            })
            .catch(() => {
              if (!abort.signal.aborted)
                setter((old) => ({
                  ...old,
                  status: old.points.length ? "stale" : "unavailable",
                }));
            }),
        );
      }
    }
    if (manual || now >= due.current.macro) {
      due.current.macro = now + 60 * 60000;
      for (const key of ["selic", "cdi", "ipca"])
        jobs.push(
          json(macroUrl(DEFINITIONS[key].series), abort.signal)
            .then((raw) =>
              update(key, { ...parseMacro(raw), status: "verified" }),
            )
            .catch((error) => fail(key, error)),
        );
    }
    await Promise.allSettled(jobs);
    if (!abort.signal.aborted) {
      setLastCheck(new Date().toISOString());
      setLoading(false);
    }
    if (controller.current === abort) busy.current = false;
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    const visible = () => {
      if (!document.hidden) refresh();
    };
    const connection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) refresh();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      clearInterval(interval);
      controller.current?.abort();
      busy.current = false;
      due.current = { fx: 0, history: 0, macro: 0 };
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, [refresh]);
  return { items, history, eurHistory, loading, online, lastCheck, refresh };
}
