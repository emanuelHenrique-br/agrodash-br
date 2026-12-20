import { test, expect } from "@playwright/test";
import {
  parseFx,
  parseHistory,
  parseMacro,
  number,
  dateBR,
} from "../src/market-data.js";

test("reject malformed, empty and nonfinite numeric values", () => {
  for (const value of [
    null,
    undefined,
    "",
    true,
    [],
    {},
    "12oops",
    "Infinity",
    "1.2.3",
  ])
    expect(number(value)).toBeNull();
  expect(number("12,5")).toBe(12.5);
  expect(number("0")).toBe(0);
});
test("reject invalid calendar dates and future macro references", () => {
  expect(dateBR("31/02/2026")).toBeNull();
  expect(
    parseMacro(
      [
        { data: "18/12/2026", valor: "13.75" },
        { data: "27/01/2027", valor: "99" },
      ],
      "2026-12-20",
    ).value,
  ).toBe(13.75);
  expect(() =>
    parseMacro([{ data: "27/01/2027", valor: "99" }], "2026-12-20"),
  ).toThrow();
  expect(() =>
    parseMacro([{ data: "18/12/2026", valor: "" }], "2026-12-20"),
  ).toThrow();
});
test("currency needs its own timestamp; invalid historical points never become synthetic points", () => {
  const now = Date.parse("2026-12-20T15:00:00Z"),
    timestamp = String((now - 60000) / 1000);
  expect(() => parseFx({ bid: "5.5" }, now)).toThrow();
  expect(() =>
    parseFx({ bid: "5.5", timestamp: String((now + 86400000) / 1000) }, now),
  ).toThrow();
  const points = parseHistory(
    [
      { bid: "5.5", timestamp },
      { bid: "0", timestamp },
      { bid: "5.6", timestamp: "bad" },
    ],
    now,
  );
  expect(points).toHaveLength(1);
  expect(points[0].value).toBe(5.5);
});

test("chart datasets align published dates without filling gaps", async () => {
  const { alignHistory, directionCounts, periodChange } =
    await import("../src/market-analysis.js");
  const usd = [
    { date: "2026-12-01T18:00:00Z", value: 5 },
    { date: "2026-12-02T18:00:00Z", value: 5.1 },
  ];
  const eur = [{ date: "2026-12-02T19:00:00Z", value: 6 }];
  expect(alignHistory(usd, eur, 15)).toEqual([
    { date: "2026-12-02T18:00:00Z", usd: 5.1, eur: 6 },
  ]);
  const direction = directionCounts([
    { value: 1 },
    { value: 2 },
    { value: 2 },
    { value: 1 },
  ]);
  expect(direction.map((item) => item.value)).toEqual([1, 1, 1]);
  expect(periodChange([{ value: 100 }, { value: 110 }])).toBeCloseTo(10);
  expect(periodChange([])).toBeNull();
});

test("only the five retained indicators are requested", async () => {
  const { DEFINITIONS } = await import("../src/market-data.js");
  expect(Object.keys(DEFINITIONS)).toEqual([
    "usd",
    "eur",
    "selic",
    "cdi",
    "ipca",
  ]);
});
