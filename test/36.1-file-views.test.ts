// 2.36.0 file views: a workbook read as Excel shows it (number formats with Latvian separators, theme tints, merges, hidden rows /
// columns, frozen panes, styled empty cells near the data only), and Word field instructions kept out of a docx's text.
// Invented workbooks and documents built in memory; no Office is started.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { docxText } from "../src/sources/text/docx.ts";
import { formatNumber, tinted, xlsxView } from "../src/sources/view/xlsx-view.ts";

const xlsx = (sheet: string, styles = "", shared: string[] = []) =>
	zipSync({
		"xl/workbook.xml": strToU8(`<workbook xmlns:r="r"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Tāme" sheetId="1" r:id="rId1"/></sheets></workbook>`),
		"xl/_rels/workbook.xml.rels": strToU8(`<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`),
		"xl/worksheets/sheet1.xml": strToU8(sheet),
		"xl/styles.xml": strToU8(styles),
		"xl/sharedStrings.xml": strToU8(`<sst>${shared.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`),
	});

test("Excel number formats show with Latvian separators; dates and literal text in a format stay as written", () => {
	assert.equal(formatNumber(1234567.891, "#,##0.00"), "1 234 567,89");
	assert.equal(formatNumber(0.155, "0.0%"), "15,5%");
	assert.equal(formatNumber(12.5, "0.0\" gab.\""), "12,5 gab.");
	assert.equal(formatNumber(12.5, 0), "12,5");
	// 14 is the PC's short date: day.month.year on a Latvian PC
	assert.equal(formatNumber(46359, 14), "03.12.2026");
	assert.equal(formatNumber(46359, "dd.mm.yyyy."), "03.12.2026.");
});

test("theme tints lighten towards white and darken towards black as Excel does", () => {
	assert.equal(tinted("4472C4", 0), "4472C4");
	assert.equal(tinted("FFFFFF", -0.5), "808080");
	assert.equal(tinted("000000", 0.5), "808080");
	// accent 1 at 80 % lighter: Excel's light blue fill
	assert.equal(tinted("5B9BD5", 0.7999816888943144), "DEEBF7");
});

test("a sheet: values, styles, merges, hidden row and column, frozen panes, gridlines off", () => {
	const styles = `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
		<fonts><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="12"/><color theme="1"/><name val="Arial"/></font></fonts>
		<fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor theme="8" tint="0.7999816888943144"/></patternFill></fill></fills>
		<borders><border/><border><left style="thin"><color indexed="64"/></left><bottom style="medium"><color rgb="FFFF0000"/></bottom></border></borders>
		<cellXfs><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1"/></cellXfs></styleSheet>`;
	const sheet = `<worksheet><sheetViews><sheetView showGridLines="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" state="frozen"/></sheetView></sheetViews>
		<sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="20" customWidth="1"/><col min="3" max="3" width="5" hidden="1"/></cols>
		<sheetData>
			<row r="1" ht="30" customHeight="1"><c r="A1" s="1" t="s"><v>0</v></c><c r="B1" s="1"/></row>
			<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="2"><v>6408235.931</v></c><c r="C2"><v>9</v></c><c r="D2" t="b"><v>1</v></c></row>
			<row r="3" hidden="1"><c r="A3" t="inlineStr"><is><t>slēpta</t></is></c></row>
			<row r="4"><c r="A4" s="3"/><c r="B4" t="str"><f>A2</f><v>Būvkonstrukcijas</v></c></row>
			<row r="300"><c r="A300" s="3"/></row>
		</sheetData><mergeCells><mergeCell ref="A1:B1"/></mergeCells></worksheet>`;
	const v = xlsxView(xlsx(sheet, styles, ["Kopsavilkums", "Par kopējo summu"]));
	const s = v.sheets[0]!;
	assert.equal(s.name, "Tāme");
	assert.equal(s.gridlines, false);
	// column C is hidden: A, B, D
	assert.deepEqual(s.colNos, [1, 2, 4]);
	assert.equal(s.cols[0], Math.round(20 * 7 + 5));
	// row 3 hidden; the styled empty cell at row 300 is far from the data and is not part of the table
	assert.deepEqual(s.rows.map((r) => r.r), [1, 2, 4]);
	assert.equal(s.rows[0]!.h, 40);
	assert.deepEqual(s.merges, [{ r: 0, c: 0, rs: 1, cs: 2 }]);
	assert.deepEqual(s.frozen, { rows: 1, cols: 1 });
	const row2 = s.rows[1]!.cells;
	assert.equal(row2[0]!.t, "Par kopējo summu");
	assert.deepEqual(row2[1], { t: "6 408 235,93", s: 2, n: 1 });
	assert.deepEqual(row2[2], { t: "TRUE", s: 0, n: 1 });
	// a formula's string result, and an empty cell drawn for its border
	assert.equal(s.rows[2]!.cells[1]!.t, "Būvkonstrukcijas");
	assert.deepEqual(s.rows[2]!.cells[0], { t: "", s: 3 });
	const head = v.styles[1]!;
	assert.match(head, /font-weight:bold/);
	assert.match(head, /background:#DEEBF7/);
	assert.match(head, /border-left:1px solid #000/);
	assert.match(head, /border-bottom:2px solid #FF0000/);
	assert.match(head, /text-align:center/);
	assert.match(head, /white-space:pre-wrap/);
});

test("a docx's text has Word's results, not its field instructions or deleted text", () => {
	const doc = `<w:document><w:body>
		<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r></w:p>
		<w:p><w:r><w:t>1. Vispārīgā informācija</w:t></w:r><w:r><w:tab/></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGEREF _Toc225857591 \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>3</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>
		<w:p><w:del><w:r><w:delText>vecais teksts</w:delText></w:r></w:del><w:r><w:t>jaunais teksts</w:t></w:r></w:p>
	</w:body></w:document>`;
	const text = docxText(zipSync({ "word/document.xml": strToU8(doc) }));
	assert.doesNotMatch(text, /TOC|PAGEREF|vecais/);
	assert.match(text, /1\. Vispārīgā informācija\t3/);
	assert.match(text, /jaunais teksts/);
});
