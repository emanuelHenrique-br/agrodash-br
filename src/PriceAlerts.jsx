import { useRef, useState } from "react";
import { Bell, BellOff, Check, Pause, Play, Trash2, X } from "lucide-react";
import { money, dateLabel } from "./format.js";
import { number } from "./market-data.js";
const currencyName = (key) => (key === "usd" ? "Dólar" : "Euro");
export function PriceAlerts({ alerts, dialogRef }) {
  const [currency, setCurrency] = useState("usd"),
    [operator, setOperator] = useState("above"),
    [threshold, setThreshold] = useState(""),
    [error, setError] = useState("");
  const [visibleEvents, setVisibleEvents] = useState(20);
  const inputRef = useRef(null);
  const submit = (event) => {
    event.preventDefault();
    const problem = alerts.add({
      currency,
      operator,
      threshold: number(threshold),
    });
    setError(problem || "");
    if (problem) inputRef.current?.focus();
    else setThreshold("");
  };
  return (
    <dialog
      ref={dialogRef}
      className="source-dialog alerts-dialog"
      aria-labelledby="alerts-title"
    >
      <div className="dialog-top">
        <span className="micro-label">MONITOR DE LIMITES</span>
        <button
          aria-label="Fechar alertas"
          onClick={() => dialogRef.current.close()}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="alerts-title">Alertas de câmbio</h2>
      <p className="alert-explainer">
        Avisos neste painel enquanto ele estiver aberto. Usamos a última cotação
        publicada, com a referência original. Não são notificações por e-mail ou
        celular.
      </p>
      {alerts.storageError && (
        <p className="storage-warning" role="alert">
          {alerts.storageError}
        </p>
      )}
      <form className="alert-form" noValidate onSubmit={submit}>
        <div>
          <label htmlFor="alert-currency">Moeda</label>
          <select
            id="alert-currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            <option value="usd">Dólar · USD/BRL</option>
            <option value="eur">Euro · EUR/BRL</option>
          </select>
        </div>
        <div>
          <label htmlFor="alert-operator">Avisar quando</label>
          <select
            id="alert-operator"
            value={operator}
            onChange={(event) => setOperator(event.target.value)}
          >
            <option value="above">Maior ou igual a</option>
            <option value="below">Menor ou igual a</option>
          </select>
        </div>
        <div>
          <label htmlFor="alert-threshold">Limite em reais</label>
          <input
            ref={inputRef}
            id="alert-threshold"
            type="number"
            inputMode="decimal"
            min="0.0001"
            step="0.0001"
            value={threshold}
            placeholder="Ex.: 5,8000"
            aria-invalid={!!error}
            aria-describedby={error ? "alert-form-error" : undefined}
            onChange={(event) => setThreshold(event.target.value)}
          />
        </div>
        <button className="primary-button" type="submit">
          <Bell size={15} />
          Criar alerta
        </button>
      </form>
      {error && (
        <p className="form-error" id="alert-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="alerts-section-title">
        <h3>Seus limites</h3>
        <span>{alerts.rules.filter((rule) => rule.enabled).length} ativos</span>
      </div>
      {alerts.rules.length ? (
        <ul className="alert-rules">
          {alerts.rules.map((rule) => (
            <li key={rule.id}>
              <span
                className={`alert-rule-icon ${!rule.enabled ? "is-paused" : ""}`}
              >
                {rule.enabled ? <Bell size={17} /> : <BellOff size={17} />}
              </span>
              <div>
                <strong>
                  {currencyName(rule.currency)}{" "}
                  {rule.operator === "above" ? "≥" : "≤"}{" "}
                  {money(rule.threshold, 4)}
                </strong>
                <span>
                  {!rule.enabled
                    ? "Pausado"
                    : rule.inZone
                      ? "Limite atendido na última publicação"
                      : "Aguardando o limite"}
                </span>
              </div>
              <button
                className="setting-icon"
                aria-label={`${rule.enabled ? "Pausar" : "Ativar"} alerta de ${currencyName(rule.currency)} ${rule.operator === "above" ? "maior ou igual a" : "menor ou igual a"} ${money(rule.threshold, 4)}`}
                onClick={() => alerts.toggle(rule.id)}
              >
                {rule.enabled ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button
                className="setting-icon"
                aria-label={`Remover alerta de ${currencyName(rule.currency)} ${rule.operator === "above" ? "maior ou igual a" : "menor ou igual a"} ${money(rule.threshold, 4)}`}
                onClick={() => alerts.remove(rule.id)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="settings-empty">
          <Bell size={22} />
          <p>
            Nenhum limite salvo. Crie um alerta acima para acompanhar dólar ou
            euro.
          </p>
        </div>
      )}
      <div className="alerts-section-title">
        <h3>Últimos avisos</h3>
        {alerts.unread > 0 && (
          <button className="text-action" onClick={alerts.markRead}>
            <Check size={13} />
            Marcar como lidos
          </button>
        )}
      </div>
      <div className="alert-history" aria-live="polite">
        {alerts.events.length ? (
          alerts.events.slice(0, visibleEvents).map((event) => (
            <article
              className={!event.read ? "unread-event" : ""}
              key={event.id}
            >
              <div>
                <strong>{currencyName(event.currency)}: limite atendido</strong>
                <span>{event.read ? "Lido" : "Novo"}</span>
              </div>
              <p>
                Cotação {money(event.value, 4)} · limite{" "}
                {event.operator === "above" ? "≥" : "≤"}{" "}
                {money(event.threshold, 4)}
              </p>
              <small>
                Publicação: {dateLabel(event.reference, true)}
                <br />
                Verificado no painel: {dateLabel(event.createdAt, true)}
              </small>
            </article>
          ))
        ) : (
          <p className="quiet-message">
            Ainda não houve avisos. Uma fonte indisponível não aciona alertas.
          </p>
        )}
      </div>
      {alerts.events.length > visibleEvents && (
        <button
          className="text-action"
          onClick={() => setVisibleEvents((count) => count + 20)}
        >
          Mostrar mais avisos ({alerts.events.length - visibleEvents})
        </button>
      )}
      <p className="source-note">
        Cada limite avisa uma vez enquanto estiver atendido. Ele rearma quando a
        cotação sai dessa condição. Se o limite já estiver atendido ao criar ou
        reativar o alerta, registramos um aviso com a última referência
        disponível. Limites e até 50 avisos são salvos somente neste navegador e
        endereço.
      </p>
    </dialog>
  );
}
