import { todayBR } from "../src/market-data.js";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
const current = () => ({
  USDBRL: {
    bid: "5.5",
    ask: "5.51",
    high: "5.6",
    low: "5.4",
    pctChange: "1.5",
    timestamp: String(Math.floor(Date.now() / 1000) - 60),
  },
  EURBRL: {
    bid: "6.1",
    ask: "6.11",
    high: "6.2",
    low: "6",
    pctChange: "-0.5",
    timestamp: String(Math.floor(Date.now() / 1000) - 60),
  },
});
function commodityPayload(url) {
  const entry = url.includes("/soja.json")
    ? {
        title: "Indicador da Soja Cepea/Esalq - Paraná",
        header: "Valor R$/ Saca de 60 kg",
        value: "157,13",
      }
    : url.includes("/milho.json")
      ? {
          title: "Indicador do Milho Esalq/B3",
          header: "Valor (R$/sc 60 kg)",
          value: "65,73",
        }
      : {
          title: "Indicador do Boi Gordo Esalq / B3",
          header: "à vista R$",
          value: "393,55",
        };
  return {
    tabelas: [
      {
        titulo: entry.title,
        colunas: { "1": "Data", "2": entry.header, "3": "Variação (%)" },
        valores: {
          "1": {
            "1": todayBR().split("-").reverse().join("/"),
            "2": entry.value,
            "3": "0,10%",
          },
        },
      },
    ],
  };
}
async function fixture(page, offline = false) {
  await page.route(/^https:\/\//, (route) => {
    if (offline) return route.abort();
    const url = route.request().url();
    if (url.includes("noticiasagricolas.com.br/cotacoes/"))
      return route.fulfill({ json: commodityPayload(url) });
    if (url.includes("/last/")) return route.fulfill({ json: current() });
    if (url.includes("/daily/"))
      return route.fulfill({
        json: Array.from({ length: 30 }, (_, i) => ({
          timestamp: String(
            Math.floor(Date.now() / 1000) - (29 - i) * 86400 - 60,
          ),
          bid: String((url.includes("EUR-BRL") ? 6 : 5) + i * 0.01),
        })),
      });
    if (url.includes("api.bcb"))
      return route.fulfill({
        json: [
          {
            data: todayBR().split("-").reverse().join("/"),
            valor: url.includes(".432/")
              ? "13.75"
              : url.includes(".4389/")
                ? "13.65"
                : "4.2",
          },
          { data: "01/01/2099", valor: "99" },
        ],
      });
    return route.abort();
  });
}
async function ready(page) {
  await page.goto("/");
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
}
async function navigate(page, name) {
  const mobile = page.getByRole("button", {
    name: "Abrir menu mobile",
    exact: true,
  });
  if (await mobile.isVisible()) await mobile.click();
  await page.getByRole("button", { name, exact: true }).click();
}

test("only retained providers are called, real observations populate all panels and CSV", async ({
  page,
}) => {
  const calls = [],
    errors = [];
  page.on("request", (request) => {
    if (request.url().startsWith("https:")) calls.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await fixture(page);
  await ready(page);
  await expect(page.locator(".gauge-graphic strong")).toHaveText([
    "R$ 5,50",
    "R$ 6,10",
    "13,75%",
    "13,65%",
  ]);
  await expect(page.locator(".donut-center strong")).toHaveText("14");
  await expect(page.locator(".chart-caption")).toContainText(
    "15 OBSERVAÇÕES EM COMUM",
  );
  expect(
    calls.every((url) => url.includes("awesomeapi") || url.includes("api.bcb")),
  ).toBeTruthy();
  expect(calls.some((url) => url.includes("EUR-BRL/30"))).toBeTruthy();
  await page.getByRole("button", { name: "7", exact: true }).click();
  await expect(page.locator(".donut-center strong")).toHaveText("6");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar cotações em CSV" }).click();
  const csv = await readFile(await (await downloaded).path(), "utf8");
  expect(csv.trim().split("\r\n")).toHaveLength(6);
  expect(csv).toContain("Referência publicada");
  expect(csv).not.toContain("AgroDoc");
  expect(csv).not.toContain("Soja");
  await navigate(page, "Taxas & Câmbio");
  await expect(page.locator(".rates-table tbody tr")).toHaveCount(5);
  await expect(page.locator(".rates-table")).toContainText("4,20%");
  await page
    .getByRole("button", { name: "Ver origem de Dólar comercial", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("AwesomeAPI");
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("outage keeps missing values empty without adding synthetic charts", async ({
  page,
}) => {
  await fixture(page, true);
  await ready(page);
  await expect(page.locator(".gauge-graphic strong")).toHaveText([
    "—",
    "—",
    "—",
    "—",
  ]);
  await expect(page.locator(".session-panel .empty-chart")).toBeVisible();
  await expect(page.locator(".direction-panel .empty-chart")).toBeVisible();
  await expect(page.locator(".stats-list strong").first()).toHaveText("00");
  await navigate(page, "Calculadora de Safra");
  await page.getByLabel("Custo por").fill("100");
  await page.getByLabel("Preço de venda por").fill("140");
  await expect(page.locator(".profit-number")).toContainText("40.000,00");
  await expect(page.locator(".profit-details")).toContainText("Indisponível");
});

test("manual crop scenarios survive automatic market polling and theme preference persists", async ({
  page,
}) => {
  await fixture(page);
  await ready(page);
  await navigate(page, "Calculadora de Safra");
  await expect(
    page.getByRole("heading", { name: "Cotações agropecuárias" }),
  ).toBeVisible();
  await expect(
    page.getByRole("article", { name: /Soja: R\$ 157,13/ }),
  ).toContainText("Publicado:");
  await page
    .getByRole("button", {
      name: "Usar cotação de Soja no preço de venda",
    })
    .click();
  await expect(
    page.getByLabel("Preço de venda por saca 60 kg"),
  ).toHaveValue("157.13");
  await expect(page.getByLabel("Preço de venda por")).toHaveValue("157.13");
  await expect(page.locator(".profit-number")).toHaveText("—");
  await page.getByLabel("Custo por").fill("100");
  await page.getByLabel("Preço de venda por").fill("140");
  await expect(page.locator(".profit-number")).toContainText("40.000,00");
  await page.getByLabel("Preço de venda por").fill("80");
  await expect(page.locator(".profit-negative")).toBeVisible();
  await page.clock.install();
  await page.clock.fastForward(61000);
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
  await expect(page.getByLabel("Preço de venda por")).toHaveValue("80");
  await page.getByRole("button", { name: "Milho", exact: true }).click();
  await expect(page.getByLabel("Quantidade")).toHaveValue("1500");
  await expect(page.getByLabel("Preço de venda por")).toHaveValue("");
  await page.getByRole("button", { name: "Ativar tema claro" }).click();
  await page.reload();
  await expect(page.locator(".app-theme")).toHaveClass(/light/);
});

test("refresh control reloads the page and restores saved preferences", async ({
  page,
}) => {
  await fixture(page);
  await ready(page);
  await page.getByRole("button", { name: "Ativar tema claro" }).click();
  const reloaded = page.waitForEvent("load");
  await page.getByRole("button", { name: "Recarregar página" }).click();
  await reloaded;
  await expect(page.locator(".app-theme")).toHaveClass(/light/);
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
});

test("automatic polling updates currency and marks a failed refresh without erasing its timestamp", async ({
  page,
}) => {
  await page.clock.install();
  await fixture(page);
  let count = 0;
  await page.route("**/json/last/**", (route) => {
    count++;
    if (count >= 3) return route.fulfill({ status: 503, json: {} });
    const data = current();
    data.USDBRL.bid = String(5 + count);
    return route.fulfill({ json: data });
  });
  await ready(page);
  const baseline = count;
  await page.clock.fastForward(61000);
  await expect.poll(() => count).toBeGreaterThan(baseline);
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
  await page.clock.fastForward(61000);
  await navigate(page, "Taxas & Câmbio");
  await expect(page.locator(".rates-table tbody tr").first()).toContainText(
    "Consulta falhou",
  );
  await expect(
    page.locator(".rates-table tbody tr").first().locator(".rate-value"),
  ).not.toHaveText("—");
});

test("mobile drawer and native source details support keyboard and restore focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await fixture(page);
  await ready(page);
  const trigger = page.getByRole("button", {
    name: "Abrir menu mobile",
    exact: true,
  });
  await trigger.click();
  await expect(page.getByRole("button", { name: "Fechar menu" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Sobre & APIs", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Fechar menu" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  const gauge = page.getByRole("button", {
    name: /Ver origem de Dólar comercial:/,
  });
  await gauge.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(audit.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(gauge).toBeFocused();
});

test("all sections reflow and meet automated accessibility in both themes", async ({
  page,
}) => {
  test.setTimeout(150000);
  await fixture(page);
  for (const width of [1440, 1000, 892, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await ready(page);
    for (const name of [
      "Visão Geral",
      "Calculadora de Safra",
      "Taxas & Câmbio",
      "Sobre & APIs",
    ]) {
      await navigate(page, name);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      const audit = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        audit.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Ativar tema claro" }).click();
  for (const name of [
    "Visão Geral",
    "Calculadora de Safra",
    "Taxas & Câmbio",
    "Sobre & APIs",
  ]) {
    await navigate(page, name);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
});
