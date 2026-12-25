"""The published case uses the existing independent oracle, not a second model."""
import unittest

import verify_numbers as v

SCOPE_LABELS = {
    'catalog': 'Catálogo / Catalog',
    'motorcycle': 'Categoria motorcycle / Motorcycle category',
    'sportbike': 'Sportbike Motorcycle',
}
FIELDS = ('Units Sold', 'Current Stock', 'Target Stock', 'ShortSKUs', 'Reorder Qty', 'Stock Status')
HEADER = (
    '| Recorte / Scope | SKUs | Demanda / Units sold | Estoque / Stock | Meta / Target '
    '| SKUs com falta / Short SKUs | Falta / Shortfall | Status por SKU / SKU status |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
)
START = '<!-- CASE_EVIDENCE_BEGIN -->'
END = '<!-- CASE_EVIDENCE_END -->'


def expected_table(ledger):
    numbers = v.values(ledger)

    def display(value):
        return '—' if value is None else str(value)

    rows = list(HEADER)
    for scope, label in SCOPE_LABELS.items():
        selected = sum(t[2] for t in ledger['scopes'][scope]['stockDemandMultiplicity'])
        fields = [label, selected] + [numbers[scope][f] for f in FIELDS]
        rows.append('| ' + ' | '.join(map(display, fields)) + ' |')
    return '\n'.join(rows)


def evidence_section(markdown):
    if markdown.count(START) != 1 or markdown.count(END) != 1:
        raise ValueError('case must contain one evidence table; update docs/case-study.md from the oracle')
    return markdown.split(START)[1].split(END)[0].strip()


class RecruiterCase(unittest.TestCase):
    def setUp(self):
        self.ledger = v.read('source-ledger.json')
        self.case = (v.ROOT / 'docs/case-study.md').read_text(encoding='utf-8')

    def test_published_case_matches_independent_oracle(self):
        self.assertEqual(evidence_section(self.case), expected_table(self.ledger),
                         'Case table is stale; use the independent reference, never a simulated Desktop export')

    def test_pooled_stock_fails_case_table_check(self):
        # Both published category totals are true; their pooled difference is the wrong rule.
        motorcycle = v.values(self.ledger)['motorcycle']
        pooled = max(0, motorcycle['Target Stock'] - motorcycle['Current Stock'])
        self.assertEqual(pooled, 0)
        self.assertEqual(motorcycle['Reorder Qty'], 44)
        row = next(line for line in evidence_section(self.case).splitlines()
                   if SCOPE_LABELS['motorcycle'] in line)
        changed = row.replace('| 44 |', '| 0 |')
        self.assertNotEqual(row, changed)
        wrong = self.case.replace(row, changed)
        self.assertNotEqual(evidence_section(wrong), expected_table(self.ledger))

    def test_case_is_linked_from_both_readmes(self):
        for filename in ('README.md', 'README.pt-BR.md'):
            self.assertIn('(docs/case-study.md)', (v.ROOT / filename).read_text(encoding='utf-8'))
