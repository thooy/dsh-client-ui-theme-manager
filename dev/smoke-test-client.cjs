// Smoke test for the dsh-client-ui-theme-manager client bundle.
//  1. Executes the bundle in a VM with a stubbed module loader.
//  2. Runs apply() against a fake ctx; asserts themes + settings.section
//     registration.
//  3. Renders the section component with REAL React (react-dom/server),
//     which catches render-time contract bugs (e.g. the bindSnapshotSelector
//     hook must receive a selector).
"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const { createRequire } = require("node:module");

const BUNDLE = "C:/Users/Administrator/.dsh/profiles/web/node_modules/dsh-client-ui-theme-manager/lib/client.js";
const PROFILE_ANCHOR = "file:///C:/Users/Administrator/.dsh/profiles/web/cordis.yml";

const req = createRequire(PROFILE_ANCHOR);
const React = req("react");
const jsxRuntime = req("react/jsx-runtime");
const ReactDomServer = req("react-dom/server");
const { useSyncExternalStoreWithSelector } = req("use-sync-external-store/shim/with-selector.js");

// ── browser-ish globals the factory touches ────────────────────────────────
globalThis.window = {};
const factories = {};
globalThis.window.__ModuleLoader__ = {
  load: (handoff) => {
    factories[handoff.id] = handoff.factory;
  }
};
const styleObj = () => ({
  _props: {},
  setProperty: function (k, v) {
    this._props[k] = v;
  },
  removeProperty: function (k) {
    delete this._props[k];
  },
  getPropertyValue: function (k) {
    return this._props[k] || "";
  },
  get cssText() {
    return Object.keys(this._props).join(";");
  }
});
const styleEls = [];
globalThis.document = {
  documentElement: { style: styleObj() },
  body: {
    style: styleObj(),
    hasAttribute: () => false,
    setAttribute: () => {},
    removeAttribute: () => {}
  },
  querySelectorAll: () => [],
  head: { appendChild: (el) => styleEls.push(el) },
  querySelector: () => null,
  createElement: () => ({ dataset: {}, textContent: "", style: styleObj() }),
  appendChild: () => {}
};
globalThis.getComputedStyle = () => ({ backgroundColor: "rgb(0, 0, 0)" });
const storage = {};
globalThis.localStorage = {
  getItem: (k) => (k in storage ? storage[k] : null),
  setItem: (k, v) => {
    storage[k] = String(v);
  },
  removeItem: (k) => {
    delete storage[k];
  }
};

// ── seed modules: real react/jsx-runtime + faithful bindSnapshotSelector ───
const seed = {
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "@deepseek-ai/dsh-client-web-react": {
    bindSnapshotSelector: (w) => {
      const subscribe = (fn) => w.subscribe(fn);
      const getSnapshot = () => w.getSnapshot();
      return function useSelector(sel, eq) {
        // third arg = server snapshot so react-dom/server can render
        return useSyncExternalStoreWithSelector(subscribe, getSnapshot, getSnapshot, sel, eq);
      };
    }
  }
};

const code = fs.readFileSync(BUNDLE, "utf8");
vm.runInThisContext(code, { filename: "client.js" });

const id = "dsh-client-ui-theme-manager";
if (!factories[id]) {
  console.error("FAIL: factory not registered via __ModuleLoader__.load");
  process.exit(1);
}

let exportsObj;
try {
  exportsObj = factories[id]((spec) => {
    if (!(spec in seed)) throw new Error("unexpected require: " + spec);
    return seed[spec];
  });
} catch (error) {
  console.error("FAIL: factory threw:", error);
  process.exit(1);
}

const problems = [];
if (exportsObj.name !== "ui-theme-manager") problems.push("name = " + exportsObj.name);
if (!Array.isArray(exportsObj.inject) || exportsObj.inject.join(",") !== "slots,theme") problems.push("inject = " + JSON.stringify(exportsObj.inject));
if (typeof exportsObj.apply !== "function") problems.push("apply not a function");
if (problems.length > 0) {
  console.error("FAIL:", problems.join("; "));
  process.exit(1);
}

// ── fake ctx: capture theme registrations + the settings.section entry ─────
const registered = [];
const slotRegistrations = [];
const fakeCtx = {
  theme: {
    register: (def) => {
      registered.push(def);
      return () => {};
    },
    setTheme: () => {},
    getTheme: () => ({ active: { id: "caishen" }, revision: 1, themes: [] })
  },
  on: () => () => {},
  effect: () => {},
  slots: {
    register: (options, Component) => ({ options, component: Component }),
    inject: (name, factory) => {
      if (name === "settings.section") slotRegistrations.push(factory());
    }
  }
};

try {
  exportsObj.apply(fakeCtx);
} catch (error) {
  console.error("FAIL: apply threw:", error);
  process.exit(1);
}

if (registered.length !== 10) problems.push("expected 10 theme registrations, got " + registered.length);
if (slotRegistrations.length !== 1) problems.push("settings.section not registered");
else {
  const reg = slotRegistrations[0];
  if (reg.options.name !== "settings.section" || reg.options.id !== "dream-skin") problems.push("section options wrong: " + JSON.stringify(reg.options));
  if (typeof reg.options.label !== "function" || reg.options.label() !== "Dream Skin 换肤") problems.push("section label wrong");
  if (typeof reg.component !== "function") problems.push("section component missing");
  if (problems.length === 0) {
    // ── real render: catches missing-selector / JSX contract bugs ──────────
    let html;
    try {
      html = ReactDomServer.renderToStaticMarkup(React.createElement(reg.component));
    } catch (error) {
      console.error("FAIL: section component render threw:", error);
      process.exit(1);
    }
    for (const needle of ["Dream Skin 换肤", "财神金", "深空红", "米金白", "极夜蓝", "青竹绿", "樱花粉", "薄荷苏打", "紫晶", "柠檬汽水", "石墨灰", "跟随系统（还原官方外观）", "当前：财神金", "创建主题", "导入 / 导出", "暂停换肤", "导出当前主题", "背景与细节", "选择背景图", "文字安全区", "未设置背景图（当前为渐变背景）", "v1.4.1", "主题名（如：星云紫）", "选主题包 (.zip / theme.json)", "dreamskin.cc/gallery", "海量背景图与主题", "多种主题自由切换"]) {
      if (!html.includes(needle)) problems.push("render missing: " + needle);
    }
    if (problems.length === 0) console.log("RENDER OK, html length = " + html.length);
  }
}

if (problems.length > 0) {
  console.error("FAIL:");
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}

console.log("SMOKE OK", JSON.stringify({ name: exportsObj.name, inject: exportsObj.inject, themes: registered.length }));
process.exit(0);
