import { useRef } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  ArrowDownRight,
  X,
  Activity,
  ShieldCheck,
  Database,
  Clock3,
} from "lucide-react";
import { DEFINITIONS } from "./market-data.js";
import {
  alignHistory,
  directionCounts,
  periodChange,
} from "./market-analysis.js";
import { money, decimal, dateLabel } from "./format.js";

export const indicatorValue = (id, item) =>
  DEFINITIONS[id].kind === "fx"
    ? money(item.value)
    : item.value === null
      ? "—"
      : `${decimal(item.value)}%`;
export function SourceState({ item }) {
  const state =
    item.status === "loading"
      ? "Consultando"
      : item.value === null
        ? "Sem dado"
        : item.status === "stale"
          ? "Consulta falhou"
          : "Publicado";
  return (
    <span
      className={`source-state ${item.status === "stale" ? "warning" : ""}`}
    >
      <i aria-hidden="true" />
      {state}
    </span>
  );
}
export function ChangeBadge({ id, item }) {
  const isFx = DEFINITIONS[id].kind === "fx";
  if (
    item.status !== "verified" ||
    item.delta == null ||
    item.delta === 0 ||
    (isFx && Math.round(Math.abs(item.delta) * 100) === 0)
  )
    return null;
  const positive = item.delta > 0;
  const label =
    DEFINITIONS[id].kind === "fx"
      ? `${positive ? "+" : ""}${money(item.delta)}`
      : `${positive ? "+" : ""}${decimal(item.delta)} p.p.`;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      key={item.changedAt}
      className={`quote-change ${positive ? "increased" : "decreased"}`}
      title={`Consulta válida anterior: ${DEFINITIONS[id].kind === "fx" ? money(item.previousValue) : `${decimal(item.previousValue)}%`}`}
    >
      <Icon size={13} />
      <span>
        {label}
        <small>vs. consulta anterior</small>
      </span>
    </span>
  );
}
const tooltipStyle = {
  background: "var(--tooltip)",
  border: "1px solid var(--border)",
  borderRadius: 5,
  color: "var(--text)",
  fontSize: 11,
};
function EmptyChart({ loading = false }) {
  return (
    <div className="empty-chart">
      <Activity size={25} strokeWidth={1.2} />
      <strong>
        {loading ? "Consultando a fonte" : "Aguardando observações válidas"}
      </strong>
      <span>
        Novas tentativas são automáticas. O botão no topo recarrega a página.
      </span>
    </div>
  );
}
export function Gauge({ id, item, inspect }) {
  const value = item.value;
  const ceiling = DEFINITIONS[id].kind === "fx" ? 10 : 25;
  const maximum =
    value === null ? ceiling : Math.max(ceiling, Math.ceil(value / 5) * 5);
  const fill =
    value === null ? 0 : Math.max(0, Math.min(100, (value / maximum) * 100));
  return (
    <button
      className={`gauge ${item.status === "verified" && item.delta != null && item.delta !== 0 ? "has-change" : ""}`}
      onClick={() => inspect(id)}
      aria-label={`Ver origem de ${DEFINITIONS[id].name}: ${indicatorValue(id, item)}`}
    >
      <div className="gauge-graphic">
        <svg viewBox="0 0 200 112" aria-hidden="true">
          <path
            className="gauge-track"
            d="M18 102 A82 82 0 0 1 182 102"
            pathLength="100"
          />
          <path
            className="gauge-fill"
            d="M18 102 A82 82 0 0 1 182 102"
            pathLength="100"
            strokeDasharray={`${fill} 100`}
          />
          <path
            className="gauge-divisions"
            d="M18 102 A82 82 0 0 1 182 102"
            pathLength="100"
            strokeDasharray=".8 24.2"
          />
        </svg>
        <strong>{indicatorValue(id, item)}</strong>
      </div>
      <span className="gauge-label">{DEFINITIONS[id].name}</span>
      <span className="gauge-scale">
        Escala 0–{maximum} {DEFINITIONS[id].unit}
      </span>
      {item.reference && (
        <time
          className="gauge-reference"
          dateTime={item.reference}
          title={dateLabel(item.reference, DEFINITIONS[id].kind === "fx")}
        >
          Ref. {dateLabel(item.reference)}
        </time>
      )}
      <span className="change-slot">
        <ChangeBadge id={id} item={item} />
      </span>
    </button>
  );
}
function PanelTitle({ title, children }) {
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function MarketDashboard({
  market,
  period,
  setPeriod,
  inspect,
  reduced,
}) {
  const historyDialog = useRef(null);
  const { items, history, eurHistory } = market;
  const dollars = history.points.slice(-period),
    euros = eurHistory.points.slice(-period);
  const comparison = alignHistory(history.points, eurHistory.points, period);
  const distribution = directionCounts(dollars),
    total = distribution.reduce((sum, item) => sum + item.value, 0);
  const macro = ["selic", "cdi", "ipca"]
    .filter((id) => items[id].value !== null)
    .map((id) => ({
      id,
      name: { selic: "Selic meta", cdi: "CDI anual.", ipca: "IPCA 12m" }[id],
      value: items[id].value,
    }));
  const received = Object.values(items).filter(
    (item) => item.value !== null,
  ).length;
  const successful = Object.values(items).filter(
    (item) => item.value !== null && item.status !== "stale",
  ).length;
  const infoRows = [
    {
      icon: Database,
      value: received,
      label: "INDICADORES",
      detail: `de ${Object.keys(items).length} indicadores`,
    },
    {
      icon: ShieldCheck,
      value: successful,
      label: "RESPOSTAS VÁLIDAS",
      detail: "na última consulta",
    },
    {
      icon: Clock3,
      value: history.points.length,
      label: "HISTÓRICO USD",
      detail: "observações publicadas",
    },
  ];
  return (
    <div className="dashboard-grid">
      <section
        className="gauge-strip panel"
        aria-label="Indicadores de câmbio e juros"
      >
        {["usd", "eur", "selic", "cdi"].map((id) => (
          <Gauge key={id} id={id} item={items[id]} inspect={inspect} />
        ))}
      </section>
      <section className="session-panel panel">
        <PanelTitle title="EVOLUÇÃO DO CÂMBIO">
          <div className="chart-controls">
            <div className="legend">
              <span>
                <i className="legend-teal" />
                DÓLAR
              </span>
              <span>
                <i className="legend-mint" />
                EURO
              </span>
            </div>
            <div className="period-switch" aria-label="Observações do gráfico">
              {[7, 15, 30].map((count) => (
                <button
                  key={count}
                  aria-pressed={period === count}
                  onClick={() => setPeriod(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        </PanelTitle>
        <p className="panel-subtitle">
          VALOR DE 1 UNIDADE EM REAIS · ÚLTIMAS OBSERVAÇÕES COM DATA EM COMUM
        </p>
        <div className="bar-canvas">
          {comparison.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparison}
                margin={{ top: 12, right: 0, bottom: 0, left: -20 }}
                barGap={2}
              >
                <CartesianGrid
                  stroke="var(--grid)"
                  strokeDasharray="2 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => dateLabel(v).slice(0, 5)}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={12}
                />
                <YAxis
                  tickFormatter={(v) => decimal(v, 0)}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(v) => dateLabel(v)}
                  formatter={(v, name) => [
                    money(v),
                    name === "usd" ? "Dólar" : "Euro",
                  ]}
                  cursor={{ fill: "var(--hover)" }}
                />
                <Bar
                  isAnimationActive={!reduced}
                  dataKey="usd"
                  fill="var(--teal)"
                  maxBarSize={18}
                />
                <Bar
                  isAnimationActive={!reduced}
                  dataKey="eur"
                  fill="var(--mint)"
                  maxBarSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart
              loading={
                history.status === "loading" || eurHistory.status === "loading"
              }
            />
          )}
        </div>
        <div className="chart-caption">
          <span>
            FONTE: AWESOMEAPI{" "}
            <button
              className="history-button"
              disabled={!comparison.length}
              onClick={() => historyDialog.current.showModal()}
            >
              Ver dados
            </button>
          </span>
          <span>
            {comparison.length} OBSERVAÇÕES EM COMUM
            {history.status === "stale" || eurHistory.status === "stale"
              ? " · CONSULTA FALHOU"
              : ""}
          </span>
        </div>
      </section>
      <section className="direction-panel panel">
        <div className="donut-heading">
          <h2>DIREÇÃO DO DÓLAR</h2>
          <p>VARIAÇÃO ENTRE OBSERVAÇÕES</p>
        </div>
        <div className="donut-canvas">
          {total > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    isAnimationActive={!reduced}
                    data={distribution.filter((item) => item.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="59%"
                    outerRadius="87%"
                    startAngle={90}
                    endAngle={-270}
                    stroke="var(--surface)"
                    strokeWidth={1}
                    label={({
                      cx,
                      cy,
                      midAngle,
                      innerRadius,
                      outerRadius,
                      percent,
                    }) => {
                      if (percent < 0.06) return null;
                      const radius =
                        innerRadius + (outerRadius - innerRadius) / 2;
                      const angle = (-midAngle * Math.PI) / 180;
                      return (
                        <text
                          x={cx + radius * Math.cos(angle)}
                          y={cy + radius * Math.sin(angle)}
                          fill="#15152f"
                          fontSize={12}
                          fontWeight={600}
                          textAnchor="middle"
                          dominantBaseline="central"
                        >{`${Math.round(percent * 100)}%`}</text>
                      );
                    }}
                    labelLine={false}
                  >
                    {distribution
                      .filter((item) => item.value > 0)
                      .map((item) => (
                        <Cell
                          key={item.name}
                          fill={item.color}
                          aria-label={`${item.name}: ${item.value} intervalos`}
                        />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${value} intervalos`, "Contagem"]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <span>VARIAÇÕES</span>
                <strong>{total}</strong>
              </div>
            </>
          ) : (
            <EmptyChart loading={history.status === "loading"} />
          )}
        </div>
        <ul className="donut-legend">
          {distribution.map((item) => (
            <li key={item.name}>
              <span>
                <i style={{ background: item.color }} />
                {item.name}
              </span>
              <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
        <p className="donut-note">
          Contagem calculada das cotações recebidas. Não representa previsão de
          mercado.
        </p>
      </section>
      <div className="lower-left">
        <section className="macro-panel panel">
          <PanelTitle title="INDICADORES ECONÔMICOS">
            <span className="micro-label">TAXAS DE REFERÊNCIA</span>
          </PanelTitle>
          <div className="macro-canvas">
            {macro.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={macro}
                  layout="vertical"
                  margin={{ top: 8, right: 44, left: -5, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--grid)"
                    strokeDasharray="2 5"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={88}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => [`${decimal(v)}%`, "Referência"]}
                  />
                  <Bar
                    isAnimationActive={!reduced}
                    dataKey="value"
                    barSize={18}
                    label={{
                      position: "right",
                      formatter: (v) => `${decimal(v)}%`,
                      fill: "var(--text)",
                      fontSize: 11,
                    }}
                  >
                    {macro.map((item, index) => (
                      <Cell
                        key={item.id}
                        fill={
                          ["var(--teal)", "var(--mint)", "var(--ice)"][index]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart loading={items.selic.status === "loading"} />
            )}
          </div>
          <div className="macro-links">
            {["selic", "cdi", "ipca"].map((id) => (
              <button key={id} onClick={() => inspect(id)}>
                {DEFINITIONS[id].symbol}
                <span>
                  {items[id].reference
                    ? dateLabel(items[id].reference)
                    : "Sem referência"}
                </span>
                <ArrowUpRight size={11} />
              </button>
            ))}
          </div>
        </section>
        <section className="stats-panel panel">
          <PanelTitle title="DADOS & ORIGEM" />
          <div className="stats-list">
            {infoRows.map((row) => (
              <div key={row.label}>
                <span className="stat-icon">
                  <row.icon size={20} strokeWidth={1.2} />
                </span>
                <div>
                  <span>{row.label}</span>
                  <strong>{row.value.toString().padStart(2, "0")}</strong>
                  <small>{row.detail}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="sparks-column">
        {[
          ["usd", dollars, history],
          ["eur", euros, eurHistory],
        ].map(([id, points, state]) => (
          <section className="spark-panel panel" key={id}>
            <div className="spark-heading">
              <div>
                <span>{DEFINITIONS[id].symbol} · HISTÓRICO</span>
                <strong>
                  {points.length ? money(points.at(-1).value) : "—"}
                </strong>
              </div>
              <span
                className={`spark-change ${periodChange(points) < 0 ? "negative" : ""}`}
              >
                {periodChange(points) === null
                  ? "—"
                  : `${periodChange(points) > 0 ? "+" : ""}${decimal(periodChange(points))}%`}
              </span>
            </div>
            <div className="spark-canvas">
              {points.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={points}
                    margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
                  >
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelFormatter={(_, payload) =>
                        payload?.[0] ? dateLabel(payload[0].payload.date) : ""
                      }
                  formatter={(v) => [money(v), DEFINITIONS[id].symbol]}
                    />
                    <Area
                      isAnimationActive={!reduced}
                      type="linear"
                      dataKey="value"
                      stroke="var(--mint)"
                      fill="var(--mint)"
                      fillOpacity={0.22}
                      strokeWidth={1.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <span className="spark-empty">
                  {state.status === "loading"
                    ? "Consultando histórico…"
                    : "Histórico indisponível"}
                </span>
              )}
            </div>
            <div className="spark-caption">
              {state.status === "stale"
                ? "CONSULTA FALHOU · ÚLTIMO HISTÓRICO"
                : points.length
                  ? `REF. ${dateLabel(points.at(-1).date)} · ${points.length} OBS.`
                  : "SEM PONTOS SINTÉTICOS"}
            </div>
          </section>
        ))}
      </div>
      <dialog
        ref={historyDialog}
        className="source-dialog history-dialog"
        aria-labelledby="history-title"
      >
        <div className="dialog-top">
          <span className="micro-label">
            OBSERVAÇÕES RECEBIDAS · AWESOMEAPI
          </span>
          <button
            aria-label="Fechar histórico"
            onClick={() => historyDialog.current.close()}
          >
            <X size={20} />
          </button>
        </div>
        <h2 id="history-title">Histórico de câmbio</h2>
        <p className="source-note">
          Datas com observações de ambas as moedas. Nenhum valor ausente é
          preenchido.
        </p>
        <div className="table-scroll">
          <table className="history-table">
            <caption className="sr-only">
              Cotações USD/BRL e EUR/BRL publicadas
            </caption>
            <thead>
              <tr>
                <th>Referência</th>
                <th>Dólar</th>
                <th>Euro</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((point) => (
                <tr key={point.date}>
                  <td>{dateLabel(point.date)}</td>
                  <td>{money(point.usd)}</td>
                  <td>{money(point.eur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </div>
  );
}
