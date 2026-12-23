import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Single source of the stakeholder-facing text for the native report and Markdown.
const family = name => [name, ...['Current Month','Previous Month','MoM','MoM Color'].map(s=>name+' '+s)];
const section = (title, measures, paragraphs) => ({title, measures, paragraphs});
export const pages = [
 { id:'001dca10000000000001', tab:'Regras de vendas', title:'Como ler os números de vendas', sub:'01 / MÉTODO   ·   Operações comerciais   ·   Para voltar, selecione a aba Operational Overview.',
 sections:[
 section('Receita: some os itens, não o carrinho', [...family('Net Revenue'), 'Gross Revenue', 'Discount Value'], [
 'Receita bruta = soma do total da linha antes do desconto. Receita líquida = soma do total da linha após o desconto. Desconto em valor = bruta − líquida, na mesma seleção.',
 'Cada ocorrência de item conta, mesmo se o produto se repetir no carrinho. Não multiplique o total do carrinho pelas linhas. São unidades monetárias da fonte, não reais ou dólares.']),
 section('Pedidos, clientes e unidades', [...family('Orders'),...family('Active Clients'),...family('Units Sold')], [
 'Pedidos = carrinhos distintos com pelo menos uma linha no recorte. Clientes ativos = clientes distintos nessas linhas. Unidades = soma das quantidades nas linhas.',
 'Um carrinho com duas linhas do mesmo SKU é um pedido, mas ambas as quantidades contam. Um cliente ou pedido pode aparecer em várias categorias; não some as contagens de categorias.']),
 section('Ticket médio e desconto ponderado', [...family('Average Order Value'),...family('Weighted Discount Rate')], [
 'Ticket médio = receita líquida das linhas selecionadas ÷ pedidos distintos dessas linhas. Sob um filtro de produto, é a contribuição dos itens selecionados por carrinho, não o valor total da cesta.',
 'Desconto ponderado = (receita bruta − líquida) ÷ bruta. Não é a média dos percentuais dos itens. Pedido ou receita bruta zero torna sua respectiva razão indisponível, não 0%.']),
 section('Que mês está na tela?', ['Latest Operational Month','Net Revenue Card Title'], [
 'A fonte não tem data de compra. Data simulada = 01/01/2025 + resto da divisão de ((ID do carrinho − 1) × 37) por 365, em dias. As seis fichas usam o último mês do conjunto completo e o mês calendário anterior.',
 'Categoria, marca, estado e departamento recortam o valor, não escolhem o mês. Sem linhas no recorte mensal, receita e contagens = 0; médias sem denominador ficam em branco. Sem nenhuma data, não há mês; o título informa isso.']),
 section('Variação: percentual ou ponto?', [], [
 'Receita, pedidos, unidades, ticket e clientes: variação % = (atual − anterior) ÷ anterior × 100. Sem base anterior válida, não exiba variação. Para ticket, ambos os períodos precisam de pedidos.',
 'Desconto: 100 × (taxa atual − taxa anterior), em pontos percentuais. Só compare duas taxas válidas. Subida aparece verde nas cinco medidas de volume/valor e vermelha no desconto; queda inverte as cores. Neutro/indisponível aparece cinza.']),
 section('Reconciliação de uma amostra, não meta', [], [
 'Amostra sintética conferida em 22/12/2026: dezembro/2025 teve receita líquida de 294.677,98 e 18 carrinhos. Ticket = 294.677,98 ÷ 18 = 16.371,00. Novembro: 188.532,12 ÷ 17 = 11.090,12.',
 'O desconto passou de 10,81% para 13,34%: +2,53 pontos percentuais. Sete categorias sem vendas em dezembro não mudam o mês para novembro. Uma nova atualização da API pode alterar esses exemplos.'])
 ]},
 { id:'001dca10000000000002', tab:'Regras de estoque', title:'O que a fila de reposição realmente mede', sub:'02 / MÉTODO   ·   Estoque e comparações   ·   Para voltar, selecione a aba Operational Overview.',
 sections:[
 section('Estoque disponível é do catálogo', ['Current Stock'], [
 'Some o estoque atual dos produtos selecionados. Categoria e marca reduzem a lista. Estado e departamento são do CLIENTE: não distribuem o estoque por depósito ou região.',
 'Estoque = 0 é um valor conhecido; ausente ou nulo é desconhecido. Uma seleção vazia ou com qualquer estoque desconhecido não possui total completo. Preço de catálogo não é receita realizada.']),
 section('Meta: um cálculo por SKU', ['Target Stock'], [
 'Demanda observada = soma das unidades vendidas daquele SKU em todas as datas e para todos os clientes. Só calcule a meta se essa demanda for positiva.',
 'Meta do SKU = maior entre 10 e o arredondamento para cima de (unidades × 1,25). Some as metas dos SKUs elegíveis. Sem demanda não significa comprar dez: nenhuma meta é atribuída.']),
 section('Falta para a meta', ['Reorder Qty'], [
 'Para cada SKU elegível, falta = maior entre 0 e (meta − estoque). Some essas faltas positivas, nunca a demanda e o estoque agrupados. O excedente de um produto não cobre a falta de outro.',
 'Se QUALQUER SKU elegível tiver estoque desconhecido, a falta total fica em branco. Se nenhum SKU for elegível, também fica em branco. Com estoque conhecido e sem falta, o resultado é zero unidades.']),
 section('Status e cor: qual regra vem primeiro?', ['Stock Status','Stock Status Color'], [
 'Para um SKU: 1. estoque desconhecido → Unknown Stock; 2. sem demanda → No Observed Demand; 3. estoque zero → Out of Stock; 4. abaixo da meta → Low Stock; 5. demais → Healthy.',
 'Vermelho = sem estoque, âmbar = abaixo da meta, verde = saudável, cinza = demais. Um conjunto de SKUs não recebe um status único. A falta orienta investigação: não é previsão nem pedido de compra.']),
 section('Rankings não são fichas mensais', [], [
 'Receita líquida em TODAS as datas simuladas: Top 10 categorias, Top 8 estados dos clientes e Top 10 nomes de produtos, em ordem decrescente. O ranking agrupa por nome de produto, não por SKU individual.',
 'Os filtros de categoria, marca, estado e departamento afetam vendas. A lista de reposição ordena pela falta do produto, sem restringi-la ao Top 10 de receita. Reset limpa os quatro filtros.']),
 section('Conferência da fila', [], [
 'Na revisão de 22/12/2026, 194 SKUs tinham 9.779 unidades em estoque; 189 tinham demanda e cinco ficaram sem meta. Faltavam 435 unidades, distribuídas por 40 SKUs.',
 'Sportbike Motorcycle: 20 vendidas, estoque 0. Meta = máx(10; 20 × 1,25) = 25; falta = 25. Sem prazo de entrega, custo, lote mínimo e serviço-alvo, esse número não determina a compra.'])
 ]}
];
const intro = 'Fonte: DummyJSON, dados sintéticos de carrinhos, catálogo e clientes. O modelo usa a ocorrência de item (carrinho + posição da linha), não o par carrinho/produto. A amostra de 208 carrinhos gerou 800 linhas, mas apenas 788 pares distintos. A moeda não foi informada. Os exemplos abaixo são contas sobre a fonte, não evidência de atualização do Desktop.';
export function markdown(){
 const out=['# Como calculamos os indicadores', '',intro,'','**No Power BI:** abra as abas **Regras de vendas** e **Regras de estoque**. O mesmo texto abaixo está no relatório; não é preciso abrir o DAX. Os totais, taxas e cores obedecem aos mesmos escopos em ambas as leituras.',''];
 for(const page of pages){out.push('## '+page.title,'');for(const c of page.sections){out.push('### '+c.title,'',...c.paragraphs.flatMap(p=>[p,'']));if(c.measures.length)out.push('Medidas no modelo: '+c.measures.map(n=>'\`'+n+'\`').join(', ')+'.','');}}
 out.push('## Como conferir uma nova atualização','','Confira [o contrato das três fontes](source-contract.md), [a reconciliação independente da amostra](decisions-and-limitations.md) e [os testes no Power BI Desktop](desktop-acceptance.md). Dados incompletos ou valores inválidos não devem ser silenciosamente transformados em zero. A marca ausente permanece desconhecida. Uma atualização nova pode mudar os valores, mas não a regra.','');return out.join('\n');
}
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const text=(value,size,bold,color)=>({textRuns:[{value,textStyle:{fontFamily:bold?'Segoe UI Semibold':'Segoe UI',fontSize:size+'px',color}}]});
export function buildGuide(reportRoot){
 const dir=path.join(reportRoot,'definition/pages'), indexPath=path.join(dir,'pages.json'), index=JSON.parse(fs.readFileSync(indexPath));
 const base=JSON.parse(fs.readFileSync(path.join(dir,index.activePageName,'page.json')));
 const template=JSON.parse(fs.readFileSync(path.join(dir,index.activePageName,'visuals/72bc53efea1b4f71b2c3/visual.json')));
 for(const page of pages){
  const root=path.join(dir,page.id); write(path.join(root,'page.json'),{...base,name:page.id,displayName:page.tab,height:900,width:1600,displayOption:'FitToPage'});
  function box(i,x,y,w,h,paras){const v=structuredClone(template);v.name=page.id.slice(0,16)+page.id.slice(-2)+String(i).padStart(2,'0');v.position={x,y,width:w,height:h,z:i,tabOrder:i};v.visual.objects.general[0].properties.paragraphs=paras;write(path.join(root,'visuals',v.name,'visual.json'),v);}
  box(0,40,20,1520,88,[text(page.title,32,true,'#103A73'),text(page.sub,17,false,'#475A70')]);
  page.sections.forEach((s,i)=>box(i+1,40+(i%2)*773,118+Math.floor(i/2)*251,745,238,[text(s.title,23,true,'#103A73'),...s.paragraphs.map(p=>text(p,18,false,'#243951'))]));
 }
 index.pageOrder=[...index.pageOrder.filter(id=>!pages.some(p=>p.id===id)),...pages.map(p=>p.id)];write(indexPath,index);
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) fs.writeFileSync(new URL('../docs/como-calculamos.md',import.meta.url),markdown());
