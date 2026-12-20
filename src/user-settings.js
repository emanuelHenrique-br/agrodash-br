import { useEffect, useState } from "react";

export const ALERT_KEY = "agrodash-price-alerts-v1";
export const SCENARIO_KEY = "agrodash-scenarios-v1";
export const MAX_SCENARIOS = 12;
export const MAX_ALERTS = 20;
const finite = (value) => typeof value === "number" && Number.isFinite(value);
const text = (value) => typeof value === "string";
const validDate = (value) => text(value) && Number.isFinite(Date.parse(value));
export function cleanAlerts(raw) {
  const rules = Array.isArray(raw?.rules)
    ? raw.rules
        .filter(
          (rule) =>
            rule &&
            text(rule.id) &&
            ["usd", "eur"].includes(rule.currency) &&
            ["above", "below"].includes(rule.operator) &&
            finite(rule.threshold) &&
            rule.threshold > 0 &&
            typeof rule.enabled === "boolean",
        )
        .slice(0, MAX_ALERTS)
        .map((rule) => ({
          ...rule,
          inZone: rule.inZone === true,
          fingerprint: text(rule.fingerprint) ? rule.fingerprint : null,
        }))
    : [];
  const events = Array.isArray(raw?.events)
    ? raw.events
        .filter(
          (event) =>
            event &&
            text(event.id) &&
            text(event.ruleId) &&
            ["usd", "eur"].includes(event.currency) &&
            ["above", "below"].includes(event.operator) &&
            finite(event.threshold) &&
            event.threshold > 0 &&
            finite(event.value) &&
            event.value > 0 &&
            validDate(event.reference) &&
            validDate(event.createdAt),
        )
        .slice(0, 50)
        .map((event) => ({ ...event, read: event.read === true }))
    : [];
  return { version: 1, rules, events };
}
export function cleanScenarios(raw) {
  const scenarios = Array.isArray(raw?.scenarios)
    ? raw.scenarios
        .filter(
          (s) =>
            s &&
            text(s.id) &&
            text(s.name) &&
            s.name.trim().length > 0 &&
            s.name.length <= 60 &&
            ["soja", "milho", "boi"].includes(s.product) &&
            finite(s.quantity) &&
            s.quantity > 0 &&
            finite(s.cost) &&
            s.cost >= 0 &&
            finite(s.sell) &&
            s.sell >= 0 &&
            finite(s.quantity * s.cost) &&
            finite(s.quantity * s.sell) &&
            validDate(s.createdAt),
        )
        .slice(0, MAX_SCENARIOS)
    : [];
  const selected = Array.isArray(raw?.selected)
    ? [...new Set(raw.selected)]
        .filter((id) => scenarios.some((s) => s.id === id))
        .slice(0, 3)
    : [];
  return { version: 1, scenarios, selected };
}
export function useLocalStore(key, clean) {
  const [initial] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return { data: clean(raw ? JSON.parse(raw) : null), error: "" };
    } catch {
      return {
        data: clean(null),
        error:
          "Não foi possível ler os dados locais. Novos itens ficam nesta sessão até o armazenamento estar disponível.",
      };
    }
  });
  const [store, setStore] = useState(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(store));
      setStorageError("");
    } catch {
      setStorageError(
        "O navegador não permitiu salvar. Seus itens funcionam nesta sessão, mas podem se perder ao fechar a página.",
      );
    }
  }, [key, store]);
  return { store, setStore, storageError };
}
export function evaluateAlerts(
  store,
  items,
  online = true,
  now = new Date().toISOString(),
) {
  if (!online) return store;
  const added = [];
  let changed = false;
  const rules = store.rules.map((rule) => {
    const item = items[rule.currency];
    if (
      !rule.enabled ||
      item?.status !== "verified" ||
      !finite(item.value) ||
      item.value <= 0 ||
      !validDate(item.reference)
    )
      return rule;
    const fingerprint = `${item.reference}:${item.value}`;
    if (rule.fingerprint === fingerprint) return rule;
    const matches =
      rule.operator === "above"
        ? item.value >= rule.threshold
        : item.value <= rule.threshold;
    changed = true;
    if (matches && !rule.inZone)
      added.push({
        id: `${rule.id}:${fingerprint}:${now}`,
        ruleId: rule.id,
        currency: rule.currency,
        operator: rule.operator,
        threshold: rule.threshold,
        value: item.value,
        reference: item.reference,
        createdAt: now,
        read: false,
      });
    return { ...rule, fingerprint, inZone: matches };
  });
  return changed
    ? { ...store, rules, events: [...added, ...store.events].slice(0, 50) }
    : store;
}
export function usePriceAlerts(items, online) {
  const { store, setStore, storageError } = useLocalStore(
    ALERT_KEY,
    cleanAlerts,
  );
  const [signal, setSignal] = useState(null);
  useEffect(() => {
    const next = evaluateAlerts(store, items, online);
    if (next === store) return;
    const before = new Set(store.events.map((event) => event.id));
    const added = next.events.filter((event) => !before.has(event.id));
    setStore(next);
    if (added.length) setSignal({ id: added[0].id, events: added });
  }, [items, online, store, setStore]);
  const add = ({ currency, operator, threshold }) => {
    if (
      !["usd", "eur"].includes(currency) ||
      !["above", "below"].includes(operator) ||
      !finite(threshold) ||
      threshold <= 0
    )
      return "Informe um limite maior que zero.";
    if (store.rules.length >= MAX_ALERTS)
      return `Você pode salvar até ${MAX_ALERTS} alertas. Remova um para adicionar outro.`;
    if (
      store.rules.some(
        (rule) =>
          rule.currency === currency &&
          rule.operator === operator &&
          rule.threshold === threshold,
      )
    )
      return "Esse alerta já está salvo. Você pode reativá-lo na lista.";
    setStore((previous) => ({
      ...previous,
      rules: [
        {
          id: crypto.randomUUID(),
          currency,
          operator,
          threshold,
          enabled: true,
          inZone: false,
          fingerprint: null,
        },
        ...previous.rules,
      ],
    }));
    return null;
  };
  const toggle = (id) =>
    setStore((previous) => ({
      ...previous,
      rules: previous.rules.map((rule) =>
        rule.id === id
          ? {
              ...rule,
              enabled: !rule.enabled,
              inZone: false,
              fingerprint: null,
            }
          : rule,
      ),
    }));
  const remove = (id) =>
    setStore((previous) => ({
      ...previous,
      rules: previous.rules.filter((rule) => rule.id !== id),
    }));
  const markRead = () =>
    setStore((previous) =>
      previous.events.some((event) => !event.read)
        ? {
            ...previous,
            events: previous.events.map((event) => ({ ...event, read: true })),
          }
        : previous,
    );
  return {
    rules: store.rules,
    events: store.events,
    unread: store.events.filter((event) => !event.read).length,
    signal,
    storageError,
    add,
    toggle,
    remove,
    markRead,
  };
}
export function scenarioResult(s) {
  const revenue = s.quantity * s.sell,
    total = s.quantity * s.cost,
    profit = revenue - total;
  return {
    revenue,
    total,
    profit,
    margin: revenue > 0 ? (profit / revenue) * 100 : null,
  };
}
