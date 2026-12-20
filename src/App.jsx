import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bell,
  ArrowUpRight,
  Calculator,
  CheckCheck,
  Clock3,
  Download,
  ExternalLink,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  TrendingUp,
  WifiOff,
  X,
} from "lucide-react";
import { DEFINITIONS, number, useMarketData } from "./market-data.js";
import {
  MarketDashboard,
  SourceState,
  ChangeBadge,
  indicatorValue,
} from "./Dashboard.jsx";
import { dateLabel, decimal, money } from "./format.js";
import { usePriceAlerts } from "./user-settings.js";
import { PriceAlerts } from "./PriceAlerts.jsx";
import { Scenarios } from "./Scenarios.jsx";
import { CropMarketQuotes } from "./CropMarketQuotes.jsx";

const navigation = [
  { id: "overview", name: "Visão Geral", icon: LayoutDashboard },
  { id: "rates", name: "Taxas & Câmbio", icon: TrendingUp },
  { id: "calculator", name: "Calculadora de Safra", icon: Calculator },
  { id: "about", name: "Sobre & APIs", icon: ShieldCheck },
];
const products = {
  soja: { name: "Soja", unit: "saca 60 kg", qty: "1000" },
  milho: { name: "Milho", unit: "saca 60 kg", qty: "1500" },
  boi: { name: "Boi Gordo", unit: "arroba", qty: "300" },
};
export default function App() {
  const market = useMarketData();
  const { items, loading, online, lastCheck } = market;
  const alerts = usePriceAlerts(items, online);
  const [tab, setTab] = useState("overview"),
    [expanded, setExpanded] = useState(false),
    [toast, setToast] = useState(""),
    [period, setPeriod] = useState(15),
    [inspected, setInspected] = useState(null);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("agrodash-terminal-theme") !== "light";
    } catch {
      return true;
    }
  });
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [product, setProduct] = useState("soja"),
    [quantity, setQuantity] = useState("1000"),
    [cost, setCost] = useState(""),
    [sell, setSell] = useState("");
  const headingRef = useRef(null),
    railRef = useRef(null),
    menuRef = useRef(null),
    mobileMenuRef = useRef(null),
    dialogRef = useRef(null),
    alertsRef = useRef(null);
  useEffect(() => {
    try {
      localStorage.setItem("agrodash-terminal-theme", dark ? "dark" : "light");
    } catch {
      /* Optional storage. */
    }
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const changed = () => setReduced(query.matches);
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    document.title = `${navigation.find((item) => item.id === tab).name} · AgroDash BR`;
  }, [tab]);
  useEffect(() => {
    if (inspected) dialogRef.current.showModal();
  }, [inspected]);
  useEffect(() => {
    if (!alerts.signal) return;
    const first = alerts.signal.events[0];
    setToast(
      alerts.signal.events.length > 1
        ? `${alerts.signal.events.length} limites de câmbio atendidos. Confira os avisos no sino.`
        : `${first.currency === "usd" ? "Dólar" : "Euro"}: limite atendido na última cotação publicada. Confira os avisos no sino.`,
    );
  }, [alerts.signal]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () =>
      [...railRef.current.querySelectorAll("button")].filter(
        (el) => el.getClientRects().length,
      );
    controls()[0]?.focus();
    const keys = (event) => {
      if (event.key === "Escape") {
        setExpanded(false);
        requestAnimationFrame(() =>
          (menuRef.current?.getClientRects().length
            ? menuRef.current
            : mobileMenuRef.current
          )?.focus(),
        );
      }
      if (event.key === "Tab") {
        const list = controls(),
          first = list[0],
          last = list.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", keys);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", keys);
    };
  }, [expanded]);
  const closeMenu = () => {
    setExpanded(false);
    requestAnimationFrame(() =>
      (menuRef.current?.getClientRects().length
        ? menuRef.current
        : mobileMenuRef.current
      )?.focus(),
    );
  };
  const navigate = (id) => {
    setTab(id);
    setExpanded(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const calc = useMemo(() => {
    const q = number(quantity),
      c = number(cost),
      s = number(sell);
    if (q === null || c === null || s === null || q <= 0 || c < 0 || s < 0)
      return null;
    const revenue = q * s,
      total = q * c,
      profit = revenue - total;
    if (![revenue, total, profit].every(Number.isFinite)) return null;
    return {
      revenue,
      total,
      profit,
      margin: revenue > 0 ? (profit / revenue) * 100 : null,
      usd: items.usd.value !== null ? profit / items.usd.value : null,
    };
  }, [quantity, cost, sell, items.usd.value]);
  const chooseProduct = (key) => {
    setProduct(key);
    setQuantity(products[key].qty);
    setCost("");
    setSell("");
  };
  const exportCSV = () => {
    const rows = [
      [
        "Indicador",
        "Valor",
        "Unidade",
        "Referência publicada",
        "Consultado em",
        "Fonte",
        "Estado",
        "Link",
      ],
    ];
    for (const [id, item] of Object.entries(items)) {
      const def = DEFINITIONS[id];
      rows.push([
        def.name,
        item.value,
        def.unit,
        item.reference,
        item.checkedAt,
        def.source,
        item.value === null
          ? "indisponível"
          : item.status === "stale"
            ? "último dado recebido; consulta falhou"
            : "publicado",
        def.url,
      ]);
    }
    const cell = (value) => {
      let text =
        value == null
          ? ""
          : typeof value === "number"
            ? String(value).replace(".", ",")
            : String(value);
      if (typeof value === "string" && /^[=+@-]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const blob = new Blob(
      ["\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n")],
      { type: "text/csv;charset=utf-8;" },
    );
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = `agrodash-br-cotacoes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("CSV exportado com a fonte e a referência dos cinco indicadores.");
  };
  const selected = inspected ? items[inspected] : null;
  return (
    <div className={`app-theme ${dark ? "dark" : "light"}`}>
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo
      </a>
      <div
        role="status"
        aria-live="polite"
        className={toast ? "toast" : "sr-only"}
      >
        {toast && <CheckCheck size={18} />}
        {toast}
      </div>
      <div className="page-shell">
        {expanded && (
          <div
            className="rail-backdrop"
            aria-hidden="true"
            onClick={closeMenu}
          />
        )}
        <div
          className={`terminal-frame ${tab === "overview" ? "is-overview" : ""} ${alerts.unread > 0 ? "has-alerts" : ""}`}
        >
          <aside
            id="sidebar"
            ref={railRef}
            className={`navigation-rail ${expanded ? "expanded" : ""}`}
            role={expanded ? "dialog" : undefined}
            aria-modal={expanded || undefined}
            aria-label="Navegação principal"
          >
            <button
              ref={menuRef}
              className="rail-menu"
              aria-label={expanded ? "Fechar menu" : "Abrir menu"}
              aria-expanded={expanded}
              aria-controls="sidebar"
              onClick={() => (expanded ? closeMenu() : setExpanded(true))}
            >
              {expanded ? <X size={21} /> : <Menu size={21} />}
            </button>
            <nav aria-label="Seções do painel">
              {navigation.map((item) => (
                <button
                  key={item.id}
                  title={item.name}
                  aria-label={item.name}
                  aria-current={tab === item.id ? "page" : undefined}
                  onClick={() => navigate(item.id)}
                >
                  <item.icon size={19} strokeWidth={1.35} />
                  <span>{item.name}</span>
                </button>
              ))}
            </nav>
          </aside>
          <div className="terminal-body" inert={expanded || undefined}>
            <header className="terminal-toolbar">
              <div>
                <button
                  ref={mobileMenuRef}
                  className="mobile-menu"
                  aria-label="Abrir menu mobile"
                  onClick={() => setExpanded(true)}
                >
                  <Menu size={20} />
                </button>
                <h1 ref={headingRef} tabIndex={-1}>
                  {navigation.find((item) => item.id === tab).name}
                </h1>
                <span className="toolbar-separator">/</span>
                <span className="toolbar-context">BRASIL · BRL</span>
              </div>
              <div className="toolbar-actions">
                <span className="auto-indicator">
                  <i />
                  AUTO 60s
                </span>
                <button
                  className="alerts-trigger"
                  title="Alertas de câmbio"
                  aria-label="Abrir alertas de câmbio"
                  aria-describedby="alerts-count-description"
                  onClick={() => alertsRef.current.showModal()}
                >
                  <Bell size={17} />
                  {alerts.unread > 0 && (
                    <span className="alert-count" aria-hidden="true">
                      {alerts.unread > 9 ? "9+" : alerts.unread}
                    </span>
                  )}
                </button>
                <span id="alerts-count-description" className="sr-only">
                  {alerts.unread} avisos novos;{" "}
                  {alerts.rules.filter((rule) => rule.enabled).length} limites
                  ativos
                </span>
                <button
                  title={dark ? "Ativar tema claro" : "Ativar tema escuro"}
                  aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
                  onClick={() => setDark((value) => !value)}
                >
                  {dark ? <Sun size={15} /> : <Moon size={15} />}
                </button>
                <button
                  title="Exportar CSV"
                  aria-label="Exportar cotações em CSV"
                  onClick={exportCSV}
                >
                  <Download size={15} />
                </button>
                <button
                  title="Recarregar página"
                  className="refresh-control"
                  aria-label="Recarregar página"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={15} />
                </button>
              </div>
            </header>
            <main id="main-content">
              {alerts.unread > 0 && (
                <div className="limit-notice">
                  <Bell size={17} />
                  <span>
                    {alerts.unread}{" "}
                    {alerts.unread === 1
                      ? "aviso de limite de câmbio"
                      : "avisos de limites de câmbio"}
                  </span>
                  <button onClick={() => alertsRef.current.showModal()}>
                    Ver avisos
                  </button>
                </div>
              )}
              {!online && (
                <div className="offline-banner" role="alert">
                  <WifiOff size={15} />
                  Sem conexão. Os últimos dados recebidos mantêm suas
                  referências; reconecte para atualizar.
                </div>
              )}
              {tab === "overview" && (
                <MarketDashboard
                  market={market}
                  period={period}
                  setPeriod={setPeriod}
                  inspect={setInspected}
                  reduced={reduced}
                />
              )}
              {tab === "rates" && (
                <section className="panel details-panel">
                  <div className="section-heading">
                    <div>
                      <span className="micro-label">FONTE E REFERÊNCIA</span>
                      <h2>Câmbio, juros e inflação.</h2>
                    </div>
                    <ShieldCheck size={23} strokeWidth={1.3} />
                  </div>
                  <div
                    className="table-scroll"
                    role="region"
                    aria-label="Indicadores econômicos"
                    tabIndex={0}
                  >
                    <table className="rates-table">
                      <caption className="sr-only">
                        Cinco indicadores com valores recebidos das fontes
                      </caption>
                      <thead>
                        <tr>
                          <th>Indicador</th>
                          <th>Valor</th>
                          <th>Unidade</th>
                          <th>Referência publicada</th>
                          <th>Estado</th>
                          <th>
                            <span className="sr-only">Origem</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.keys(items).map((id) => (
                          <tr key={id}>
                            <th scope="row">
                              {DEFINITIONS[id].name}
                              <small>{DEFINITIONS[id].source}</small>
                            </th>
                            <td className="rate-value">
                              {indicatorValue(id, items[id])}
                              <ChangeBadge id={id} item={items[id]} />
                            </td>
                            <td>{DEFINITIONS[id].unit}</td>
                            <td>
                              {dateLabel(
                                items[id].reference,
                                DEFINITIONS[id].kind === "fx",
                              )}
                            </td>
                            <td>
                              <SourceState item={items[id]} />
                            </td>
                            <td>
                              <button
                                className="table-source"
                                aria-label={`Ver origem de ${DEFINITIONS[id].name}`}
                                onClick={() => setInspected(id)}
                              >
                                <ArrowUpRight size={17} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rate-extras">
                    {["usd", "eur"].map((id) => (
                      <div key={id}>
                        <span>{DEFINITIONS[id].symbol}</span>
                        <dl>
                          {[
                            ["Compra", items[id].value],
                            ["Venda", items[id].ask],
                            ["Máxima", items[id].high],
                            ["Mínima", items[id].low],
                          ].map(([label, value]) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{money(value ?? null, 4)}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ))}
                  </div>
                  <p className="source-note">
                    A data é a da publicação, não a do acesso. CDI anualizado e
                    Selic são taxas anuais; IPCA é o acumulado em 12 meses. São
                    referências distintas, mesmo quando expressas em percentual.
                  </p>
                </section>
              )}
              {tab === "calculator" && (
                <div className="calculator-grid">
                  <CropMarketQuotes
                    selected={product}
                    onUse={(key, value) => {
                      if (product !== key) chooseProduct(key);
                      setSell(String(value));
                    }}
                  />
                  <section className="panel calculator-form">
                    <span className="micro-label">SIMULAÇÃO MANUAL</span>
                    <h2>Calculadora de safra.</h2>
                    <p>
                      Consulte referências diárias para soja, milho e boi.
                      Selecione uma cotação para usá-la no preço de venda; os
                      custos continuam manuais.
                    </p>
                    <fieldset>
                      <legend>Produto</legend>
                      <div className="product-options">
                        {Object.keys(products).map((key) => (
                          <button
                            key={key}
                            aria-pressed={key === product}
                            onClick={() => chooseProduct(key)}
                          >
                            {products[key].name}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <label htmlFor="calc-qty">
                      Quantidade <span>{products[product].unit}</span>
                    </label>
                    <input
                      id="calc-qty"
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                    <label htmlFor="calc-cost">
                      Custo por {products[product].unit} <span>R$</span>
                    </label>
                    <input
                      id="calc-cost"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="Informe seu custo"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                    />
                    <label htmlFor="calc-price">
                      Preço de venda por {products[product].unit}{" "}
                      <span>R$</span>
                    </label>
                    <input
                      id="calc-price"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="Informe seu preço de venda"
                      value={sell}
                      onChange={(e) => setSell(e.target.value)}
                    />
                    <p className="simulation-note">
                      <ShieldCheck size={15} />
                      O custo é informado por você. O preço de venda pode ser
                      digitado ou preenchido com a cotação de referência; a
                      simulação não garante resultado.
                    </p>
                  </section>
                  <div className="calculator-results">
                    <div className="result-grid">
                      <article className="panel">
                        <span>RECEITA BRUTA</span>
                        <strong>{calc ? money(calc.revenue) : "—"}</strong>
                        <small>Quantidade × preço de venda</small>
                      </article>
                      <article className="panel">
                        <span>CUSTO TOTAL</span>
                        <strong>{calc ? money(calc.total) : "—"}</strong>
                        <small>Quantidade × custo unitário</small>
                      </article>
                    </div>
                    <section
                      className={`panel profit-panel ${calc?.profit < 0 ? "profit-negative" : ""}`}
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      <span className="micro-label">
                        {calc?.profit < 0
                          ? "PREJUÍZO ESTIMADO"
                          : "RESULTADO ESTIMADO"}
                      </span>
                      <strong className="profit-number">
                        {calc ? money(calc.profit) : "—"}
                      </strong>
                      <p>
                        {calc
                          ? "Projeção do cenário informado por você."
                          : "Informe quantidade, custo e preço para calcular."}
                      </p>
                      <div className="profit-details">
                        <div>
                          <span>MARGEM</span>
                          <strong>
                            {calc?.margin != null
                              ? `${decimal(calc.margin, 1)}%`
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span>EQUIVALENTE EM USD</span>
                          <strong>
                            {calc?.usd != null
                              ? `US$ ${decimal(calc.usd)}`
                              : "Indisponível"}
                          </strong>
                        </div>
                      </div>
                      <p className="source-note">
                        {items.usd.value !== null
                          ? `Conversão USD/BRL: ${dateLabel(items.usd.reference, true)}. ${items.usd.status === "stale" ? "Última consulta falhou." : ""}`
                          : "Sem câmbio confirmado, a conversão permanece indisponível."}{" "}
                        Inclua no custo os tributos, frete e despesas aplicáveis
                        ao seu cenário.
                      </p>
                    </section>
                  </div>
                  <Scenarios
                    draft={{
                      product,
                      quantity: number(quantity),
                      cost: number(cost),
                      sell: number(sell),
                    }}
                    valid={!!calc}
                    products={products}
                    onNotice={setToast}
                    onLoad={(scenario) => {
                      setProduct(scenario.product);
                      setQuantity(String(scenario.quantity));
                      setCost(String(scenario.cost));
                      setSell(String(scenario.sell));
                    }}
                  />
                </div>
              )}
              {tab === "about" && (
                <div className="about-grid">
                  <section className="panel about-intro">
                    <ShieldCheck size={32} strokeWidth={1.2} />
                    <span className="micro-label">DADOS COM ORIGEM</span>
                    <h2>
                      O dado certo.
                      <br />A referência à vista.
                    </h2>
                    <p>
                      O painel principal mantém cinco indicadores financeiros:
                      dólar, euro, Selic, CDI e IPCA. Na calculadora, soja,
                      milho e boi têm indicadores diários de referência do
                      CEPEA/ESALQ, exibidos com fonte e data publicadas.
                    </p>
                    <p>
                      Nenhum serviço externo garante disponibilidade absoluta.
                      Se uma fonte falhar, preservamos apenas o último dado
                      recebido, sua data e o aviso de falha. Sem dado anterior,
                      o valor fica vazio.
                    </p>
                  </section>
                  <section className="panel source-catalog">
                    <h2>FONTES & PERIODICIDADE</h2>
                    <article>
                      <span className="catalog-number">01</span>
                      <div>
                        <h3>AwesomeAPI</h3>
                        <p>
                          Câmbio consultado a cada 60 segundos; históricos USD e
                          EUR a cada 15 minutos. O acesso público pode ter
                          cache. A referência original fica preservada em fins
                          de semana e feriados.
                        </p>
                        <a
                          href="https://docs.awesomeapi.com.br/api-de-moedas"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Documentação <ExternalLink size={12} />
                        </a>
                      </div>
                    </article>
                    <article>
                      <span className="catalog-number">02</span>
                      <div>
                        <h3>Banco Central do Brasil</h3>
                        <p>
                          Selic meta: SGS 432. CDI anualizado: 4389. IPCA
                          acumulado em 12 meses: 13522. Consulta por período até
                          hoje, a cada hora. Referências futuras são rejeitadas.
                        </p>
                        <a
                          href={DEFINITIONS.selic.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Consultar origem <ExternalLink size={12} />
                        </a>
                      </div>
                    </article>
                    <article>
                      <span className="catalog-number">03</span>
                      <div>
                        <h3>CEPEA/ESALQ · via Notícias Agrícolas</h3>
                        <p>
                          Indicadores diários de soja no Paraná, milho ESALQ/B3
                          e boi gordo à vista em SP. Consultas na calculadora a
                          cada cinco minutos; cada valor preserva sua data
                          publicada.
                        </p>
                        <a
                          href="https://www.noticiasagricolas.com.br/widgets/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Endpoints, cache e termos <ExternalLink size={12} />
                        </a>
                      </div>
                    </article>
                    <p className="source-note">
                      Consultas pausam com a aba oculta. Ao voltar ou recuperar
                      a conexão, o painel consulta as fontes cujos intervalos
                      venceram. Cada requisição tem limite de espera de 12
                      segundos.
                    </p>
                  </section>
                  <section className="panel audit-panel">
                    <h2>REFERÊNCIAS PUBLICADAS</h2>
                    {Object.keys(items).map((id) => (
                      <button key={id} onClick={() => setInspected(id)}>
                        <span>
                          {DEFINITIONS[id].name}
                          <small>{dateLabel(items[id].reference)}</small>
                        </span>
                        <SourceState item={items[id]} />
                        <ArrowUpRight size={14} />
                      </button>
                    ))}
                  </section>
                </div>
              )}
            </main>
            <footer>
              <span>
                <i className={online ? "online-dot" : "offline-dot"} />
                {loading
                  ? "CONSULTANDO FONTES"
                  : online
                    ? "MONITOR AUTOMÁTICO"
                    : "SEM CONEXÃO"}
              </span>
              <span>
                {lastCheck
                  ? `CONSULTA ${dateLabel(lastCheck, true)}`
                  : "AGUARDANDO PRIMEIRA CONSULTA"}
                <span className="footer-providers"> · AWESOMEAPI / BCB</span>
              </span>
            </footer>
          </div>
        </div>
      </div>
      <dialog
        ref={dialogRef}
        className="source-dialog"
        aria-labelledby="source-title"
        onClose={() => setInspected(null)}
      >
        {selected && (
          <>
            <div className="dialog-top">
              <span className="micro-label">ORIGEM DO INDICADOR</span>
              <button
                aria-label="Fechar detalhes da fonte"
                onClick={() => dialogRef.current.close()}
              >
                <X size={20} />
              </button>
            </div>
            <h2 id="source-title">{DEFINITIONS[inspected].name}</h2>
            <strong className="dialog-price">
              {indicatorValue(inspected, selected)}
            </strong>
            <SourceState item={selected} />
            <dl>
              <div>
                <dt>Fonte</dt>
                <dd>{DEFINITIONS[inspected].source}</dd>
              </div>
              <div>
                <dt>Referência publicada</dt>
                <dd>
                  {dateLabel(
                    selected.reference,
                    DEFINITIONS[inspected].kind === "fx",
                  )}
                </dd>
              </div>
              <div>
                <dt>Última consulta</dt>
                <dd>{dateLabel(selected.checkedAt, true)}</dd>
              </div>
              {selected.status === "verified" &&
                selected.delta != null &&
                selected.delta !== 0 && (
                  <div>
                    <dt>Valor na consulta válida anterior</dt>
                    <dd>
                      {DEFINITIONS[inspected].kind === "fx"
                        ? money(selected.previousValue, 4)
                        : `${decimal(selected.previousValue)}%`}
                      <small className="previous-reference">
                        {dateLabel(
                          selected.previousReference,
                          DEFINITIONS[inspected].kind === "fx",
                        )}
                      </small>
                    </dd>
                  </div>
                )}
              <div>
                <dt>Unidade</dt>
                <dd>{DEFINITIONS[inspected].unit}</dd>
              </div>
              <div>
                <dt>Publicação</dt>
                <dd>{DEFINITIONS[inspected].cadence}</dd>
              </div>
            </dl>
            {selected.error && (
              <p className="dialog-error">
                {selected.error}{" "}
                {selected.value !== null
                  ? "O valor exibido é o último recebido, com a data original."
                  : "Nenhum preço foi inserido para preencher a lacuna."}{" "}
                Recarregue a página ou aguarde o próximo ciclo automático.
              </p>
            )}
            <a
              className="primary-button"
              href={DEFINITIONS[inspected].url}
              target="_blank"
              rel="noreferrer"
            >
              Abrir fonte <ExternalLink size={14} />
            </a>
          </>
        )}
      </dialog>
      <PriceAlerts alerts={alerts} dialogRef={alertsRef} />
    </div>
  );
}
