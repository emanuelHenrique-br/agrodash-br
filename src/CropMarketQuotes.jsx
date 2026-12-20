import { RefreshCw } from "lucide-react";
import { COMMODITIES, useCommodityQuotes } from "./commodity-data.js";
import { dateLabel, money } from "./format.js";

export function CropMarketQuotes({ selected, onUse }) {
  const { quotes, loading, lastCheck, refresh } = useCommodityQuotes();

  return (
    <section className="crop-market panel" aria-labelledby="crop-market-title">
      <div className="crop-market-heading">
        <div>
          <span className="micro-label">INDICADORES DIÁRIOS DE REFERÊNCIA</span>
          <h3 id="crop-market-title">Cotações agropecuárias</h3>
          <p>
            Referências publicadas para comparação. Confira a praça e a data
            antes de usar no seu cenário.
          </p>
        </div>
        <button
          className="crop-refresh"
          type="button"
          onClick={() => refresh(true)}
          disabled={loading}
          aria-label={loading ? "Consultando cotações agropecuárias" : "Atualizar cotações agropecuárias"}
          title="Consultar as fontes agora"
        >
          <RefreshCw size={15} className={loading ? "spin" : ""} />
        </button>
      </div>

      <div className="crop-market-grid">
        {Object.entries(COMMODITIES).map(([id, definition]) => {
          const quote = quotes[id];
          return (
            <article
              className={`crop-quote ${selected === id ? "selected" : ""}`}
              key={id}
              aria-label={`${definition.name}: ${quote.value === null ? "sem cotação disponível" : money(quote.value)}`}
            >
              <div className="crop-quote-title">
                <strong>{definition.name}</strong>
                {quote.status === "verified" && (
                  <span className="quote-live-dot" aria-hidden="true" />
                )}
              </div>
              <strong className="crop-quote-value">
                {quote.value === null ? "—" : money(quote.value)}
              </strong>
              <span className="crop-quote-unit">por {definition.unit}</span>
              <span className="crop-quote-reference">
                Publicado: {dateLabel(quote.reference)}
              </span>
              <span className="crop-quote-source">{definition.source}</span>
              {quote.error && (
                <span className="crop-quote-error" role="status">
                  {quote.value === null
                    ? "Fonte indisponível; sem valor preenchido."
                    : "Falha na última consulta; exibindo a última cotação recebida."}
                </span>
              )}
              <a href={definition.url} target="_blank" rel="noreferrer">
                Fonte: Notícias Agrícolas
              </a>
              <button
                type="button"
                className="crop-use-quote"
                disabled={quote.value === null}
                aria-label={`Usar cotação de ${definition.name} no preço de venda`}
                onClick={() => onUse(id, quote.value)}
              >
                Usar no preço de venda
              </button>
            </article>
          );
        })}
      </div>

      <p className="crop-market-footnote" aria-live="polite">
        Notícias Agrícolas · dados atribuídos ao CEPEA/ESALQ. Consulta
        automática a cada 5 minutos, conforme o cache da fonte.
        {lastCheck && (
          <span>
            {" "}
            Última consulta às{" "}
            {new Date(lastCheck).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {loading ? " · atualizando" : ""}.
          </span>
        )}
      </p>
    </section>
  );
}
