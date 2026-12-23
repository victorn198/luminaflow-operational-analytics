"""Negative witnesses: intentional errors are rejected; successful comparator plumbing is not a native run."""
import copy
import csv
import json
import math
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import verify_numbers as v

class VerifiedNumbers(unittest.TestCase):
    def setUp(self):
        self.ledger=v.read('source-ledger.json')
        self.truth=v.values(self.ledger)
    def export(self,path,rows):
        with path.open('w',encoding='utf-8-sig',newline='') as f:
            fields=['Scope',*self.truth['catalog']]
            w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
            for scope,row in rows.items():w.writerow({'Scope':scope,**row})
    def test_export_cli_rejects_historical_wrong_answers_and_missing_scope(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'simulated-comparator-input.csv'
            def run(rows):
                self.export(f,rows)
                return subprocess.run([sys.executable,str(v.HERE/'verify_numbers.py'),'--desktop',str(f)],capture_output=True,text=True)
            self.assertEqual(run(self.truth).returncode,0) # synthetic transport control, never evidence of Desktop
            for sc,k,bad in [('catalog','Rows',788),('catalog','Reorder Qty',3022),('catalog','Reorder Qty',0),('catalog','Weighted Discount Rate MoM',23.4),('motorcycle','Average Order Value Current Month',0),('motorcycle','Average Order Value MoM',-1.0),('sportbike','Stock Status','Healthy')]:
                with self.subTest(scope=sc,key=k,value=bad):
                    corrupt=copy.deepcopy(self.truth);corrupt[sc][k]=bad;r=run(corrupt);self.assertNotEqual(r.returncode,0);self.assertIn(k+' expected',r.stderr)
            del self.truth['motorcycle'];self.assertNotEqual(run(self.truth).returncode,0)
    def test_sku_grain_and_unknown_stock_change_observable_result(self):
        l=copy.deepcopy(self.ledger);l['scopes']['sportbike']['stockDemandMultiplicity']=[[None,20,1]]
        r=v.values(l)['sportbike']
        self.assertIsNone(r['Current Stock']);self.assertIsNone(r['Reorder Qty']);self.assertEqual(r['Target Stock'],25)
        self.assertEqual(r['Stock Status'],'Unknown Stock')
        l['scopes']['sportbike']['stockDemandMultiplicity']=[[0,0,1]]
        r=v.values(l)['sportbike'];self.assertIsNone(r['Reorder Qty']);self.assertIsNone(r['Target Stock']);self.assertEqual(r['Stock Status'],'No Observed Demand')
    def test_native_measure_and_swapped_valid_binding_fail_release_gate(self):
        original=v.TMDL.read_text(encoding='utf-8')
        with tempfile.TemporaryDirectory() as tmp:
            t=Path(tmp)/'SalesLines.tmdl';t.write_text(original.replace('[Target Stock] - [Current Stock]',"[Target Stock] - MIN('Products'[StockUnits])"),encoding='utf-8')
            self.assertNotEqual(t.read_text(encoding='utf-8'),original)
            with patch.object(v,'TMDL',t),self.assertRaisesRegex(ValueError,'DAX changed'):v.check()
        changed=v.bindings()
        rows=next(rows for rows in changed.values() if any(row[2]=='Net Revenue Current Month' for row in rows))
        next(row for row in rows if row[2]=='Net Revenue Current Month')[2]='Gross Revenue'
        with patch.object(v,'bindings',return_value=changed),self.assertRaisesRegex(ValueError,'visual bindings changed'):v.check()
    def test_independent_reference_expected_ranges_are_explicit(self):
        c=self.truth['catalog'];self.assertEqual((c['Rows'],c['CartSkuPairs'],c['ShortSKUs'],c['Reorder Qty']),(800,788,40,435))
        self.assertAlmostEqual(c['Weighted Discount Rate Current Month'],.133412,places=5)
        self.assertAlmostEqual(c['Weighted Discount Rate Previous Month'],.108142,places=5)
        self.assertAlmostEqual(c['Weighted Discount Rate MoM'],2.527019426053008,places=10)
        self.assertEqual(self.truth['motorcycle']['Latest Operational Month'],'2025-12-31');self.assertIsNone(self.truth['motorcycle']['Average Order Value Current Month'])
        self.assertEqual(v.check(),self.truth)

if __name__=='__main__':unittest.main()
