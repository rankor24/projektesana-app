// Facts are shown the way project documentation names and writes them, never as the storage key.
import assert from "node:assert/strict";
import { test } from "node:test";
import { factLabel, factValue, labelLookup } from "../src/shared/fact-label.ts";

test("known keys get documentation names in both languages; IFC keys follow the BIP pattern", () => {
	assert.equal(factLabel("bim.coordinates.northingMm", undefined, "lv"), "Ziemeļu koordināta (N)");
	assert.equal(factLabel("bim.coordinates.northingMm", undefined, "en"), "Northing (N)");
	assert.equal(factLabel("bim.ifc.site.longName", undefined, "lv"), "IFC zemesgabala pilnais nosaukums (IfcSite LongName)");
	assert.equal(factLabel("bim.ifc.project.name", undefined, "en"), "IFC project name (IfcProject Name)");
	assert.equal(factLabel("profile.cadastralNo", undefined, "lv"), "Kadastra apzīmējums");
});

test("an agent's own key shows its label; without one the key becomes words, never the dotted key", () => {
	assert.equal(factLabel("topo.approvedOn", "Topogrāfijas apstiprināšanas datums", "lv"), "Topogrāfijas apstiprināšanas datums");
	assert.equal(factLabel("topo.approvedOn", undefined, "lv"), "Topogrāfija: approved on");
	const label = labelLookup([{ key: "tn.number", label: "Tehnisko noteikumu numurs" }, { key: "tn.number" }], "lv");
	assert.equal(label("tn.number"), "Tehnisko noteikumu numurs");
});

test("values with a unit in the key are written in that unit", () => {
	assert.equal(factValue("bim.coordinates.northingMm", "315000000", "en"), "315,000.000 m");
	assert.equal(factValue("bim.coordinates.elevationMm", "9250", "en"), "+9.250 m");
	assert.equal(factValue("bim.coordinates.projectNorthDeg", "7.8158333", "en"), "7°48′57″");
	assert.equal(factValue("wall.thicknessMm", "300", "en"), "300 mm");
	assert.equal(factValue("profile.totalAreaM2", "1234.5", "en"), "1,234.5 m²");
	assert.equal(factValue("bim.coordinates.system", "LKS-92; LAS-2000,5", "en"), "LKS-92; LAS-2000,5");
	assert.match(factValue("bim.coordinates.eastingMm", "508450000", "lv"), /^508\s450,000 m$/);
});
