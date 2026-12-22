import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {contracts,checkPartition,modelPath,auditResponses} from '../scripts/source/check.mjs';
for(const name of Object.keys(contracts))test(name+': committed M and endpoint/column contract',async()=>{
  await checkPartition(name,await readFile(modelPath(name),'utf8'));
});
function fixture(){
 const line={id:7,price:3,quantity:1,total:3,discountedTotal:2.7,discountPercentage:10};
 return { Clients:{users:[{id:9,address:{state:'SP'},company:{department:'Ops'}}],skip:0,limit:1,total:1},
  Products:{products:[{id:7,title:'Example',category:'Demo',price:3,stock:0}],skip:0,limit:1,total:1},
  SalesLines:{carts:[{id:3,userId:9,products:[{...line},{...line}],totalProducts:2}],skip:0,limit:1,total:1} };
}
test('zero stock and unknown brand are valid; repeated cart SKU occurrences are preserved',()=>{
 assert.deepEqual(auditResponses(fixture()),{clients:1,products:1,carts:1,lines:2,repeatedCartSkuOccurrences:1,missingBrand:1,unknownStock:0});
});
const cases=[
 ['truncated collection', p=>p.Clients.total++, /incomplete source/],
 ['duplicate dimension key', p=>{p.Products.products.push(p.Products.products[0]);p.Products.limit=p.Products.total=2;},/duplicate source key/],
 ['unprojected user response', p=>p.Clients.users[0].unrequested='ignore me',/unprojected/],
 ['stock field absent in every response row',p=>delete p.Products.products[0].stock,/stock field absent/],
 ['absent product',p=>p.SalesLines.carts[0].products[0].id=77,/unknown product/],
 ['absent client',p=>p.SalesLines.carts[0].userId=88,/unknown client/],
 ['truncated cart lines',p=>p.SalesLines.carts[0].products.pop(),/incomplete cart/],
 ['negative money',p=>p.SalesLines.carts[0].products[0].discountedTotal=-1,/line values/],
];
for(const [label,change,error] of cases)test(label,()=>{const p=fixture();change(p);assert.throws(()=>auditResponses(p),error);});
test('altered endpoint guard or syntactically invalid M is rejected',async()=>{
 const t=await readFile(modelPath('Clients'),'utf8');
 await assert.rejects(checkPartition('Clients',t.replace('limit = "0"','limit = "1"')),/request/);
 await assert.rejects(checkPartition('Clients',t.replace(/(let\r?\n)/,'$1  x = ,\n')),/invalid M syntax/);
});
test('unknown stock is representable without dropping known SKUs',()=>{
 const p=fixture();
 p.Products.products.push({id:8,title:'Unavailable',category:'Demo',price:2,stock:null},{id:10,title:'Omitted',category:'Demo',price:2});
 p.Products.limit=p.Products.total=3;
 assert.equal(auditResponses(p).unknownStock,2);
 const allNull=fixture();allNull.Products.products[0].stock=null;
 assert.equal(auditResponses(allNull).unknownStock,1);
});
test('negative and fractional stock never become unknown or zero',()=>{
 for(const stock of [-1,1.5]){const p=fixture();p.Products.products[0].stock=stock;assert.throws(()=>auditResponses(p),/invalid stock/);}
});
test('actual M cannot regress to throwing on a single absent stock',async()=>{
 const t=await readFile(modelPath('Products'),'utf8');
 await assert.rejects(checkPartition('Products',t.replace('Record.FieldOrDefault(Product, "stock", null)','Product[stock]')),/preserve individual unknowns/);
});
