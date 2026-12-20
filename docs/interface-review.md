# Revisão final de interface — edição 03

Escopo: painel principal inspirado no print, páginas de taxas, calculadora e fontes. Referência visual: imagem enviada pelo usuário na conversa, com painel azul-marinho/índigo, medidores, barras, rosca e minigráficos. A edição 03 substitui a avaliação anterior.

| Domínio        | Evidência                                           | Resultado                                                     |
| -------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Acessibilidade | Nomes de controles, foco, dialogs nativos, axe      | Sem violações automáticas nas combinações testadas            |
| Layout         | 1440, 1000, 892, 768, 375 e 320px                   | Sem overflow global nas quatro seções                         |
| Escrita        | Fontes, estados e simulador                         | Publicação separada de consulta; premissas manuais explícitas |
| Tipografia     | Valores tabulares, hierarquia compacta, inputs 16px | Adaptada à densidade solicitada                               |
| Cores          | Paleta do print, tokens e tema claro                | Contraste automático verificado nos dois temas                |
| Acabamento     | Capturas desktop/mobile/claro, arcos e gráficos     | Composição e cores alinhadas à referência                     |
| Movimento      | CSS e animações Recharts                            | Movimento reduzido respeitado e sinais estáticos preservados  |

## Verificações concluídas

- `npm run check`: sem erros.
- `npm run build`: build gerado sem alerta de tamanho de chunk.
- `npm run test:e2e`: 11 testes aprovados.
- axe em 28 combinações de seção, largura e tema, além do dialog de origem no celular.
- Os cinco indicadores financeiros do painel e a calculadora agropecuária usam camadas de consulta separadas. A calculadora só mostra cotações depois da validação do indicador e da data publicada.
- CSV verificado com exatamente cinco indicadores e uma linha de cabeçalho.
- Históricos alinhados por data comum, sem preenchimento, e contagens da rosca verificadas com casos conhecidos.
- Polling de câmbio, referência preservada em falha, campos manuais, temas e retorno de foco verificados.
- Build de produção em `http://127.0.0.1:5175`: consultas reais retornaram dados dos quatro medidores e históricos válidos.
- Inspeção geométrica do painel no build, em 1440, 892 e 375px: sem overflow global e sem filhos dos cards ultrapassando a borda inferior.
- Capturas finais com respostas reais em `docs/desktop.png`, `docs/mobile.png` e `docs/light.png`.

## Limites

As APIs externas não têm disponibilidade absoluta. Aceitar formato, data e origem declarada não certifica a exatidão econômica do provedor. A referência original e o estado de falha permanecem visíveis.

Não foram verificados leitor de tela real, zoom nativo, Safari/Firefox ou replay de movimento quadro a quadro. A auditoria automática não constitui certificação integral de acessibilidade.

Veredito: **Approve dentro da cobertura descrita**. Apenas AwesomeAPI e Banco Central são consultados; os indicadores de mercado são USD, EUR, Selic, CDI e IPCA. A calculadora usa exclusivamente custos e preços informados pelo usuário, com conversão USD quando houver dado recebido.

## Ajuste posterior: tela inteira

Build e lint aprovados. Repetido o teste existente de reflow/acessibilidade. Na geometria final do build, o frame ocupa exatamente 1920×1080, 1440×900, 892×800 e 768×900, sem margens, overflow horizontal ou filhos de cards ultrapassando sua borda inferior. Em 375×812, o conteúdo preserva rolagem vertical natural. Capturas atualizadas.

## Personalização: quatro melhorias implementadas

1. Textos secundários ampliados, eixos em 11px, datas publicadas visíveis nos medidores e grade ajustada para preservar leitura sem cortes.
2. Diferença contra a última consulta válida, em BRL ou pontos percentuais, com seta, sinal e texto. Primeira leitura neutra, atualização sem mudança limpa o destaque e respostas mais antigas não substituem valores aceitos.
3. Alertas USD/EUR configuráveis acima/abaixo (inclusive igualdade), pausa, reativação, remoção, histórico persistente e marcação de lidos. Uma notificação por entrada na condição, sem repetição por ciclo e sem disparo por consulta inválida.
4. Até 12 cenários locais, três em comparação, carregamento sem alterar o original, nomes únicos e remoção com desfazer. Quantidades fracionadas preservadas; comparação em BRL baseada nas premissas salvas.

Validação desta etapa: 19 testes aprovados, cobrindo persistência após reload, alertas sem repetição/rearme, datas originais, diferenças de cotação, rejeição de referências antigas, comparação, limites, undo, quantidades fracionadas e armazenamento bloqueado. Axe executado nas superfícies anteriores e no novo dialog de alertas/comparação populada, em mobile e tema claro/escuro.

Inspeção geométrica do build de produção em 1920×1080, 1440×900, 892×900 e 375×900: nenhum overflow global ou filho dos cards/medidores ultrapassando a borda inferior. Carregamento e navegação inspecionados sem exceções JavaScript. Capturas atualizadas; `docs/alerts.png` mostra a configuração de limites.

Limites: persistência no navegador e endereço atual, sem sincronização remota. Alertas dependem do painel aberto, conectividade e consultas válidas; não há e-mail, SMS, push ou reconstrução de cotações de períodos fechados. Se o armazenamento estiver bloqueado, há mensagem explícita e uso somente na sessão. Leitor de tela real e notificações do sistema não fazem parte desta cobertura.

## Cotações agropecuárias na calculadora

A edição atual consulta os indicadores diários publicados pelo Notícias Agrícolas para soja CEPEA/ESALQ no Paraná, milho ESALQ/B3 e boi gordo ESALQ/B3 à vista em SP. Cada valor conserva a data da linha publicada; o painel verifica as fontes a cada cinco minutos, igual ao cache documentado. O usuário decide se usa o valor como preço de venda. Preço ausente fica vazio, falha mantém o último valor válido com aviso. Lint, build e 22 testes aprovados; axe cobre a calculadora com as cotações carregadas em desktop/mobile e temas claro/escuro.
