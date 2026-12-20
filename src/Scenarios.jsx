import { useRef, useState } from "react";
import { ArrowUpRight, Check, RotateCcw, Save, Trash2 } from "lucide-react";
import {
  cleanScenarios,
  MAX_SCENARIOS,
  SCENARIO_KEY,
  scenarioResult,
  useLocalStore,
} from "./user-settings.js";
import { money, decimal, dateLabel } from "./format.js";
const quantityLabel = (value) =>
  new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 15 }).format(
    value,
  );
export function Scenarios({ draft, valid, products, onLoad, onNotice }) {
  const { store, setStore, storageError } = useLocalStore(
    SCENARIO_KEY,
    cleanScenarios,
  );
  const [name, setName] = useState(""),
    [error, setError] = useState(""),
    [removed, setRemoved] = useState(null);
  const nameRef = useRef(null);
  const nameError =
    error.startsWith("Dê um nome") || error.startsWith("Já existe um cenário");
  const save = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Dê um nome ao cenário para encontrá-lo depois.");
      nameRef.current?.focus();
      return;
    }
    if (!valid) {
      setError(
        "Preencha uma quantidade maior que zero, custo e preço de venda válidos na calculadora antes de salvar.",
      );
      return;
    }
    if (store.scenarios.length >= MAX_SCENARIOS) {
      setError(
        `Você pode salvar até ${MAX_SCENARIOS} cenários. Remova um para criar outro.`,
      );
      return;
    }
    if (
      store.scenarios.some(
        (s) =>
          s.name.toLocaleLowerCase("pt-BR") ===
          trimmed.toLocaleLowerCase("pt-BR"),
      )
    ) {
      setError(
        "Já existe um cenário com esse nome. Escolha outro nome para preservar o anterior.",
      );
      nameRef.current?.focus();
      return;
    }
    const scenario = {
      id: crypto.randomUUID(),
      name: trimmed,
      ...draft,
      createdAt: new Date().toISOString(),
    };
    setStore((previous) => ({
      ...previous,
      scenarios: [scenario, ...previous.scenarios],
      selected:
        previous.selected.length < 3
          ? [...previous.selected, scenario.id]
          : previous.selected,
    }));
    setName("");
    setError("");
    onNotice(`Cenário “${trimmed}” adicionado à sua lista.`);
  };
  const compare = (id) => {
    if (store.selected.includes(id)) {
      setStore((previous) => ({
        ...previous,
        selected: previous.selected.filter((value) => value !== id),
      }));
      setError("");
      return;
    }
    if (store.selected.length >= 3) {
      setError(
        "Compare até três cenários por vez. Desmarque um para selecionar outro.",
      );
      return;
    }
    setStore((previous) => ({
      ...previous,
      selected: [...previous.selected, id],
    }));
    setError("");
  };
  const remove = (scenario) => {
    setStore((previous) => ({
      ...previous,
      scenarios: previous.scenarios.filter((s) => s.id !== scenario.id),
      selected: previous.selected.filter((id) => id !== scenario.id),
    }));
    setRemoved(scenario);
    setError("");
  };
  const undo = () => {
    if (store.scenarios.length >= MAX_SCENARIOS) {
      setError("Remova outro cenário para poder restaurar este.");
      return;
    }
    if (
      store.scenarios.some(
        (s) =>
          s.name.toLocaleLowerCase("pt-BR") ===
          removed.name.toLocaleLowerCase("pt-BR"),
      )
    ) {
      setError(
        "Já existe outro cenário com esse nome. Remova-o antes de restaurar este.",
      );
      return;
    }
    setStore((previous) => ({
      ...previous,
      scenarios: [removed, ...previous.scenarios],
      selected:
        previous.selected.length < 3
          ? [...previous.selected, removed.id]
          : previous.selected,
    }));
    setRemoved(null);
    setError("");
  };
  const chosen = store.selected
    .map((id) => store.scenarios.find((s) => s.id === id))
    .filter(Boolean);
  const results = chosen.map(scenarioResult);
  const rows = [
    ["Produto", (s) => products[s.product].name],
    [
      "Quantidade",
      (s) => `${quantityLabel(s.quantity)} ${products[s.product].unit}`,
    ],
    ["Custo por unidade", (s) => money(s.cost)],
    ["Preço de venda por unidade", (s) => money(s.sell)],
    ["Receita bruta", (_, index) => money(results[index].revenue)],
    ["Custo total", (_, index) => money(results[index].total)],
    ["Resultado estimado", (_, index) => money(results[index].profit)],
    [
      "Margem estimada",
      (_, index) =>
        results[index].margin === null
          ? "—"
          : `${decimal(results[index].margin, 1)}%`,
    ],
    [
      "Diferença de resultado vs. base",
      (_, index) =>
        index === 0 ? "Base" : money(results[index].profit - results[0].profit),
    ],
  ];
  return (
    <section className="scenario-panel panel" aria-labelledby="scenario-title">
      <div className="scenario-heading">
        <div>
          <span className="micro-label">PLANEJAMENTO QUE FICA SALVO</span>
          <h2 id="scenario-title">Seus cenários de safra</h2>
          <p>
            Salve as premissas atuais e compare até três alternativas lado a
            lado.
          </p>
        </div>
        <span className="scenario-count">
          {store.scenarios.length}/{MAX_SCENARIOS} salvos
        </span>
      </div>
      {storageError && (
        <p className="storage-warning" role="alert">
          {storageError}
        </p>
      )}
      <form className="scenario-save" onSubmit={save} noValidate>
        <div>
          <label htmlFor="scenario-name">Nome do cenário</label>
          <input
            ref={nameRef}
            id="scenario-name"
            maxLength={60}
            placeholder="Ex.: Soja · venda em março"
            value={name}
            aria-invalid={nameError}
            aria-describedby={nameError ? "scenario-error" : undefined}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button type="submit" className="primary-button">
          <Save size={15} />
          Salvar cenário atual
        </button>
      </form>
      {error && (
        <p className="form-error" id="scenario-error" role="alert">
          {error}
        </p>
      )}
      {removed && (
        <div className="scenario-undo" role="status">
          <span>“{removed.name}” removido.</span>
          <button className="text-action" onClick={undo}>
            <RotateCcw size={14} />
            Desfazer
          </button>
        </div>
      )}
      {store.scenarios.length ? (
        <ul className="scenario-list">
          {store.scenarios.map((scenario) => (
            <li key={scenario.id}>
              <label>
                <input
                  type="checkbox"
                  checked={store.selected.includes(scenario.id)}
                  onChange={() => compare(scenario.id)}
                  aria-label={`Comparar ${scenario.name}`}
                />
                <span>
                  <strong>{scenario.name}</strong>
                  <small>
                    {products[scenario.product].name} ·{" "}
                    {quantityLabel(scenario.quantity)}{" "}
                    {products[scenario.product].unit} · salvo em{" "}
                    {dateLabel(scenario.createdAt, true)}
                  </small>
                </span>
              </label>
              <span className="saved-profit">
                {money(scenarioResult(scenario).profit)}
                <small>resultado estimado</small>
              </span>
              <button
                className="scenario-load"
                onClick={() => {
                  onLoad(scenario);
                  onNotice(
                    `Cenário “${scenario.name}” carregado. O cenário salvo continua preservado.`,
                  );
                }}
                aria-label={`Carregar ${scenario.name}`}
              >
                Carregar <ArrowUpRight size={14} />
              </button>
              <button
                className="setting-icon"
                aria-label={`Remover cenário ${scenario.name}`}
                onClick={() => remove(scenario)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="settings-empty">
          <Save size={24} />
          <p>
            Seus cenários aparecerão aqui. Informe custos e preço na calculadora
            e dê um nome para salvar o primeiro.
          </p>
        </div>
      )}
      {chosen.length > 0 && (
        <div className="scenario-comparison">
          <div className="alerts-section-title">
            <h3>Comparação dos cenários</h3>
            <span>{chosen.length}/3 selecionados</span>
          </div>
          <p>
            O primeiro cenário selecionado é a base. A comparação usa suas
            premissas em reais, sem atualizar preços salvos pelo mercado.
          </p>
          <span className="comparison-scroll-hint">
            No celular, deslize a tabela para ver todos os cenários →
          </span>
          <div
            className="table-scroll"
            role="region"
            aria-label="Comparação dos cenários salvos"
            tabIndex={0}
          >
            <table className="comparison-table">
              <caption className="sr-only">
                Premissas e resultados dos cenários selecionados
              </caption>
              <thead>
                <tr>
                  <th scope="col">Premissa / resultado</th>
                  {chosen.map((s, index) => (
                    <th scope="col" key={s.id}>
                      {s.name}
                      {index === 0 && (
                        <small>
                          <Check size={11} />
                          Base de comparação
                        </small>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, value]) => (
                  <tr
                    className={
                      label === "Resultado estimado" ? "comparison-profit" : ""
                    }
                    key={label}
                  >
                    <th scope="row">{label}</th>
                    {chosen.map((s, index) => (
                      <td key={s.id}>{value(s, index)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="scenario-compare-note">
            Quantidades e produtos diferentes podem gerar resultados absolutos
            diferentes. Confira as premissas antes de decidir.
          </p>
        </div>
      )}
      <p className="source-note">
        Cenários ficam apenas neste navegador e endereço. Carregar um cenário
        não modifica o original; para guardar uma alternativa, salve com outro
        nome. Até {MAX_SCENARIOS} cenários podem ser mantidos.
      </p>
    </section>
  );
}
