#!/usr/bin/env node
/*
 * Neptune DXP export parser - step 1 of every migration (see references/MIGRATION-PLAYBOOK.md).
 *
 * Usage:  node <skill>/tools/neptune-parse.js input-source/<app>.xml [outDir]
 *         outDir defaults to input-source/.analysis/<app>/
 *
 * Writes:
 *   tables/<IT_*>.json   every IT_* table as an array of row objects (raw, lossless)
 *   application.json     the APPLICATION header record (UI5_F, UI5_TABLE, ... flags)
 *   screen-tree.txt      indented control tree: attributes, bindings, models and
 *                        event scripts (verbatim) inlined under each control
 *   scripts/*.js         every global SCRIPT control's body, verbatim, one file each
 *   summary.md           counts, pages/dialogs with tree line ranges (for splitting
 *                        analysis across sub-agents), AJAX actions, and a
 *                        "migration flags" list pointing at known playbook rules
 *
 * No dependencies. The export has no CDATA, only standard entity escaping.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const src = process.argv[2];
if (!src) {
	console.error("Usage: node <skill>/tools/neptune-parse.js <export.xml> [outDir]");
	process.exit(1);
}
const xml = fs.readFileSync(src, "utf8");
const base = path.basename(src, path.extname(src));
const outDir = process.argv[3] || path.join(path.dirname(src), ".analysis", base);

function unescape(s) {
	return s
		.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d))
		.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
		.replace(/&amp;/g, "&");
}

function parseRecord(body) {
	const rec = {};
	const re = /<([A-Z0-9_]+)>([^<]*)<\/\1>|<([A-Z0-9_]+)\/>/g;
	let m;
	while ((m = re.exec(body))) {
		if (m[1]) rec[m[1]] = unescape(m[2]);
		else rec[m[3]] = "";
	}
	return rec;
}

// --- tables -----------------------------------------------------------------
const tables = {};
const tableRe = /<(IT_[A-Z_]+)>([\s\S]*?)<\/\1>/g;
let tm;
while ((tm = tableRe.exec(xml))) {
	const rows = [];
	const rowRe = /<(_-[A-Za-z0-9_-]+)>([\s\S]*?)<\/\1>/g;
	let rm;
	while ((rm = rowRe.exec(tm[2]))) rows.push(parseRecord(rm[2]));
	tables[tm[1]] = rows;
}
const appMatch = xml.match(/<APPLICATION>([\s\S]*?)<\/APPLICATION>/);
const application = appMatch ? parseRecord(appMatch[1]) : {};

const content = tables.IT_CONTENT || [];
if (!content.length) {
	console.error("No IT_CONTENT rows found - is this a Neptune asx:abap export?");
	process.exit(1);
}

// --- indexes ----------------------------------------------------------------
function groupBy(rows, keyFn) {
	const map = new Map();
	for (const r of rows || []) {
		const k = keyFn(r);
		if (!map.has(k)) map.set(k, []);
		map.get(k).push(r);
	}
	return map;
}
const bySeq = (a, b) => (a.SEQNR || "").localeCompare(b.SEQNR || "");

const attrsById = groupBy(tables.IT_ATTRIBUTES, r => r.FIELD_ID);
const bindById = groupBy(tables.IT_BINDING, r => r.FIELD_ID);
const modelById = groupBy(tables.IT_MODEL, r => r.FIELD_ID);
const langById = groupBy(tables.IT_LANGUAGE, r => r.FIELD_ID);
const evtById = groupBy(tables.IT_EVENT_SCRIPT, r => r.FIELD_ID);
const scriptById = groupBy(tables.IT_SCRIPT, r => r.FIELD_ID);
const childrenOf = groupBy(content, r => r.FIELD_PARENT);
for (const kids of childrenOf.values()) kids.sort((a, b) => (a.FIELD_POS || "").localeCompare(b.FIELD_POS || ""));
const byId = new Map(content.map(r => [r.FIELD_ID, r]));

function scriptText(rows) {
	return rows.slice().sort(bySeq).map(r => r.TEXT).join("\n");
}

// --- screen tree --------------------------------------------------------------
const PAGE_TYPES = /^(UM5_PAGE|UI5_DYNPA|UM5_DIALOG|UM5_POPOVER|UM5_RESPOP|UM5_ACTSHE|UM5_SPLITAPP|UM5_APP)$/;
const lines = [];
const sections = []; // { id, name, type, start, end }
const ind = d => "  ".repeat(d);

function walk(node, depth, inside) {
	const id = node.FIELD_ID;
	const disabled = node.DISABLED ? "  ** DISABLED **" : "";
	const isSection = PAGE_TYPES.test(node.FIELD_TYPE);
	const start = lines.length + 1;
	lines.push(`${ind(depth)}${node.FIELD_NAME} [${node.FIELD_TYPE}] #${id}${disabled}`);

	for (const a of attrsById.get(id) || []) {
		if (a.VALUE === "" && !a.BINDING_PATH) continue;
		const grp = a.GROUPING && a.GROUPING !== "Properties" ? `(${a.GROUPING}) ` : "";
		const bnd = a.BINDING_PATH ? `  {${a.BINDING_PATH}}` : "";
		lines.push(`${ind(depth + 1)}@ ${grp}${a.ATTRIBUTE} = ${a.VALUE}${bnd}`);
	}
	for (const b of bindById.get(id) || []) {
		const p = b.BINDING_PATH ? ` path=${b.BINDING_PATH}` : "";
		lines.push(`${ind(depth + 1)}~ bind ${b.BIND_OBJECT}/${b.BIND_TYPE}: ${b.BINDING}${p}`);
	}
	for (const m of modelById.get(id) || []) {
		const dir = [m.SEND && "send", m.RECEIVE && "receive"].filter(Boolean).join("+");
		lines.push(`${ind(depth + 1)}~ model ${m.MODEL} (${dir}) #${m.MODEL_ID}`);
	}
	for (const l of langById.get(id) || []) {
		lines.push(`${ind(depth + 1)}~ i18n ${l.LANGUAGE} ${l.ATTRIBUTE}: ${l.FIELD_LABEL}`);
	}
	for (const [evt, rows] of groupBy(evtById.get(id), r => r.EVENT)) {
		lines.push(`${ind(depth + 1)}> event ${evt}:`);
		for (const t of scriptText(rows).split("\n")) lines.push(`${ind(depth + 2)}| ${t}`);
	}
	if (scriptById.has(id)) {
		lines.push(`${ind(depth + 1)}> script (verbatim also in scripts/):`);
		for (const t of scriptText(scriptById.get(id)).split("\n")) lines.push(`${ind(depth + 2)}| ${t}`);
	}
	for (const kid of childrenOf.get(id) || []) walk(kid, depth + 1, inside || isSection);
	if (isSection) sections.push({ id, name: node.FIELD_NAME, type: node.FIELD_TYPE, start, end: lines.length, nested: inside });
}
for (const root of childrenOf.get("00000") || []) walk(root, 0, false);

// --- flags (each points at a playbook rule) -------------------------------------
const flags = [];
const types = groupBy(content, r => r.FIELD_TYPE);
const flag = (msg, ids) => flags.push(ids && ids.length ? `${msg} - ${ids.slice(0, 12).join(", ")}${ids.length > 12 ? ", ..." : ""}` : msg);

flag(`UI5_F = "${application.UI5_F || ""}" -> ${application.UI5_F === "X" ? "sap.f in use: DynamicPage pattern allowed where the source uses UI5_DYNPA" : "no sap.f: map UM5_PAGE to plain sap.m.Page, NOT DynamicPage"}`);
const legacyTables = content.filter(r => /^UI5_(TABLE|TRETAB)$/.test(r.FIELD_TYPE)).map(r => `${r.FIELD_NAME}(${r.FIELD_TYPE})`);
if (legacyTables.length) flag("sap.ui.table Table/TreeTable present -> flatten to responsive sap.m.Table (playbook: Flattening a TreeTable)", legacyTables);
const disabled = content.filter(r => r.DISABLED).map(r => `${r.FIELD_NAME}(${r.FIELD_TYPE})`);
if (disabled.length) flag("DISABLED controls -> drop if duplicates, document in 06-assumptions", disabled);
const debuggerOnly = [];
for (const [id, rows] of evtById) {
	for (const [evt, evRows] of groupBy(rows, r => r.EVENT)) {
		const body = scriptText(evRows).trim();
		if (/^(debugger;?\s*)+$/.test(body)) debuggerOnly.push(`${(byId.get(id) || {}).FIELD_NAME || id}.${evt}`);
	}
}
if (debuggerOnly.length) flag("Event scripts that are only `debugger;` -> drop, document", debuggerOnly);
const cacheAttrs = (tables.IT_ATTRIBUTES || []).filter(a => /^(setCacheType|setEnableCache|setInitLoad|cacheType|enableCache|initLoad)$/i.test(a.ATTRIBUTE) && a.VALUE);
if (cacheAttrs.length) flag("Neptune IndexedDB cache attributes -> model/Storage.js (localStorage)", [...new Set(cacheAttrs.map(a => (byId.get(a.FIELD_ID) || {}).FIELD_NAME || a.FIELD_ID))]);
const allScript = [...(tables.IT_SCRIPT || []), ...(tables.IT_EVENT_SCRIPT || [])].map(r => r.TEXT).join("\n");
const nativeHits = ["cordova", "barcodeScanner", "new Media(", "navigator.notification", "plugins."].filter(k => allScript.includes(k));
if (nativeHits.length) flag("Cordova/native APIs referenced -> do not port; browser-native equivalent or drop + document", nativeHits);
if (/setTimeout\s*\(/.test(allScript)) flag("setTimeout in scripts -> check for debounced saves needing flush-on-navigate (playbook: Debounced saves)");
if (/\bz\.[A-Za-z_]+/.test(allScript) && (types.get("UM5_PAGE") || []).length > 1) flag("Global z.* namespace + multiple pages -> model/AppState.js singleton + fat BaseController");
const regexInBinding = (tables.IT_ATTRIBUTES || []).filter(a => /\{=.*\/[^/]+\/[gimsuy]*/.test(a.VALUE)).map(a => `${(byId.get(a.FIELD_ID) || {}).FIELD_NAME}.${a.ATTRIBUTE}`);
if (regexInBinding.length) flag("Possible regex literal in an expression binding -> move into formatter.js", regexInBinding);

// --- write ---------------------------------------------------------------------
fs.mkdirSync(path.join(outDir, "tables"), { recursive: true });
fs.mkdirSync(path.join(outDir, "scripts"), { recursive: true });
for (const [name, rows] of Object.entries(tables)) {
	fs.writeFileSync(path.join(outDir, "tables", name + ".json"), JSON.stringify(rows, null, 1));
}
fs.writeFileSync(path.join(outDir, "application.json"), JSON.stringify(application, null, 2));
fs.writeFileSync(path.join(outDir, "screen-tree.txt"), lines.join("\n") + "\n");
for (const [id, rows] of scriptById) {
	const name = ((byId.get(id) || {}).FIELD_NAME || "script").replace(/[^A-Za-z0-9_.-]/g, "_");
	fs.writeFileSync(path.join(outDir, "scripts", `${name}_${id}.js`), scriptText(rows) + "\n");
}

const libs = Object.keys(application).filter(k => /^(UI5_|ADDON_)/.test(k) && application[k] === "X");
const ajax = content.filter(r => r.FIELD_TYPE === "UM5_AJAX" || r.FIELD_TYPE === "UI5_AJAX");
const sectionRows = sections.sort((a, b) => a.start - b.start)
	.map(s => `| ${s.name} | ${s.type} | #${s.id} | ${s.start}-${s.end} | ${s.end - s.start + 1} |`);
const typeRows = [...types].sort((a, b) => b[1].length - a[1].length).map(([t, r]) => `${t} ${r.length}`);

const summary = `# ${application.APPLID || base} - analysis summary

Generated by neptune-migrator/neptune-parse.js from \`${src.replace(/\\/g, "/")}\`.
Read \`screen-tree.txt\` for the full control tree (attributes, bindings and verbatim scripts inline).

- Controls: ${content.length}, event-script lines: ${(tables.IT_EVENT_SCRIPT || []).length}, global scripts: ${scriptById.size}
- Libraries flagged: ${libs.join(", ") || "-"}
- Tables present: ${Object.keys(tables).map(t => `${t}(${tables[t].length})`).join(", ")}

## Migration flags (check each against references/MIGRATION-PLAYBOOK.md)

${flags.map(f => "- " + f).join("\n") || "- none"}

## Pages / dialogs (screen-tree.txt line ranges - use these to split analysis across sub-agents)

| Name | Type | Id | Lines | Size |
|---|---|---|---|---|
${sectionRows.join("\n") || "| - | - | - | - | - |"}

Total tree lines: ${lines.length}. Every line outside the ranges above (global scripts, models, AJAX resources) must also be assigned to someone.

## AJAX actions (each becomes one Promise-returning function in localService/<App>MockDataService.js)

${ajax.map(a => `- ${a.FIELD_NAME} #${a.FIELD_ID}`).join("\n") || "- none"}

## Control types

${typeRows.join(", ")}
`;
fs.writeFileSync(path.join(outDir, "summary.md"), summary);
console.log(`Parsed ${content.length} controls -> ${outDir}`);
console.log(`  screen-tree.txt (${lines.length} lines), summary.md, ${scriptById.size} scripts, ${Object.keys(tables).length} tables`);
