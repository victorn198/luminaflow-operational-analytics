import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const definition = path.join(root, "power_bi/LuminaFlow.Report/definition");
const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const pageId = json(path.join(definition, "pages/pages.json")).activePageName;
const pageDir = path.join(definition, "pages", pageId);
const page = json(path.join(pageDir, "page.json"));
const visuals = fs.readdirSync(path.join(pageDir, "visuals"))
  .map((id) => json(path.join(pageDir, "visuals", id, "visual.json")))
  .filter((v) => !v.isHidden);
const role = (type) => visuals.filter((v) => v.visual.visualType === type);
const vco = (v) => v.visual.visualContainerObjects;
const literal = (field) => field?.expr?.Literal?.Value?.replace(/^'|'$/g, "").replaceAll("''", "'");
const alt = (v) => literal(vco(v)?.general?.[0]?.properties?.altText);
const heading = (v) => literal(vco(v)?.title?.[0]?.properties?.text);
const cardFor = (name) => role("cardVisual").find((v) =>
  v.visual.query.queryState.Data.projections[0].nativeQueryRef === name + " Current Month");

test("navigable visuals have distinct native descriptions; textboxes retain actual readable text", () => {
  const described = visuals.filter((v) => v.visual.visualType !== "textbox");
  assert.equal(new Set(described.map(alt)).size, described.length);
  for (const v of described) {
    const description = alt(v);
    assert.ok(description?.trim().length && description.length <= 250, v.name);
  }
  for (const v of role("textbox"))
    assert.ok(v.visual.objects.general[0].properties.paragraphs[0].textRuns[0].value.trim());
});

test("keyboard sequence covers filters/reset, cards, rankings and action table, in visible reading order", () => {
  const focusOrder = [...visuals].sort((a,b) => a.position.tabOrder - b.position.tabOrder);
  const widgets = focusOrder.filter((v) => !["textbox","image"].includes(v.visual.visualType));
  assert.equal(new Set(focusOrder.map((v) => v.position.tabOrder)).size, focusOrder.length);
  assert.deepEqual(widgets.map((v) => v.visual.visualType),
    [...Array(4).fill("slicer"),"bookmarkNavigator",...Array(6).fill("cardVisual"),"barChart","barChart","tableEx","tableEx"]);
  for (const [i,v] of widgets.entries()) {
    const {x,y,width,height} = v.position;
    assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0 && x+width <= page.width && y+height <= page.height, v.name);
    if (i > 0) assert.ok(y > widgets[i-1].position.y || (y === widgets[i-1].position.y && x > widgets[i-1].position.x));
  }
  const reset = json(path.join(definition, "bookmarks/reset_filters.bookmark.json"));
  assert.deepEqual([...reset.options.targetVisualNames].sort(), role("slicer").map((v) => v.name).sort());
});

test("rankings declare the actual Top N and all-date scope, retain focus/options for inspecting exact values", () => {
  const ranks = [...role("barChart"), ...role("tableEx").filter((v) => v.filterConfig?.filters.some((f) => f.type === "TopN"))];
  assert.equal(ranks.length, 3);
  for (const chart of ranks) {
    const f=chart.filterConfig.filters.find((f) => f.type === "TopN");
    const top=f.filter.From[0].Expression.Subquery.Query.Top;
    assert.match(heading(chart), new RegExp("Top " + top + " .* by net revenue.*All dates","i"));
    assert.equal(chart.visual.query.sortDefinition.sort[0].field.Measure.Property, "Net Revenue");
  }
  for (const v of [...role("barChart"), ...role("tableEx")]) {
    const header = vco(v).visualHeader[0].properties;
    for (const feature of ["show","showFocusModeButton","showOptionsMenu"]) assert.equal(literal(header[feature]), "true");
  }
});

test("latest month is sourced dynamically; amounts have no assumed currency; discount level is % but change is pp", () => {
  const revenue = cardFor("Net Revenue"), aov = cardFor("Average Order Value"), rate = cardFor("Weighted Discount Rate");
  assert.equal(vco(revenue).title[0].properties.text.expr.Measure.Property, "Net Revenue Card Title");
  for (const v of [revenue,aov]) {
    assert.doesNotMatch(literal(v.visual.objects.value[0].properties.customFormatString), /[$€£]|USD|BRL/);
    assert.equal(literal(v.visual.objects.value[0].properties.labelDisplayUnits), "0D");
  }
  assert.equal(literal(aov.visual.objects.value[0].properties.labelPrecision), "2D");
  for (const card of role("cardVisual")) {
    const label = literal(card.visual.objects.referenceLabelTitle[0].properties.titleText);
    assert.match(label, card === rate ? /prior month \(pp\)/i : /prior month \(%\)/i);
  }
  assert.match(literal(rate.visual.objects.value[0].properties.customFormatString), /%/);
  assert.match(alt(rate), /percentage points/);
});

test("stock gap and customer-side slicers disclose scope and unavailable estimates", () => {
  const inventory = role("tableEx").find((v) => v.visual.query.sortDefinition.sort[0].field.Measure.Property === "Reorder Qty");
  assert.match(heading(inventory), /modeled gaps/i);
  assert.match(alt(inventory), /only category and brand/i);
  assert.match(alt(inventory), /unknown stock or no observed demand/i);
  for (const v of role("slicer")) {
    const source = v.visual.query.queryState.Values.projections[0].field.Column.Expression.SourceRef.Entity;
    if (source === "Clients") assert.match(literal(v.visual.objects.header[0].properties.text), /sales only/i);
  }
});

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map((c) => parseInt(c,16)/255).map((c) => c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
  return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
}
const contrast = (c1,c2) => {
  const [light,dark] = [luminance(c1),luminance(c2)].sort((a,b) => b-a);
  return (light+0.05)/(dark+0.05);
};
test("small card labels, axis labels and header copy clear 4.5:1 against their defined surface", () => {
  const pageColor=literal(page.objects.background[0].properties.color.solid.color);
  const check=(color,background) => assert.ok(contrast(color,background)>=4.5, color+" on "+background);
  for (const v of role("textbox")) {
    for (const row of v.visual.objects.general[0].properties.paragraphs)
      for (const t of row.textRuns) check(t.textStyle.color,pageColor);
  }
  for (const v of [...role("cardVisual"),...role("barChart")]) {
    const surface=literal(vco(v).background[0].properties.color.solid.color);
    const objects=v.visual.objects;
    for (const field of [objects.referenceLabelTitle?.[0].properties.titleFontColor,objects.categoryAxis?.[0].properties.labelColor,objects.valueAxis?.[0].properties.labelColor])
      if (field) check(literal(field.solid.color),surface);
  }
});
