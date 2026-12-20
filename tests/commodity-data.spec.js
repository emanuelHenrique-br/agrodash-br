import { expect, test } from "@playwright/test";
import { COMMODITIES, parseCommodity } from "../src/commodity-data.js";
import { todayBR } from "../src/market-data.js";

const publishedToday = todayBR().split("-").reverse().join("/");

function responseFor(id, value, date = publishedToday) {
  const item = COMMODITIES[id];
  const header =
    id === "soja"
      ? "Valor R$/ Saca de 60 kg"
      : id === "milho"
        ? "Valor (R$/sc 60 kg)"
        : "à vista R$";
  return {
    tabelas: [
      {
        titulo: item.title,
        colunas: { "55": "Data", "56": header, "57": "Variação (%)" },
        valores: {
          "1": { "55": date, "56": value, "57": "0,10%" },
        },
      },
    ],
  };
}

test("parse real CEPEA quote tables and preserve published units and dates", () => {
  expect(parseCommodity(responseFor("soja", "157,13"), "soja")).toMatchObject({
    value: 157.13,
    reference: todayBR(),
  });
  expect(parseCommodity(responseFor("milho", "65,73"), "milho").value).toBe(
    65.73,
  );
  expect(parseCommodity(responseFor("boi", "393,55"), "boi").value).toBe(
    393.55,
  );
});

test("reject missing indicators, invalid numbers, malformed and future dates", () => {
  expect(() => parseCommodity({ tabelas: [] }, "soja")).toThrow();
  expect(() => parseCommodity(responseFor("milho", "s/ cotação"), "milho")).toThrow();
  expect(() => parseCommodity(responseFor("boi", "393,55", "31/02/2026"), "boi")).toThrow();
  expect(() => parseCommodity(responseFor("soja", "157,13", "01/01/2099"), "soja")).toThrow();
});
