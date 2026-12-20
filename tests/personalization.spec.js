import { todayBR } from "../src/market-data.js";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

async function setup(page) {
  let bid = 5.5;
  await page.route(/^https:\/\//, (route) => {
    const url = route.request().url();
    if (url.includes("noticiasagricolas.com.br/cotacoes/"))
      return route.fulfill({ json: commodityPayload(url) });
    if (url.includes("/last/"))
      return route.fulfill({
        json: {
          USDBRL: {
            bid: String(bid),
            ask: String(bid + 0.01),
            high: "6",
            low: "5",
            pctChange: "1",
            timestamp: String(Math.floor(Date.now() / 1000) - 5),
          },
          EURBRL: {
            bid: "6.1",
            ask: "6.11",
            high: "6.2",
            low: "6",
            pctChange: "0",
            timestamp: String(Math.floor(Date.now() / 1000) - 5),
          },
        },
      });
    if (url.includes("/daily/"))
      return route.fulfill({
        json: Array.from({ length: 15 }, (_, i) => ({
          bid: String((url.includes("EUR") ? 6 : 5) + i * 0.01),
          timestamp: String(
            Math.floor(Date.now() / 1000) - (14 - i) * 86400 - 5,
          ),
        })),
      });
    return route.fulfill({
      json: [
        {
          data: todayBR().split("-").reverse().join("/"),
          valor: url.includes(".13522/") ? "4.2" : "13.75",
        },
      ],
    });
  });
  await page.goto("/");
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
  return {
    price: (value) => {
      bid = value;
    },
  };
}
async function refresh(page) {
  await page.clock.fastForward(61000);
  await expect(page.locator("footer")).toContainText("MONITOR AUTOMÁTICO");
}
async function calculator(page) {
  const mobile = page.getByRole("button", {
    name: "Abrir menu mobile",
    exact: true,
  });
  if (await mobile.isVisible()) await mobile.click();
  await page
    .getByRole("button", { name: "Calculadora de Safra", exact: true })
    .click();
}
async function save(page, name, price) {
  await page.getByLabel("Custo por").fill("100");
  await page.getByLabel("Preço de venda por").fill(price);
  await page.getByLabel("Nome do cenário").fill(name);
  await page
    .getByRole("button", { name: "Salvar cenário atual", exact: true })
    .click();
}

test("threshold alerts and change badges fire once, persist and can be paused", async ({
  page,
}) => {
  await page.clock.install();
  const control = await setup(page);
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await page.getByLabel("Limite em reais").fill("5.6");
  await page.getByRole("button", { name: "Criar alerta", exact: true }).click();
  await expect(page.locator(".alert-rules")).toContainText(
    "Aguardando o limite",
  );
  await page.keyboard.press("Escape");
  control.price(5.7);
  await refresh(page);
  await expect(
    page.locator(".gauge").first().locator(".quote-change"),
  ).toContainText("+R$");
  await expect(page.locator(".limit-notice")).toContainText("1 aviso");
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await expect(page.locator(".alert-history article")).toHaveCount(1);
  await expect(page.locator(".alert-history")).toContainText("Publicação:");
  await page.keyboard.press("Escape");
  await refresh(page);
  await expect(
    page.locator(".gauge").first().locator(".quote-change"),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await expect(page.locator(".alert-history article")).toHaveCount(1);
  await page.getByRole("button", { name: "Marcar como lidos" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".limit-notice")).toHaveCount(0);
  control.price(5.4);
  await refresh(page);
  control.price(5.8);
  await refresh(page);
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await expect(page.locator(".alert-history article")).toHaveCount(2);
  await page.getByRole("button", { name: /Pausar alerta de Dólar/ }).click();
  await expect(page.locator(".alert-rules")).toContainText("Pausado");
  await page.reload();
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await expect(page.locator(".alert-history article")).toHaveCount(2);
  await expect(page.locator(".alert-rules")).toContainText("Pausado");
});

test("scenarios compare saved premises, load unchanged, persist and support undo", async ({
  page,
}) => {
  await setup(page);
  await calculator(page);
  await save(page, "Venda planejada", "140");
  await save(page, "Venda alternativa", "150");
  await expect(page.locator(".scenario-list>li")).toHaveCount(2);
  await expect(page.locator(".comparison-table")).toContainText("40.000,00");
  await expect(page.locator(".comparison-table")).toContainText("50.000,00");
  await page.getByLabel("Preço de venda por").fill("999");
  await expect(page.locator(".comparison-table")).not.toContainText("999");
  await page
    .getByRole("button", { name: "Carregar Venda planejada", exact: true })
    .click();
  await expect(page.getByLabel("Preço de venda por")).toHaveValue("140");
  await page.reload();
  await calculator(page);
  await expect(page.locator(".scenario-list>li")).toHaveCount(2);
  await expect(page.locator(".comparison-table")).toContainText("40.000,00");
  await page
    .getByRole("button", {
      name: "Remover cenário Venda alternativa",
      exact: true,
    })
    .click();
  await expect(page.locator(".scenario-list>li")).toHaveCount(1);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(page.locator(".scenario-list>li")).toHaveCount(2);
  await page.getByLabel("Nome do cenário").fill("Venda planejada");
  await page
    .getByRole("button", { name: "Salvar cenário atual", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Preencha");
});

test("alert settings and populated scenario comparison stay accessible on mobile and light theme", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 900 });
  await setup(page);
  await calculator(page);
  await save(page, "Base", "140");
  await save(page, "Alternativa", "150");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  for (const light of [false, true]) {
    if (light)
      await page.getByRole("button", { name: "Ativar tema claro" }).click();
    let audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
    await page.getByLabel("Avisar quando").selectOption("below");
    await page.getByLabel("Limite em reais").fill("5.8");
    await page
      .getByRole("button", { name: "Criar alerta", exact: true })
      .click();
    await expect(page.locator(".alert-rules")).toContainText("Dólar");
    audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    await page.keyboard.press("Escape");
  }
});

test("scenario comparison limit and fractional quantities remain explicit", async ({
  page,
}) => {
  await setup(page);
  await calculator(page);
  await page.getByLabel("Quantidade").fill("1000.5");
  await save(page, "Fracionado", "140");
  await expect(page.locator(".comparison-table")).toContainText("1.000,5");
  await save(page, "Segundo", "150");
  await save(page, "Terceiro", "160");
  await save(page, "Quarto", "170");
  await expect(page.locator(".comparison-table thead th")).toHaveCount(4);
  await page
    .getByRole("checkbox", { name: "Comparar Quarto", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("três cenários");
  await expect(
    page.getByRole("checkbox", { name: "Comparar Quarto", exact: true }),
  ).not.toBeChecked();
  await page.getByLabel("Nome do cenário").fill("Segundo");
  await page
    .getByRole("button", { name: "Salvar cenário atual", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Já existe");
  await expect(page.locator(".scenario-list>li")).toHaveCount(4);
});

test("blocked storage is explained without preventing session-only settings", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException("Storage blocked", "QuotaExceededError");
    };
  });
  await setup(page);
  await page.getByRole("button", { name: "Abrir alertas de câmbio" }).click();
  await expect(page.getByRole("alert")).toContainText("não permitiu salvar");
  await page.getByLabel("Limite em reais").fill("6");
  await page.getByRole("button", { name: "Criar alerta", exact: true }).click();
  await expect(page.locator(".alert-rules>li")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await calculator(page);
  await save(page, "Somente sessão", "140");
  await expect(page.locator(".scenario-list>li")).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("não permitiu salvar");
});
