import { useCallback, useEffect, useRef, useState } from "react";

const BASE_URL = "https://www.noticiasagricolas.com.br/cotacoes";
export const COMMODITY_REFRESH_MS = 5 * 60 * 1000;
export const COMMODITIES = {
  soja: {
    name: "Soja",
    unit: "saca 60 kg",
    source: "CEPEA/ESALQ · Paraná",
    url: `${BASE_URL}/soja/indicador-cepea-esalq-soja-parana`,
    endpoint: `${BASE_URL}/soja.json`,
    title: "Indicador da Soja Cepea/Esalq - Paraná",
    valueHeader: /valor\s*r\s*\$\s*\/?\s*saca\s+de\s+60\s*kg/i,
  },
  milho: {
    name: "Milho",
    unit: "saca 60 kg",
    source: "CEPEA/ESALQ · indicador ESALQ/B3",
    url: `${BASE_URL}/milho/indicador-cepea-esalq-milho`,
    endpoint: `${BASE_URL}/milho.json`,
    title: "Indicador do Milho Esalq/B3",
    valueHeader: /valor\s*\(\s*r\s*\$\s*\/\s*sc\s*60\s*kg\s*\)/i,
  },
  boi: {
    name: "Boi Gordo",
    unit: "arroba (@)",
    source: "CEPEA/ESALQ · à vista, SP",
    url: `${BASE_URL}/boi-gordo/boi-gordo-indicador-esalq-bmf`,
    endpoint: `${BASE_URL}/boi-gordo.json`,
    title: "Indicador do Boi Gordo Esalq / B3",
    valueHeader: /^à vista\s*r\s*\$/i,
  },
};

const numeric = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const referenceDate = (value) => {
  if (typeof value !== "string") return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCDate() !== Number(day) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCFullYear() !== Number(year)
  )
    return null;
  return date.toISOString().slice(0, 10);
};

export function parseCommodity(raw, id, now = Date.now()) {
  const definition = COMMODITIES[id];
  if (!definition || !Array.isArray(raw?.tabelas))
    throw new Error("Resposta de cotação inválida.");

  const table = raw.tabelas.find(
    (candidate) => candidate?.titulo === definition.title,
  );
  if (
    !table ||
    !table.colunas ||
    !table.valores ||
    typeof table.valores !== "object"
  )
    throw new Error(`Indicador de ${definition.name} não encontrado.`);

  const headers = Object.entries(table.colunas);
  const valueColumn = headers.find(([, label]) =>
    definition.valueHeader.test(String(label)),
  );
  const dateColumn = headers.find(([, label]) => /^data$/i.test(String(label)));
  if (!valueColumn || !dateColumn)
    throw new Error("Colunas de preço ou data ausentes.");

  const rawRows = Array.isArray(table.valores)
    ? table.valores
    : table.valores && typeof table.valores === "object"
      ? Object.values(table.valores)
      : [];
  const dataRow = rawRows
    .flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      if (Object.hasOwn(row, valueColumn[0])) return [row];
      return Object.values(row).filter(
        (item) => item && typeof item === "object",
      );
    })
    .find((row) => numeric(row[valueColumn[0]]) !== null);
  const value = numeric(dataRow?.[valueColumn[0]]);
  const reference = referenceDate(dataRow?.[dateColumn[0]]);
  if (value === null || !reference)
    throw new Error("Preço ou data publicada inválidos.");
  const today = new Date(now);
  const todayBR = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(today);
  if (reference > todayBR)
    throw new Error("A data da cotação está no futuro.");

  return { value, reference, url: definition.url };
}

const initialState = () =>
  Object.fromEntries(
    Object.keys(COMMODITIES).map((id) => [
      id,
      { value: null, reference: null, status: "loading", error: "" },
    ]),
  );

export function useCommodityQuotes() {
  const [quotes, setQuotes] = useState(initialState);
  const [lastCheck, setLastCheck] = useState(null);
  const [loading, setLoading] = useState(false);
  const requestRef = useRef(false);
  const checkRef = useRef(null);

  const refresh = useCallback(async (manual = false) => {
    if (requestRef.current) return;
    if (
      !manual &&
      checkRef.current &&
      Date.now() - checkRef.current < COMMODITY_REFRESH_MS
    )
      return;
    requestRef.current = true;
    setLoading(true);
    const results = await Promise.all(
      Object.entries(COMMODITIES).map(async ([id, definition]) => {
        try {
          const response = await fetch(definition.endpoint, {
            signal: AbortSignal.timeout(12_000),
            cache: "no-cache",
          });
          if (!response.ok)
            throw new Error(`Fonte respondeu HTTP ${response.status}.`);
          return { id, quote: parseCommodity(await response.json(), id) };
        } catch (error) {
          return { id, error: error.message || "Falha ao consultar a fonte." };
        }
      }),
    );
    const checkedAt = Date.now();
    checkRef.current = checkedAt;
    setLastCheck(checkedAt);
    setQuotes((current) => {
      const next = { ...current };
      for (const result of results) {
        next[result.id] = result.quote
          ? { ...result.quote, status: "verified", error: "" }
          : {
              ...current[result.id],
              status: current[result.id].value === null ? "unavailable" : "stale",
              error: result.error,
            };
      }
      return next;
    });
    requestRef.current = false;
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh(true);
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, COMMODITY_REFRESH_MS);
    const onVisibility = () => {
      if (!document.hidden) refresh();
    };
    const onOnline = () => refresh();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh]);

  return { quotes, loading, lastCheck, refresh };
}
