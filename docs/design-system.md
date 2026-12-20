# Sistema visual — edição 03

A referência principal desta edição é o print enviado pelo usuário na conversa. Ele substitui a direção editorial verde/oliva da edição anterior. A análise dos links do Instagram está no histórico da conversa; nenhum pacote privado desses anúncios foi instalado.

## Composição

Dashboard azul-marinho ocupando toda a largura e altura da tela, sem margens externas brancas, com menu lateral estreito, cards índigo e paleta turquesa/verde/verde-claro. A primeira faixa tem quatro medidores semicirculares. O gráfico principal ocupa o bloco central esquerdo; a rosca ocupa duas linhas na direita; barras horizontais e estatísticas ficam abaixo, ao lado de dois minigráficos. Essa é a estrutura do print, adaptada aos dados reais disponíveis.

O layout preserva densidade de dashboard, com cabeçalhos compactos, valores tabulares e poucos elementos decorativos. Em telas pequenas, os blocos passam a uma coluna e os medidores a duas colunas. O menu vira drawer. A opção de tema claro foi preservada; o primeiro acesso desta edição abre o tema escuro solicitado.

## Semântica dos dados

Os dados do print não foram copiados. Todos os valores são recebidos das fontes retidas ou derivados de observações recebidas:

- Medidores com escala explícita, sem supor metas.
- Barras agrupadas USD/EUR com observações de mesma data, sem somar moedas.
- Rosca como contagem de variações positivas, negativas ou nulas entre observações.
- Barras macro identificadas, sem tratar taxas conceitualmente diferentes como frações de um todo.
- Contadores do número real de indicadores e observações.

O IPCA está nas barras macro e na página de detalhes. A calculadora também mostra indicadores agropecuários diários, com praça, unidade, data publicada e fonte. Custos e quantidades continuam manuais; a cotação só vai para o preço de venda após ação explícita do usuário.

## Tokens e interações

Tokens semânticos de fundo, frame, painel, texto, borda, grade, foco, aviso e cores de gráfico ficam em `src/styles.css`. O Tailwind fornece reset e utilitários, sem paleta paralela.

Pressão de botão: escala 0,96 em 150ms. Carregamento: ícone com rotação e texto de estado. Preferência de movimento reduzido desativa animações CSS/Recharts. O gráfico de rosca tem nomes acessíveis por segmento e contagens visíveis; o gráfico de barras dispõe de tabela em dialog nativo.

Navegação e botões têm nomes acessíveis. Menus contêm foco e restauram o acionador, incluindo em celulares. Os dialogs usam Escape e restauram foco nativamente. Não há transições de cor globais na troca de tema.

## Fontes e limites

Retidos: AwesomeAPI para câmbio/históricos e Banco Central para Selic, CDI e IPCA. A existência de respostas válidas não é garantia de disponibilidade absoluta nem certificação de exatidão econômica. Falhas e referências antigas permanecem explícitas. Nenhum dado artificial é usado para melhorar o desenho dos gráficos.

Para soja, milho e boi na calculadora, o Notícias Agrícolas documenta feeds JSON com cache de cinco minutos e crédito obrigatório. O produto usa indicadores publicados CEPEA/ESALQ, preserva data e unidade, deixa valores indisponíveis em branco e atualiza somente quando a fonte publica uma observação válida.

## Ajuste para tela inteira

Foram removidas as legendas externas e os limites de largura do contêiner. O painel principal distribui as linhas dos gráficos pela altura disponível no desktop, mantendo dimensões mínimas e permitindo rolagem em telas baixas. No celular, os cards seguem o fluxo natural, com rolagem vertical. Bordas externas, arredondamento e sombra da antiga moldura foram retirados.

## Legibilidade e personalização

Textos secundários agora têm base mínima de 10px em CSS, com legendas dos eixos em 11px, controles e textos de leitura em 11–13px. A grade e o tamanho mínimo do frame foram ajustados para manter os cards sem cortes. Telas intermediárias permitem rolagem vertical para preservar leitura, mantendo o fundo preenchido.

Cada medidor apresenta a referência publicada e reserva espaço para a diferença contra a consulta válida anterior. Setas, sinal numérico e texto acompanham a cor. A mudança tem apenas uma entrada breve por opacidade; a indicação estática permanece até outra consulta, e movimento reduzido é respeitado.

O sino no topo abre um dialog nativo para limites de dólar/euro, mantendo o foco e o fechamento por Escape. Avisos novos têm contador e faixa persistente; os detalhes ficam no histórico, sem depender do toast temporário. O horário da publicação é sempre separado do horário da verificação.

Cenários ficam em uma seção própria abaixo da calculadora. A comparação mostra as premissas e resultados, sem ranking de recomendação. O primeiro selecionado é a base e a diferença de resultado é absoluta, em reais. Em telas estreitas, a tabela tem rolagem interna identificada e acessível por teclado. Remoção tem ação de desfazer sem temporizador.

Alertas e cenários são locais, sem backend, sincronização remota ou promessas de notificações com a página fechada. Falhas de armazenamento recebem mensagem clara e preservam uso durante a sessão.
