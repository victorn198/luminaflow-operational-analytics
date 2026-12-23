"""Reviewable, aggregate-only witness from the two pinned DummyJSON responses. No DAX/model imports."""
import datetime as dt
import hashlib
import json
import sqlite3
from decimal import Decimal
from pathlib import Path

PINS = {
    'carts':'3ba67f5c6dea9a4e49805e3205782172ea4056107de9a6f0f22dc93e25f9ce2a',
    'products':'d42fe3d19a0b6d8f1aca9a834e115dfab73443412e1e036f449d9444a947c3bb',
}
FILTERS={'catalog':('1=1',None),'motorcycle':('p.category=?','motorcycle'),'sportbike':('p.title=?','Sportbike Motorcycle')}

def capture(cartfile, productfile):
    payload={}
    for k,f in zip(PINS,(cartfile,productfile)):
        b=Path(f).read_bytes()
        if hashlib.sha256(b).hexdigest()!=PINS[k]: raise ValueError(f'{k}: source fingerprint changed; do not reset expected values automatically')
        payload[k]=json.loads(b,parse_float=Decimal)[k]
    c=sqlite3.connect(':memory:')
    c.executescript("CREATE TABLE p(id INTEGER PRIMARY KEY,category TEXT,title TEXT,stock INTEGER); CREATE TABLE f(cart INTEGER, client INTEGER,ordinal INTEGER,pid INTEGER,month TEXT,qty INTEGER,gross INTEGER,net INTEGER,PRIMARY KEY(cart,ordinal));")
    for p in payload['products']:c.execute('insert into p values(?,?,?,?)',(p['id'],p['category'],p['title'],p.get('stock')))
    for a in payload['carts']:
        m=(dt.date(2025,1,1)+dt.timedelta(days=((a['id']-1)*37)%365)).isoformat()[:7]
        for o,x in enumerate(a['products'],1):
            cents=lambda v:int((Decimal(v)*100).to_integral_exact())
            c.execute('insert into f values(?,?,?,?,?,?,?,?)',(a['id'],a['userId'],o,x['id'],m,x['quantity'],cents(x['total']),cents(x['discountedTotal'])))
    if c.execute('select count(*) from f left join p on pid=id where id is null').fetchone()[0]:raise ValueError('orphan SKU')
    cur=c.execute('select max(month) from f').fetchone()[0]
    out={'sourceSha256':PINS,'anchorMonth':cur,'scopes':{}}
    for scope,(sel,param) in FILTERS.items():
        args=() if param is None else (param,)
        def sql(stmt):return c.execute(stmt,args).fetchall()
        sales=' from f join p on f.pid=p.id where '+sel
        cols='sum(net),sum(gross),sum(qty),count(distinct cart),count(distinct client),count(*),count(distinct printf("%i:%i",cart,pid))'
        hist=sql('select '+cols+sales)[0]
        bymonth={r[0]:r[1:] for r in sql('select month,'+cols+sales+' group by month')}
        # No SKU/cart/client IDs are retained. Group identical stock and lifetime demand pairs with multiplicities.
        stock=sql('select stock,coalesce(units,0),count(*) from p left join(select pid,sum(qty) units from f group by pid) q on q.pid=p.id where '+sel+' group by 1,2 order by 1,2')
        out['scopes'][scope]={'all':hist,'months':bymonth,'stockDemandMultiplicity':stock}
    c.close()
    return json.loads(json.dumps(out))
