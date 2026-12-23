# Como calculamos os indicadores

Fonte: DummyJSON, dados sintéticos de carrinhos, catálogo e clientes. O modelo usa a ocorrência de item (carrinho + posição da linha), não o par carrinho/produto. A amostra de 208 carrinhos gerou 800 linhas, mas apenas 788 pares distintos. A moeda não foi informada. Os exemplos abaixo são contas sobre a fonte, não evidência de atualização do Desktop.

**No Power BI:** abra as abas **Regras de vendas** e **Regras de estoque**. O mesmo texto abaixo está no relatório; não é preciso abrir o DAX. Os totais, taxas e cores obedecem aos mesmos escopos em ambas as leituras.

## Como ler os números de vendas

### Receita: some os itens, não o carrinho

Receita bruta = soma do total da linha antes do desconto. Receita líquida = soma do total da linha após o desconto. Desconto em valor = bruta − líquida, na mesma seleção.

Cada ocorrência de item conta, mesmo se o produto se repetir no carrinho. Não multiplique o total do carrinho pelas linhas. São unidades monetárias da fonte, não reais ou dólares.

Medidas no modelo: `Net Revenue`, `Net Revenue Current Month`, `Net Revenue Previous Month`, `Net Revenue MoM`, `Net Revenue MoM Color`, `Gross Revenue`, `Discount Value`.

### Pedidos, clientes e unidades

Pedidos = carrinhos distintos com pelo menos uma linha no recorte. Clientes ativos = clientes distintos nessas linhas. Unidades = soma das quantidades nas linhas.

Um carrinho com duas linhas do mesmo SKU é um pedido, mas ambas as quantidades contam. Um cliente ou pedido pode aparecer em várias categorias; não some as contagens de categorias.

Medidas no modelo: `Orders`, `Orders Current Month`, `Orders Previous Month`, `Orders MoM`, `Orders MoM Color`, `Active Clients`, `Active Clients Current Month`, `Active Clients Previous Month`, `Active Clients MoM`, `Active Clients MoM Color`, `Units Sold`, `Units Sold Current Month`, `Units Sold Previous Month`, `Units Sold MoM`, `Units Sold MoM Color`.

### Ticket médio e desconto ponderado

Ticket médio = receita líquida das linhas selecionadas ÷ pedidos distintos dessas linhas. Sob um filtro de produto, é a contribuição dos itens selecionados por carrinho, não o valor total da cesta.

Desconto ponderado = (receita bruta − líquida) ÷ bruta. Não é a média dos percentuais dos itens. Pedido ou receita bruta zero torna sua respectiva razão indisponível, não 0%.

Medidas no modelo: `Average Order Value`, `Average Order Value Current Month`, `Average Order Value Previous Month`, `Average Order Value MoM`, `Average Order Value MoM Color`, `Weighted Discount Rate`, `Weighted Discount Rate Current Month`, `Weighted Discount Rate Previous Month`, `Weighted Discount Rate MoM`, `Weighted Discount Rate MoM Color`.

### Que mês está na tela?

A fonte não tem data de compra. Data simulada = 01/01/2025 + resto da divisão de ((ID do carrinho − 1) × 37) por 365, em dias. As seis fichas usam o último mês do conjunto completo e o mês calendário anterior.

Categoria, marca, estado e departamento recortam o valor, não escolhem o mês. Sem linhas no recorte mensal, receita e contagens = 0; médias sem denominador ficam em branco. Sem nenhuma data, não há mês; o título informa isso.

Medidas no modelo: `Latest Operational Month`, `Net Revenue Card Title`.

### Variação: percentual ou ponto?

Receita, pedidos, unidades, ticket e clientes: variação % = (atual − anterior) ÷ anterior × 100. Sem base anterior válida, não exiba variação. Para ticket, ambos os períodos precisam de pedidos.

Desconto: 100 × (taxa atual − taxa anterior), em pontos percentuais. Só compare duas taxas válidas. Subida aparece verde nas cinco medidas de volume/valor e vermelha no desconto; queda inverte as cores. Neutro/indisponível aparece cinza.

### Reconciliação de uma amostra, não meta

Amostra sintética conferida em 22/12/2026: dezembro/2025 teve receita líquida de 294.677,98 e 18 carrinhos. Ticket = 294.677,98 ÷ 18 = 16.371,00. Novembro: 188.532,12 ÷ 17 = 11.090,12.

O desconto passou de 10,81% para 13,34%: +2,53 pontos percentuais. Sete categorias sem vendas em dezembro não mudam o mês para novembro. Uma nova atualização da API pode alterar esses exemplos.

## O que a fila de reposição realmente mede

### Estoque disponível é do catálogo

Some o estoque atual dos produtos selecionados. Categoria e marca reduzem a lista. Estado e departamento são do CLIENTE: não distribuem o estoque por depósito ou região.

Estoque = 0 é um valor conhecido; ausente ou nulo é desconhecido. Uma seleção vazia ou com qualquer estoque desconhecido não possui total completo. Preço de catálogo não é receita realizada.

Medidas no modelo: `Current Stock`.

### Meta: um cálculo por SKU

Demanda observada = soma das unidades vendidas daquele SKU em todas as datas e para todos os clientes. Só calcule a meta se essa demanda for positiva.

Meta do SKU = maior entre 10 e o arredondamento para cima de (unidades × 1,25). Some as metas dos SKUs elegíveis. Sem demanda não significa comprar dez: nenhuma meta é atribuída.

Medidas no modelo: `Target Stock`.

### Falta para a meta

Para cada SKU elegível, falta = maior entre 0 e (meta − estoque). Some essas faltas positivas, nunca a demanda e o estoque agrupados. O excedente de um produto não cobre a falta de outro.

Se QUALQUER SKU elegível tiver estoque desconhecido, a falta total fica em branco. Se nenhum SKU for elegível, também fica em branco. Com estoque conhecido e sem falta, o resultado é zero unidades.

Medidas no modelo: `Reorder Qty`.

### Status e cor: qual regra vem primeiro?

Para um SKU: 1. estoque desconhecido → Unknown Stock; 2. sem demanda → No Observed Demand; 3. estoque zero → Out of Stock; 4. abaixo da meta → Low Stock; 5. demais → Healthy.

Vermelho = sem estoque, âmbar = abaixo da meta, verde = saudável, cinza = demais. Um conjunto de SKUs não recebe um status único. A falta orienta investigação: não é previsão nem pedido de compra.

Medidas no modelo: `Stock Status`, `Stock Status Color`.

### Rankings não são fichas mensais

Receita líquida em TODAS as datas simuladas: Top 10 categorias, Top 8 estados dos clientes e Top 10 nomes de produtos, em ordem decrescente. O ranking agrupa por nome de produto, não por SKU individual.

Os filtros de categoria, marca, estado e departamento afetam vendas. A lista de reposição ordena pela falta do produto, sem restringi-la ao Top 10 de receita. Reset limpa os quatro filtros.

### Conferência da fila

Na revisão de 22/12/2026, 194 SKUs tinham 9.779 unidades em estoque; 189 tinham demanda e cinco ficaram sem meta. Faltavam 435 unidades, distribuídas por 40 SKUs.

Sportbike Motorcycle: 20 vendidas, estoque 0. Meta = máx(10; 20 × 1,25) = 25; falta = 25. Sem prazo de entrega, custo, lote mínimo e serviço-alvo, esse número não determina a compra.

## Como conferir uma nova atualização

Confira [o contrato das três fontes](source-contract.md), [a reconciliação independente da amostra](decisions-and-limitations.md) e [os testes no Power BI Desktop](desktop-acceptance.md). Dados incompletos ou valores inválidos não devem ser silenciosamente transformados em zero. A marca ausente permanece desconhecida. Uma atualização nova pode mudar os valores, mas não a regra.
