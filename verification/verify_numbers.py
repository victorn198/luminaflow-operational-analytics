"""Independent reference and fail-closed Desktop export check (Python stdlib only)."""
import argparse, calendar, csv, datetime as dt, hashlib, json, math, re, sys
from collections import Counter
from pathlib import Path
from source_ledger import capture
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
TMDL=ROOT/'power_bi/LuminaFlow.SemanticModel/definition/tables/SalesLines.tmdl'
MODELNO=ROOT/'power_bi/LuminaFlow.SemanticModel/definition/tables'
PBIR=ROOT/'power_bi/LuminaFlow.Report/definition/pages'
BASE=['Net Revenue','Orders','Units Sold','Average Order Value','Active Clients','Weighted Discount Rate']
SCOPE={'catalog':None,'motorcycle':('Category','motorcycle'),'sportbike':('Product Name','Sportbike Motorcycle')}
ROOTKEYS=['Rows','CartSkuPairs','UnknownStockSKUs','ShortSKUs']
def read(n):return json.loads((HERE/n).read_text(encoding='utf-8'))
def div(a,b):return None if a is None or b is None or b==0 else a/b

def values(ledger):
    anchor=dt.date.fromisoformat(ledger['anchorMonth']+'-01');prev=anchor-dt.timedelta(days=1)
    result={}
    for name,s in ledger['scopes'].items():
        tot=s['all']
        def p(a):
            n,g,q,o,cl,*_=a
            return {'Net Revenue':n/100,'Orders':o,'Units Sold':q,'Average Order Value':div(n/100,o),'Active Clients':cl,'Weighted Discount Rate':div(g-n,g)}
        def period(m):return p(s['months'].get(m,[0]*7))
        a,b=period(anchor.isoformat()[:7]),period(prev.isoformat()[:7])
        numbers=p(tot);numbers.update({'Gross Revenue':tot[1]/100,'Discount Value':(tot[1]-tot[0])/100,'Latest Operational Month':anchor.replace(day=calendar.monthrange(anchor.year,anchor.month)[1]).isoformat(),'Net Revenue Card Title':'Net Revenue | '+calendar.month_abbr[anchor.month]+' '+str(anchor.year)})
        for k in BASE:
            v,w=a[k],b[k];delta=None if v is None or w is None else (100*(v-w) if k=='Weighted Discount Rate' else div(v-w,w))
            numbers[k+' Current Month']=v;numbers[k+' Previous Month']=w;numbers[k+' MoM']=delta
            good=(delta or 0)*(-1 if k=='Weighted Discount Rate' else 1)
            numbers[k+' MoM Color']='#166B43' if good>0 else '#AF2929' if good<0 else '#526579'
        tr=s['stockDemandMultiplicity'];sel=sum(m for _,_,m in tr);unknown=sum(m for st,q,m in tr if st is None)
        eligible=[(st,max(10,(q*5+3)//4),m) for st,q,m in tr if q>0];known=[(max(0,t-st),m) for st,t,m in eligible if st is not None]
        target=sum(t*m for _,t,m in eligible) if eligible else None
        current=None if not sel or unknown else sum(st*m for st,_,m in tr)
        reorder=None if not eligible or any(st is None for st,_,_ in eligible) else sum(n*m for n,m in known)
        status=None if sel!=1 else ('Unknown Stock' if current is None else 'No Observed Demand' if target is None else 'Out of Stock' if current==0 else 'Low Stock' if current<target else 'Healthy')
        numbers.update({'Current Stock':current,'Target Stock':target,'Reorder Qty':reorder,'Stock Status':status,'Stock Status Color':{'Out of Stock':'#AF2929','Low Stock':'#855000','Healthy':'#166B43'}.get(status,'#526579'),'Rows':tot[5],'CartSkuPairs':tot[6],'UnknownStockSKUs':unknown,'ShortSKUs':sum(m for gap,m in known if gap>0)})
        result[name]=numbers
    return result

def model_shapes(text):
    measures={}
    for name,body in re.findall(r"^\tmeasure (.+?) =(.*?)(?=^\t(?:measure |column |partition |///)|\Z)",text,re.M|re.S):
        # Executable expression only; whitespace, captions, formats and comments are not numerical proof.
        body=re.split(r'^\t\t(?:lineageTag:|formatString:|displayFolder:|isHidden\b|annotation |description:)',body,flags=re.M)[0]
        expr=' '.join(body.split());measures[name.strip("'")]=hashlib.sha256(expr.encode()).hexdigest()
    return measures

def visual_fields(doc,path=''):
    out=[]
    if isinstance(doc,list):
        for i,x in enumerate(doc):out+=visual_fields(x,path+'/'+str(i))
    elif isinstance(doc,dict):
        for k,v in doc.items():
            loc=path+'/'+k
            if k=='Measure' and isinstance(v,dict):out.append([loc,v['Expression']['SourceRef'].get('Entity'),v['Property']])
            out+=visual_fields(v,loc)
    return out

def bindings():
    out={}
    for f in sorted(PBIR.glob('*/visuals/*/visual.json')):
        fields=visual_fields(json.loads(f.read_text(encoding='utf-8-sig')))
        if fields:out[f.parent.name]=fields
    return out

def compare(measured,exp):
    if set(measured)!=set(exp):raise ValueError('Missing, unexpected or duplicated scope(s)')
    for sc in exp:
        if set(measured[sc])!=set(exp[sc]):raise ValueError('Missing or unexpected column on '+sc)
        for k,n in exp[sc].items():
            v=measured[sc][k]
            if n is None:ok=v in ('',None)
            elif isinstance(n,str):ok=v==n
            else:
                try:ok=math.isclose(float(v),n,rel_tol=1e-10,abs_tol=1e-8)
                except (TypeError,ValueError):ok=False
            if not ok:raise ValueError(f'{sc}: {k} expected {n!r}, found {v!r}')

def native_query(cols):
    def row(sc):
        special={'Rows':"COUNTROWS('SalesLines')",'CartSkuPairs':"COUNTROWS(SUMMARIZE('SalesLines','SalesLines'[CartId],'SalesLines'[ProductId]))",'UnknownStockSKUs':"COUNTROWS(FILTER(VALUES('Products'[ProductId]),ISBLANK([Current Stock])))+0",'ShortSKUs':"COUNTROWS(FILTER(VALUES('Products'[ProductId]),[Reorder Qty]>0))+0",'Latest Operational Month':'FORMAT([Latest Operational Month],"yyyy-MM-dd","en-US")'}
        pairs=',\n    '.join('"'+k+'", '+special.get(k,'['+k+']') for k in cols)
        body='ROW("Scope", "'+sc+'",\n    '+pairs+')'
        if SCOPE[sc]:
            f,v=SCOPE[sc];body='CALCULATETABLE('+body+', TREATAS({"'+v+'"}, \'Products\'['+f+']))'
        return body
    return '// Run on refreshed native model. Export as unformatted UTF-8 CSV, no thousands separators.\nEVALUATE\nUNION(\n'+',\n'.join(row(s) for s in SCOPE)+'\n)\nORDER BY [Scope]\n'

def check():
    ledger=read('source-ledger.json');ev=values(ledger);contract=read('measure-contract.json');actual=model_shapes(TMDL.read_text(encoding='utf-8'))
    ledger_digest=hashlib.sha256((HERE/'source-ledger.json').read_text(encoding='utf-8').encode()).hexdigest()
    if ledger_digest!=contract['sourceLedgerSha256']:raise ValueError('source ledger changed; regenerate only from the two reviewed fingerprints')
    if set(contract['sourceFields'])!=set(actual) or any(not x for x in contract['sourceFields'].values()):raise ValueError('missing source lineage')
    partitions={p.name:hashlib.sha256(p.read_text(encoding='utf-8').split('\n\tpartition ',1)[1].encode()).hexdigest() for p in MODELNO.glob('*.tmdl') if '\n\tpartition ' in p.read_text(encoding='utf-8')}
    if partitions!=contract['partitions']:raise ValueError('native source partition or calendar changed; review source-to-model contract')
    if set(actual)!=set(contract['classes']) or set(ev['catalog'])!=set(actual)|set(ROOTKEYS):raise ValueError('coverage: every native measure needs independent result and class')
    if actual!=contract['expressionSha256']:raise ValueError('DAX changed: reconcile affected measures independently; obtain real Desktop evidence before accepting changed hashes')
    if bindings()!=contract['nativeMeasureBindings']:raise ValueError('native visual bindings changed; review field/role, not just measure existence')
    if native_query(list(ev['catalog']))!=(HERE/'native-audit.dax').read_text(encoding='utf-8'):raise ValueError('native export contract changed: regenerate its exact DAX')
    if ev['catalog']['Rows']!=800 or ev['catalog']['CartSkuPairs']!=788 or ev['catalog']['Reorder Qty']!=435 or ev['catalog']['ShortSKUs']!=40 or ev['motorcycle']['Average Order Value Current Month'] is not None:raise ValueError('reference changed beyond pinned baseline')
    return ev

def main():
    arg=argparse.ArgumentParser();arg.add_argument('--source',nargs=2,metavar=('CARTS','PRODUCTS'));arg.add_argument('--desktop',type=Path);o=arg.parse_args()
    ev=check()
    if o.source:
        if capture(*o.source)!=read('source-ledger.json'):raise ValueError('source projection differs from reviewed aggregate witness')
        print('Both raw DummyJSON hashes and full anonymous SQLite projection match.')
    if o.desktop:
        with o.desktop.open(encoding='utf-8-sig',newline='') as f:
            reader=csv.DictReader(f);raw=reader.fieldnames or [];cols=[k.strip('[]') for k in raw]
            if len(set(cols))!=len(cols) or 'Scope' not in cols:raise ValueError('ambiguous/missing CSV header')
            measured={}
            for record in reader:
                if None in record or None in record.values():raise ValueError('truncated or overlong row')
                row=dict(zip(cols,[record[k] for k in raw]));sc=row.pop('Scope')
                if sc in measured:raise ValueError('duplicate scope '+sc)
                measured[sc]=row
        compare(measured,ev);print('Export supplied: numeric, blank and presentation results matched in all 3 scopes. Confirm origin/version of export separately.')
    else:print('Static gate: 39 measures x 3 scopes + 4 source controls per scope. No Desktop export supplied; native execution NOT verified.')
if __name__=='__main__':main()
