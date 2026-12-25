# LuminaFlow Operational Analytics

[English](README.md) · [Projeto Power BI](power_bi/LuminaFlow.pbip) · [Como calculamos os indicadores](docs/como-calculamos.md) · [Dicionário de métricas](docs/metrics.md) · [Validação no Desktop](docs/desktop-acceptance.md)

**Quais produtos merecem atenção na próxima revisão de estoque?** Na amostra da DummyJSON, a Sportbike Motorcycle teve 20 unidades vendidas e estoque zero. Com a margem ilustrativa de 25%, faltam **25 unidades para a meta**. Isso coloca a moto na fila de revisão, mas não autoriza uma compra de 25 unidades: a fonte não informa estoque por depósito, prazo de entrega ou custo.

**[Caso em 90 segundos com resultados reproduzíveis (sem login)](docs/case-study.md)** · Veja por que o saldo agregado positivo na categoria motorcycle oculta faltas de três SKUs. Evidência estática de fonte, não uma renderização atual do Desktop.

## Duas decisões, dois recortes

| Pergunta | Resultado na amostra conferida | Como interpretar |
|---|---|---|
| O que mudou nas vendas? | A receita líquida foi de **294.677,98** em dezembro, contra **188.532,12** em novembro. O desconto ponderado passou de **10,81% para 13,34%**, uma alta de **2,53 pontos percentuais**. | Os meses são simulados e a moeda não é informada. Compare a mesma categoria ou estado do cliente nos mesmos dois meses; o mix de vendas também afeta a taxa. |
| Quanto falta para as metas de estoque? | **435 unidades distribuídas entre 40 produtos.** O catálogo tinha 9.779 unidades; cinco dos 194 produtos não tinham demanda observada e ficaram sem meta. | Filtre o catálogo por categoria ou marca. O estado do cliente não indica onde o estoque está. Sobra de um produto não cobre falta de outro. |

A amostra tem 208 carrinhos fictícios e 800 linhas de venda. Um produto pode aparecer mais de uma vez no mesmo carrinho: contar apenas pares distintos de carrinho/produto eliminaria 12 linhas. A [leitura da fonte e das premissas](docs/decisions-and-limitations.md) separa as contas conferidas das medidas DAX e das verificações que exigem Power BI Desktop.

![Captura histórica da página Operational Overview no Power BI Desktop](assets/screenshots/operational-overview.png)

*Imagem da versão anterior. Os rótulos e valores da captura não validam a revisão atual.*

## Como abrir

1. Clone o repositório e abra [LuminaFlow.pbip](power_bi/LuminaFlow.pbip) no Power BI Desktop com suporte a PBIP/PBIR.
2. Atualize a fonte pública DummyJSON com acesso anônimo. A API pode mudar; os resultados de uma atualização futura não precisam ser idênticos aos desta amostra.
3. Em **Operational Overview**, escolha uma categoria e depois um estado. Compare os indicadores comerciais com a tabela de estoque e use o botão de limpar os quatro filtros. Para conferir as medidas, execute as [consultas DAX somente de leitura](scripts/desktop_acceptance.dax) no Desktop.

O Power Query importa produtos, clientes e linhas de carrinho. Calendário, clientes e produtos filtram as vendas em um modelo estrela. O produto é o projeto Power BI versionado em PBIP, PBIR e TMDL; não depende de um site ou de um PBIX. Veja [o modelo](docs/data-model.md), [o mapa do repositório](CONTEXT.md), [os testes](.github/workflows/quality.yml) e [as regras de segurança](SECURITY.md).

Código e materiais autorais: [MIT](LICENSE). Os dados fictícios de terceiros seguem os termos da fonte.

[Como conferir os números e o que ainda não foi executado no Desktop](verification/README.md).
