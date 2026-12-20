import { test, expect } from "@playwright/test";
import {
  cleanAlerts,
  cleanScenarios,
  evaluateAlerts,
  scenarioResult,
} from "../src/user-settings.js";
import { quoteUpdate } from "../src/change-tracking.js";
const observation = (
  value,
  reference = "2026-12-20T12:00:00Z",
  status = "verified",
) => ({ value, reference, status });
const rules = () => ({
  version: 1,
  rules: [
    {
      id: "limit-1",
      currency: "usd",
      operator: "above",
      threshold: 5.6,
      enabled: true,
      inZone: false,
      fingerprint: null,
    },
  ],
  events: [],
});

test("price alerts fire on entry including equality, rearm after exit, and ignore failures", () => {
  const a = evaluateAlerts(
    rules(),
    { usd: observation(5.5) },
    true,
    "2026-12-20T13:00:00Z",
  );
  expect(a.events).toHaveLength(0);
  const b = evaluateAlerts(
    a,
    { usd: observation(5.6) },
    true,
    "2026-12-20T13:01:00Z",
  );
  expect(b.events).toHaveLength(1);
  expect(b.events[0].reference).toBe("2026-12-20T12:00:00Z");
  expect(evaluateAlerts(b, { usd: observation(5.6) })).toBe(b);
  const still = evaluateAlerts(b, {
    usd: observation(5.7, "2026-12-20T12:02:00Z"),
  });
  expect(still.events).toHaveLength(1);
  const out = evaluateAlerts(still, {
    usd: observation(5.4, "2026-12-20T12:03:00Z"),
  });
  const again = evaluateAlerts(out, {
    usd: observation(5.8, "2026-12-20T12:04:00Z"),
  });
  expect(again.events).toHaveLength(2);
  expect(
    evaluateAlerts(rules(), { usd: observation(5.8, undefined, "stale") }),
  ).toEqual(rules());
  expect(evaluateAlerts(rules(), { usd: observation(5.8) }, false)).toEqual(
    rules(),
  );
  const below = {
    ...rules(),
    rules: [{ ...rules().rules[0], operator: "below" }],
  };
  expect(evaluateAlerts(below, { usd: observation(5.6) }).events).toHaveLength(
    1,
  );
});

test("first valid read is neutral, unchanged reads clear deltas, older responses cannot overwrite newer ones", () => {
  const first = quoteUpdate(
    { value: null, reference: null },
    observation(5.5),
    "2026-12-20T13:00:00Z",
  );
  expect(first.delta).toBeNull();
  const changed = quoteUpdate(
    first,
    observation(5.7, "2026-12-20T12:01:00Z"),
    "2026-12-20T13:01:00Z",
  );
  expect(changed.delta).toBeCloseTo(0.2);
  expect(changed.previousValue).toBe(5.5);
  const same = quoteUpdate(
    changed,
    observation(5.7, "2026-12-20T12:02:00Z"),
    "2026-12-20T13:02:00Z",
  );
  expect(same.delta).toBe(0);
  expect(same.changedAt).toBeNull();
  const old = quoteUpdate(
    changed,
    observation(4, "2026-12-19T12:00:00Z"),
    "2026-12-20T13:03:00Z",
  );
  expect(old.value).toBe(5.7);
  expect(old.status).toBe("stale");
});

test("local settings reject incomplete or nonfinite entries and scenario results remain reproducible", () => {
  const valid = {
    id: "scenario-1",
    name: "Soja março",
    product: "soja",
    quantity: 1000,
    cost: 100,
    sell: 140,
    createdAt: "2026-12-20T12:00:00Z",
  };
  expect(
    cleanScenarios({
      scenarios: [null, valid, { ...valid, id: "broken", cost: Infinity }],
      selected: ["missing", "scenario-1", "scenario-1"],
    }).selected,
  ).toEqual(["scenario-1"]);
  expect(scenarioResult(valid)).toEqual({
    revenue: 140000,
    total: 100000,
    profit: 40000,
    margin: (40000 / 140000) * 100,
  });
  expect(
    cleanAlerts({
      rules: [
        null,
        rules().rules[0],
        { id: "bad", currency: "btc", threshold: 0 },
      ],
      events: [null],
    }).rules,
  ).toHaveLength(1);
  expect(
    evaluateAlerts(
      { ...rules(), rules: [{ ...rules().rules[0], enabled: false }] },
      { usd: observation(9) },
    ).events,
  ).toHaveLength(0);
});
