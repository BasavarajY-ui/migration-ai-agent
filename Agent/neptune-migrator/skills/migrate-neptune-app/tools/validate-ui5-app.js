#!/usr/bin/env node
/*
 * Static validation + design lint for a migrated SAPUI5 app (see references/MIGRATION-PLAYBOOK.md,
 * "Validation, every time"). Run it before the browser pass, and again after every fix.
 *
 * Usage:  node <skill>/tools/validate-ui5-app.js output-target/<app-slug>
 *
 * Errors   = broken (unparseable file) or a playbook "never do this" rule.
 * Warnings = probable issue; check it and either fix it or note why it's fine.
 * Exit code 1 if any error.
 *
 * This does NOT replace `ui5 serve` + the scripted browser pass at desktop and phone
 * widths - several playbook bugs (stale DOM pages, off-screen overflow, blank cells)
 * only show up rendered.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const appDir = process.argv[2];
if (!appDir || !fs.existsSync(path.join(appDir, "webapp"))) {
	console.error("Usage: node <skill>/tools/validate-ui5-app.js <app folder containing webapp/>");
	process.exit(1);
}
const webapp = path.join(appDir, "webapp");
const results = [];
const rel = f => path.relative(appDir, f).replace(/\\/g, "/");
const error = (file, msg) => results.push({ level: "ERROR", file: rel(file), msg });
const warn = (file, msg) => results.push({ level: "WARN", file: rel(file), msg });

function listFiles(dir) {
	const out = [];
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) {
			if (e.name !== "node_modules" && !e.name.startsWith(".")) out.push(...listFiles(p));
		} else out.push(p);
	}
	return out;
}
const files = listFiles(webapp);
const lineOf = (text, idx) => text.slice(0, idx).split("\n").length;

// --- minimal XML parser: well-formedness + element tree -------------------------------
function parseXml(text) {
	const root = { name: "#root", attrs: {}, children: [], line: 1 };
	const stack = [root];
	const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<|&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g;
	let m;
	while ((m = re.exec(text))) {
		const line = lineOf(text, m.index);
		if (m[0] === "<") throw new Error(`line ${line}: malformed tag or unescaped '<'`);
		if (m[0] === "&") throw new Error(`line ${line}: unescaped '&' (use &amp;)`);
		if (m[1]) {
			const top = stack.pop();
			if (!top || top.name !== m[1]) throw new Error(`line ${line}: </${m[1]}> closes <${top && top.name}>`);
		} else if (m[2]) {
			const attrs = {};
			const ar = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
			let a;
			while ((a = ar.exec(m[3]))) {
				if (a[1] in attrs) throw new Error(`line ${line}: duplicate attribute ${a[1]}`);
				attrs[a[1]] = a[2] !== undefined ? a[2] : a[3];
			}
			const el = { name: m[2], local: m[2].split(":").pop(), attrs, children: [], line, parent: stack[stack.length - 1] };
			stack[stack.length - 1].children.push(el);
			if (!m[4]) stack.push(el);
		}
	}
	if (stack.length !== 1) throw new Error(`unclosed <${stack[stack.length - 1].name}> from line ${stack[stack.length - 1].line}`);
	return root;
}
function* walk(el) {
	for (const c of el.children) {
		yield c;
		yield* walk(c);
	}
}
const hasClass = (el, cls) => (el.attrs.class || "").split(/\s+/).includes(cls);
const childAgg = (el, agg) => el.children.find(c => c.local === agg);

// --- 1. syntax: JSON, JS, XML ---------------------------------------------------
const xmlDocs = new Map();
for (const f of files) {
	const text = fs.readFileSync(f, "utf8");
	if (f.endsWith(".json")) {
		try { JSON.parse(text); } catch (e) { error(f, `invalid JSON: ${e.message}`); }
	} else if (f.endsWith(".js")) {
		try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { error(f, `JS syntax: ${String(e.stderr).split("\n").slice(0, 5).join(" ").trim()}`); }
	} else if (f.endsWith(".xml") && !/localService[\\/].*metadata\.xml$/.test(f)) {
		try { xmlDocs.set(f, { text, root: parseXml(text) }); } catch (e) { error(f, `XML not well-formed: ${e.message}`); }
	}
}

// --- 2. design lint on views/fragments --------------------------------------------
const i18nFile = path.join(webapp, "i18n", "i18n.properties");
const i18nKeys = new Set(fs.existsSync(i18nFile)
	? fs.readFileSync(i18nFile, "utf8").split(/\r?\n/).map(l => l.match(/^\s*([^#!=:\s][^=:]*?)\s*[=:]/)).filter(Boolean).map(m => m[1])
	: []);
const missingI18n = new Map();

for (const [f, { text, root }] of xmlDocs) {
	const isAppView = /view[\\/]App\.view\.xml$/.test(f);
	if (isAppView) {
		const top = root.children[0];
		const compact = [...walk(root)].some(el => hasClass(el, "sapUiSizeCompact"));
		if (!compact) error(f, "root view must carry class=\"sapUiSizeCompact\" (Design standards: Content density)");
		if (top && !hasClass(top, "sapUiSizeCompact") && compact) warn(f, "sapUiSizeCompact is not on the root View element itself");
	}
	if (/xmlns(:\w+)?="sap\.ui\.table"/.test(text)) warn(f, "uses sap.ui.table - no small-screen story; flatten to sap.m.Table or document in 06-assumptions");

	for (const el of walk(root)) {
		const at = el.attrs;
		const where = `line ${el.line} <${el.name}>`;

		// sap.m.Page header rules
		if (el.local === "Page" && childAgg(el, "customHeader")) {
			if (at.showHeader === "false") error(f, `${where}: showHeader="false" also hides customHeader - remove it`);
			if (at.showNavButton || at.navButtonPress) error(f, `${where}: showNavButton/navButtonPress are ignored once customHeader is set - put a back button in the customHeader, or drop customHeader and use title/showNavButton`);
		}
		// margin overflow
		if (el.local === "Panel" && /sapUiResponsiveMargin\b/.test(at.class || "")) error(f, `${where}: sapUiResponsiveMargin on a full-width Panel pushes it past the viewport - use sapUiResponsiveContentPadding on the Page`);
		if (el.local === "DynamicPageHeader" && el.children.some(c => c.local === "content" ? c.children.some(g => g.local === "Panel") : c.local === "Panel")) warn(f, `${where}: Panel inside DynamicPageHeader adds a second padding layer - put the filter Grid directly in the header`);
		if (/sapUiNoMargin\b/.test(at.class || "") && /FilterGrid/.test(at.class || "")) warn(f, `${where}: sapUiNoMargin cancels the filter-grid negative margin override`);

		for (const [name, val] of Object.entries(at)) {
			// regex literal in expression binding
			if (/^\{=/.test(val) && /[(,]\s*\/(?!\s)[^/]+\/[gimsuy]*\s*[,)]/.test(val)) error(f, `${where} ${name}: regex literal in expression binding fails at runtime - move it to formatter.js`);
			// bound class/style
			if ((name === "class" || name === "style") && /\{/.test(val)) error(f, `${where}: bound ${name}="${val.slice(0, 40)}..." silently doesn't apply in row templates - use a real property (width/customData writeToDom/highlight)`);
			// i18n keys
			for (const k of val.matchAll(/i18n>([\w.-]+)/g)) if (i18nKeys.size && !i18nKeys.has(k[1])) missingI18n.set(k[1], f);
		}
		// tree rows: never hide the expand button
		if (/HAS_CHILDREN/.test(at.visible || "")) error(f, `${where}: visible bound to HAS_CHILDREN collapses the indent - use enabled + empty icon instead`);

		// named-model row templates: every binding needs the prefix
		const items = at.items || at.rows;
		const named = items && items.match(/^\{\s*(?:path\s*:\s*')?(\w+)>/);
		if (named && el.children.length) {
			const prefix = named[1];
			const tpl = childAgg(el, "items") || childAgg(el, "rows") || el;
			for (const t of walk(tpl)) {
				if (t === el || (t.attrs.items && t !== tpl)) continue;
				for (const [name, val] of Object.entries(t.attrs)) {
					if (name === "id" || name.startsWith("xmlns")) continue;
					const bare = val.match(/^\{(?!=)\s*([A-Za-z_][\w/]*)\s*\}$/) || val.match(/\$\{([A-Za-z_][\w/]*)\}/) || val.match(/path\s*:\s*'([A-Za-z_][\w/]*)'/);
					if (bare && !bare[1].includes(">")) warn(f, `line ${t.line} <${t.name}> ${name}="${val.slice(0, 50)}": unprefixed binding inside a "${prefix}>" row template renders blank - use {${prefix}>${bare[1]}}`);
				}
			}
		}

		// responsive tables
		if (el.local === "Table" && el.name !== "table:Table" && !/sap\.ui\.table/.test(el.name)) {
			const cols = (childAgg(el, "columns") || { children: [] }).children.filter(c => c.local === "Column");
			if (cols.length > 3 && !cols.some(c => c.attrs.demandPopin === "true" || c.attrs.minScreenWidth)) warn(f, `${where}: ${cols.length} columns but none use demandPopin/minScreenWidth - will scroll sideways on a phone`);
		}
		// fixed pixel widths on layout containers
		if (/^(HBox|VBox|FlexBox|Panel|Button|Input|Select|ComboBox)$/.test(el.local) && /^\d{3,}px$/.test(at.width || "")) warn(f, `${where}: fixed width ${at.width} - prefer %, rem or flex so it shrinks on phones`);
	}
}
// getText("key") in JS must exist too; keys used nowhere are reported once as a warning
const jsText = files.filter(x => x.endsWith(".js")).map(x => [x, fs.readFileSync(x, "utf8")]);
for (const [f, text] of jsText) {
	for (const k of text.matchAll(/getText\(\s*["']([\w.-]+)["']/g)) if (i18nKeys.size && !i18nKeys.has(k[1])) missingI18n.set(k[1], f);
}
for (const [k, f] of missingI18n) error(f, `i18n key "${k}" is not in i18n/i18n.properties`);
if (i18nKeys.size) {
	const allText = [...xmlDocs.values()].map(d => d.text).join("\n") + jsText.map(([, t]) => t).join("\n") +
		(fs.existsSync(manifestPath()) ? fs.readFileSync(manifestPath(), "utf8") : "");
	const unused = [...i18nKeys].filter(k => !allText.includes(k));
	if (unused.length) warn(i18nFile, `${unused.length} unused i18n key(s): ${unused.slice(0, 10).join(", ")}${unused.length > 10 ? ", ..." : ""}`);
}
function manifestPath() { return path.join(webapp, "manifest.json"); }

// every event handler named in a view/fragment must exist on a controller (or BaseController)
const handlerSrc = jsText.filter(([f]) => /controller[\\/]/.test(f)).map(([, t]) => t).join("\n");
const EVENT_ATTR = /^(press|select|change|liveChange|delete|close|afterClose|navButtonPress|selectionChange|itemPress|search|submit|confirm|cancel|beforeOpen|afterOpen|updateFinished|toggleOpenState)$/;
for (const [f, { root }] of xmlDocs) {
	for (const el of walk(root)) {
		for (const [name, val] of Object.entries(el.attrs)) {
			if (!EVENT_ATTR.test(name)) continue;
			const h = val.match(/^\.?([A-Za-z_$][\w$]*)(?:\(|$)/);
			if (!h) continue;
			const def = new RegExp(`(^|[\\s,{])${h[1]}\\s*[:=(]|function\\s+${h[1]}\\b`, "m");
			if (!def.test(handlerSrc)) error(f, `line ${el.line} <${el.name}> ${name}="${val}": no handler ${h[1]} in any controller`);
		}
	}
}

// --- 3. JS lint: things that broke before ---------------------------------------------
for (const f of files.filter(x => x.endsWith(".js") && !/[\\/]test[\\/]/.test(x))) {
	const text = fs.readFileSync(f, "utf8");
	const idx = text.search(/\bdebugger\s*;/);
	if (idx >= 0) error(f, `line ${lineOf(text, idx)}: leftover debugger statement`);
	if (/\b(cordova|navigator\.notification|new Media\()/.test(text)) warn(f, "references Cordova/native API - not available in a browser build");
	if (/setTimeout\s*\(/.test(text) && /controller[\\/]/.test(f) && !/clearTimeout/.test(text)) warn(f, "setTimeout without clearTimeout - debounced saves need a flush when navigating away");
}

// --- 4. project structure + mock-data rule ---------------------------------------------
const manifestFile = path.join(webapp, "manifest.json");
if (fs.existsSync(manifestFile)) {
	try {
		const mf = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
		const ds = (mf["sap.app"] || {}).dataSources || {};
		for (const [n, d] of Object.entries(ds)) {
			if ((d.type || "OData") === "OData" && !/localService/.test(d.uri || "")) warn(manifestFile, `dataSource "${n}" points at a real service (${d.uri}) - fine after the OData wiring step, NOT during migration (mock data only)`);
		}
		const dens = ((mf["sap.ui5"] || {}).contentDensities) || {};
		if (!dens.compact) warn(manifestFile, "sap.ui5.contentDensities.compact should be true");
	} catch (e) { /* already reported */ }
} else error(webapp, "manifest.json missing");

const mockSvc = files.filter(f => /localService[\\/].*MockDataService\.js$/.test(f));
const odataSvc = files.filter(f => /ODataService\.js$/.test(f));
if (!mockSvc.length && !odataSvc.length) error(webapp, "no localService/*MockDataService.js - controllers must call a service module, never the JSON files");
for (const f of files.filter(x => /controller[\\/].*\.js$/.test(x))) {
	if (/mockdata\/[\w-]+\.json/.test(fs.readFileSync(f, "utf8"))) error(f, "controller reads mockdata/*.json directly - go through MockDataService");
}

const docs = ["01-migration-overview.md", "02-architecture.md", "03-screen-mapping.md", "04-mock-data-model.md",
	"05-mock-data-to-odata.md", "06-assumptions-limitations-todos.md", "07-testing.md"];
for (const d of docs) if (!fs.existsSync(path.join(appDir, "docs", d))) error(path.join(appDir, "docs"), `missing ${d} (Documentation set)`);
for (const f of ["package.json", "ui5.yaml"]) if (!fs.existsSync(path.join(appDir, f))) error(appDir, `missing ${f}`);

// --- 5. docs filled in, tooling consistent (learned on the 4th migration) ------------------
// 5a. docs must not keep template tokens, fill-in hints or "to be filled later" stubs
for (const d of docs) {
	const f = path.join(appDir, "docs", d);
	if (!fs.existsSync(f)) continue;
	const text = fs.readFileSync(f, "utf8");
	const tok = text.match(/__[A-Z][A-Z0-9_]*__/);
	if (tok) error(f, `line ${lineOf(text, tok.index)}: template token ${tok[0]} not replaced`);
	const stub = text.search(/filled in after|see the final section below|\bTBD\b|\bTODO: fill\b/i);
	if (stub >= 0) error(f, `line ${lineOf(text, stub)}: placeholder text left in the doc`);
	const hint = text.search(/<!--/);
	if (hint >= 0) warn(f, `line ${lineOf(text, hint)}: template hint comment (<!-- ... -->) left in the doc - replace it with content or delete it`);
}

// 5b. package.json scripts must point at files that exist and tools that are installed
const pkgFile = path.join(appDir, "package.json");
if (fs.existsSync(pkgFile)) {
	try {
		const pkg = JSON.parse(fs.readFileSync(pkgFile, "utf8"));
		const deps = Object.assign({}, pkg.dependencies, pkg.devDependencies);
		const TOOL_PKG = { ui5: "@ui5/cli", fiori: "@sap/ux-ui5-tooling", eslint: "eslint", rimraf: "rimraf", karma: "karma" };
		for (const [name, cmd] of Object.entries(pkg.scripts || {})) {
			const bin = (cmd.trim().split(/\s+/)[0] || "");
			if (TOOL_PKG[bin] && !deps[TOOL_PKG[bin]]) error(pkgFile, `script "${name}" runs "${bin}" but ${TOOL_PKG[bin]} is not in (dev)dependencies`);
			const open = cmd.match(/--open\s+"?([^"?#\s]+)/);
			if (open && !fs.existsSync(path.join(webapp, open[1]))) error(pkgFile, `script "${name}" opens ${open[1]}, which does not exist under webapp/`);
			const cfg = cmd.match(/--config\s+"?([^"\s]+)/);
			if (cfg && !fs.existsSync(path.join(appDir, cfg[1]))) error(pkgFile, `script "${name}" uses config ${cfg[1]}, which does not exist`);
			if (/_old$/.test(name)) warn(pkgFile, `script "${name}" looks like a generator leftover - remove it`);
		}
	} catch (e) { /* JSON already reported if invalid */ }
}

// 5c. one pinned UI5 version everywhere: index.html CDN, ui5*.yaml framework / fiori-tools-proxy
const versions = [];
const indexFile = path.join(webapp, "index.html");
if (fs.existsSync(indexFile)) {
	const m = fs.readFileSync(indexFile, "utf8").match(/ui5\.sap\.com\/(\d+\.\d+\.\d+)\/resources\/sap-ui-core\.js/);
	if (m) versions.push(["webapp/index.html", m[1]]);
}
for (const y of fs.readdirSync(appDir).filter(n => /^ui5.*\.ya?ml$/.test(n))) {
	const text = fs.readFileSync(path.join(appDir, y), "utf8");
	const re = /^\s*version:\s*"?(\d+\.\d+\.\d+)"?\s*$/gm;
	let m;
	while ((m = re.exec(text))) versions.push([y, m[1]]);
}
const distinct = [...new Set(versions.map(v => v[1]))];
if (distinct.length > 1) error(path.join(appDir, "ui5.yaml"), `UI5 version differs between files (${versions.map(v => v[0] + "=" + v[1]).join(", ")}) - pin one version everywhere`);
for (const [f, v] of versions) if (/^\d+\.\d+\.0$/.test(v)) warn(path.join(appDir, f), `UI5 ${v}: x.y.0 patches are often missing on the CDN (1.120.0 404s) - check https://ui5.sap.com/version.json`);

// 5d. single-language bundle: declare it, or UI5 requests i18n_<locale>.properties and logs 404s
if (fs.existsSync(manifestFile) && !fs.readdirSync(path.join(webapp, "i18n")).some(n => /^i18n_.+\.properties$/.test(n))) {
	try {
		const i18nModel = ((JSON.parse(fs.readFileSync(manifestFile, "utf8"))["sap.ui5"] || {}).models || {}).i18n || {};
		if (!(i18nModel.settings && Array.isArray(i18nModel.settings.supportedLocales))) {
			warn(manifestFile, 'only i18n.properties exists - add "supportedLocales": [""] and "fallbackLocale": "" to the i18n model settings to stop i18n_<locale> 404s');
		}
	} catch (e) { /* already reported */ }
}

// --- report ---------------------------------------------------------------------
const errs = results.filter(r => r.level === "ERROR");
const warns = results.filter(r => r.level === "WARN");
for (const r of [...errs, ...warns]) console.log(`${r.level.padEnd(5)} ${r.file}: ${r.msg}`);
console.log(`\n${rel(appDir) || appDir}: ${files.length} files, ${xmlDocs.size} XML checked - ${errs.length} error(s), ${warns.length} warning(s)`);
console.log("Next: ui5 serve + scripted browser pass at desktop and phone width (zero uncaught exceptions, scrollWidth <= innerWidth).");
process.exit(errs.length ? 1 : 0);
