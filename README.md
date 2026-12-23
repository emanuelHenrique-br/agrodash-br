# AgroDash BR — edição 03

Dashboard em tela inteira inspirado no print fornecido: fundo azul-marinho, painéis índigo, medidores semicirculares, gráficos turquesa/verde, rosca, barras e minigráficos. Mantém **somente dólar, euro, Selic, CDI e IPCA** como indicadores de mercado.

[![Validate](https://github.com/emanuelHenrique-br/agrodash-br/actions/workflows/ci.yml/badge.svg)](https://github.com/emanuelHenrique-br/agrodash-br/actions/workflows/ci.yml)

## Demonstração visual

[**Abrir a demo online**](https://agrodash-br.vercel.app)

![AgroDash BR — captura com respostas reais das fontes](docs/desktop.png)

<details>
<summary>Ver celular, tema claro e alertas</summary>

<img src="docs/mobile.png" width="360" alt="AgroDash BR em celular" />

![AgroDash BR no tema claro](docs/light.png)

![Painel de alertas do AgroDash BR](docs/alerts.png)

</details>

## Rodar localmente

Requer Node.js 24 e npm. Na pasta do projeto:

```sh
git clone https://github.com/emanuelHenrique-br/agrodash-br.git
cd agrodash-br
npm ci
npm run dev
```

Abra o endereço mostrado no terminal, normalmente http://127.0.0.1:5173. Mantenha o terminal aberto; encerre com Ctrl+C.

```sh
npm run check
npm run build
npm run preview
```

## Fontes e disponibilidade

| Indicador                    | Fonte                                | Consulta           |
| ---------------------------- | ------------------------------------ | ------------------ |
| Dólar e euro                 | AwesomeAPI, com timestamp da cotação | A cada 60 segundos |
| Históricos USD/BRL e EUR/BRL | AwesomeAPI                           | A cada 15 minutos  |
| Selic meta                   | Banco Central, SGS 432               | A cada hora        |
| CDI anualizado               | Banco Central, SGS 4389              | A cada hora        |
| IPCA acumulado em 12 meses   | Banco Central, SGS 13522             | A cada hora        |

Na calculadora, há referências diárias de soja (CEPEA/ESALQ, Paraná), milho (ESALQ/B3) e boi gordo (ESALQ/B3, à vista, SP), servidas pelos [endpoints JSON documentados pelo Notícias Agrícolas](https://www.noticiasagricolas.com.br/widgets/). A fonte documenta cache de cinco minutos, respeitado pela consulta automática do painel. Cada card mostra a data publicada e mantém o crédito/link para a fonte. Valores indisponíveis ficam vazios; uma falha preserva somente a última cotação válida e sua referência.

**Nenhuma API externa tem disponibilidade absoluta.** Estes são os cinco indicadores que retornaram observações utilizáveis na verificação real. Os valores são aceitos individualmente após validação; datas inválidas/futuras são rejeitadas. Um erro de consulta preserva somente o último dado recebido, sua data e um aviso de falha. Sem dado anterior, o campo fica vazio.

Consulta e publicação são diferentes. As observações mantêm sua referência original, inclusive nos fins de semana. O acesso público da AwesomeAPI pode ter cache; consulte a [documentação](https://docs.awesomeapi.com.br/api-de-moedas). Dados sem cache podem exigir chave, que não é incluída no frontend.

Consultas pausam com a aba oculta; ao voltar ou recuperar a conexão, fontes vencidas são consultadas. Requisições têm timeout de 12 segundos e não se sobrepõem. Atualização manual tem intervalo mínimo de 15 segundos.

## Como ler os gráficos

- **Quatro medidores:** valores reais de USD, EUR, Selic e CDI. Cada medidor informa sua escala de exibição. Não representam metas ou percentuais de cumprimento.
- **Barras de câmbio:** últimas 7, 15 ou 30 observações com data comum entre as duas moedas. Cotações lado a lado, sem somar dólar com euro ou preencher datas ausentes. O botão **Ver dados** abre a tabela publicada.
- **Rosca:** número de altas, baixas e valores iguais entre observações consecutivas do dólar no período. É uma contagem derivada do histórico, não previsão ou identificação de pregões oficiais.
- **Barras horizontais:** Selic, CDI e IPCA em percentual, com conceitos e datas explícitos. Selic/CDI são anualizados e IPCA é acumulado em 12 meses; não são parcelas de um total.
- **Minigráficos:** históricos separados de dólar e euro. O percentual é a variação da primeira para a última observação selecionada.
- **Dados & origem:** contagem real de indicadores recebidos, últimas respostas válidas e observações do histórico USD.

## Funcionalidades mantidas

Menu lateral compacto, versão mobile, temas claro/escuro, atualização automática, recarga manual da página, inspeção da fonte, detalhes de compra/venda/máxima/mínima e CSV dos cinco indicadores com valor, unidade, referência, consulta, origem e estado.

A calculadora de soja, milho e boi mostra as referências diárias verificáveis acima. Custos e quantidades são manuais; o preço de venda também pode ser digitado ou preenchido pelo usuário com uma cotação de referência. Essas cotações são diárias, não preços em tempo real. Conversão para USD somente com câmbio recebido.

## Alertas e cenários salvos

- **Legibilidade:** legendas, fontes, referências e textos secundários foram ampliados; cada medidor mostra a data publicada.
- **Mudanças de valor:** medidores e detalhes mostram a diferença em reais ou pontos percentuais em relação à consulta válida anterior. A primeira leitura fica neutra; uma leitura sem mudança remove o destaque. Referências anteriores à já recebida são recusadas, preservando o último valor aceito.
- **Alertas de câmbio:** abra o sino no topo. Configure USD/BRL ou EUR/BRL como maior/igual ou menor/igual a um limite. Se a última publicação já atender ao limite, o aviso é registrado com essa referência. Cada regra avisa uma vez enquanto a condição estiver atendida e rearma após sair dela. É possível pausar, reativar, remover e marcar avisos como lidos.
- **Cenários:** na calculadora, informe seus dados, dê um nome e clique em **Salvar cenário atual**. Compare até três cenários; carregue uma premissa salva sem modificar a original. Remoção tem **Desfazer**. Quantidades fracionadas são preservadas. A comparação é em reais e não muda com novas cotações.

Limites e cenários ficam no `localStorage` **deste navegador e endereço**, sem sincronização com servidor ou outro dispositivo. Limpar dados do site remove esses registros. Até 20 limites, 50 avisos e 12 cenários são mantidos. O histórico exibe os avisos em blocos de 20, com opção de mostrar mais. Se o navegador bloquear o armazenamento, o painel avisa e mantém os itens apenas durante a sessão.

Os alertas funcionam com o painel aberto e a conectividade das fontes. Não há notificações por e-mail, SMS, push, serviço em segundo plano ou histórico reconstruído do período em que o painel esteve fechado. Apenas respostas válidas acionam regras; o aviso conserva o horário publicado, separado do horário da verificação.

## Publicar no GitHub

Suba esta pasta para um repositório. O `.gitignore` exclui dependências, build, arquivos de ambiente, resultados de testes e mídias temporárias. O TSX original foi preservado apenas localmente como referência, é ignorado pelo Git e não é executado.

Use `npm ci && npm run build` e sirva `dist/`. O `base: './'` permite subpastas; as seções usam estado local, sem necessidade de rewrite.

No GitHub Pages: **Settings → Pages → Source: GitHub Actions**; execute o workflow manual **Deploy GitHub Pages**. A publicação não foi realizada. O CI valida lint, build e testes em push/PR.

## Validar

```sh
npx playwright install chromium
npm run test:e2e
```

As fixtures existem exclusivamente nos testes. A suíte cobre as cinco fontes financeiras, os parsers das três cotações agropecuárias, alinhamento sem preenchimento, contagens da rosca, validação, polling, falhas, CSV, calculadora, temas, teclado, foco e acessibilidade automática. Não substitui auditoria humana das fontes ou testes com leitor de tela.

## Estrutura

- `src/market-data.js`: fontes, validadores, polling e estados individuais.
- `src/commodity-data.js` e `src/CropMarketQuotes.jsx`: indicadores diários agro, validação, consulta e estados de cotação.
- `src/market-analysis.js`: alinhamento e cálculos derivados dos históricos.
- `src/Dashboard.jsx`: medidores e gráficos do painel principal.
- `src/App.jsx`: navegação, detalhes, calculadora, fontes e CSV.
- `src/styles.css`: tokens, temas e composição baseada no print.
- `src/user-settings.js`: persistência local, validação e avaliação dos alertas.
- `src/PriceAlerts.jsx`: configuração e histórico de limites.
- `src/Scenarios.jsx`: salvamento, carregamento e comparação de premissas.
- `src/change-tracking.js`: diferenças entre observações válidas.
- `docs/`: capturas, decisões visuais e cobertura de revisão.
- `tests/`: verificações de dados e comportamento.
