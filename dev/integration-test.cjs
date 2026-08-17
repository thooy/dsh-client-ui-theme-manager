// Integration test: REAL cordis Context + REAL ThemeRuntime (official theme
// bundle) + our theme-manager bundle. Verifies the full chain:
//   our apply -> theme.register (3 themes land in the registry)
//   -> setTheme(custom id) -> theme/change reaches listeners -> active snapshot
// This catches "clicking does nothing" causes that live in the theme service
// layer (registration failures, preference early-return, event delivery).
"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const { createRequire } = require("node:module");

const req = createRequire("file:///C:/Users/Administrator/.dsh/profiles/web/cordis.yml");
const { Context } = req("@deepseek-ai/cordis");
const jsxRuntime = req("react/jsx-runtime");
const React = req("react");

const THEME_BUNDLE = "C:/Users/Administrator/AppData/Local/npm-cache/_npx/1e7f6d9597241db0/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js";
const OUR_BUNDLE = "C:/Users/Administrator/.dsh/profiles/web/node_modules/dsh-client-ui-theme-manager/lib/client.js";

// ── minimal defineStore (matches dsh-client-runtime/client contract) ────────
function defineStore(spec) {
  let state = spec.init();
  const listeners = new Set();
  return {
    getSnapshot: () => state,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    actions: Object.fromEntries(
      Object.entries(spec.actions || {}).map(([k, fn]) => [
        k,
        (...args) => {
          state = fn(state, ...args);
          for (const l of [...listeners]) l();
        }
      ])
    )
  };
}

// ── tiny module system mirroring the browser ClientModuleSystem ─────────────
const factories = {};
globalThis.window = {
  __ModuleLoader__: {
    load: (handoff) => {
      factories[handoff.id] = handoff.factory;
    }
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
globalThis.document = {
  documentElement: { style: styleObj() },
  body: {
    style: styleObj(),
    hasAttribute: () => false,
    setAttribute: () => {},
    removeAttribute: () => {}
  },
  querySelectorAll: () => [],
  head: { appendChild: () => {} },
  querySelector: () => null,
  createElement: () => ({ dataset: {}, textContent: "", style: styleObj() })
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

const seeds = {
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "@deepseek-ai/dsh-client-ui-primitives": {},
  "@deepseek-ai/dsh-client-runtime/client": { defineStore },
  "@deepseek-ai/dsh-client-web-react": { bindSnapshotSelector: (w) => () => w.getSnapshot() }
};

function stripClient(spec) {
  return spec.endsWith("/client") ? spec.slice(0, -"/client".length) : spec;
}

function loadBundle(path) {
  vm.runInThisContext(fs.readFileSync(path, "utf8"), { filename: path });
}

function materialize(id) {
  if (id in seeds) return seeds[id];
  const key = stripClient(id);
  if (key in seeds) return seeds[key];
  const factory = factories[key];
  if (!factory) throw new Error("no registered factory for " + id);
  return factory((spec) => materialize(spec));
}

// ── load both bundles and mount them on a REAL cordis context ───────────────
loadBundle(THEME_BUNDLE);
loadBundle(OUR_BUNDLE);
const themeExports = materialize("@deepseek-ai/dsh-client-ui-theme");
const ourExports = materialize("dsh-client-ui-theme-manager");

const root = new Context();
const fakeHost = {
  getSnapshot: () => ({ status: "ready", value: { preference: "system" } }),
  set: () => {},
  subscribe: () => () => {}
};
root.provide("settingsScope", { bind: () => fakeHost });
root.provide("locale", { register: () => {}, bind: () => () => "x" });
root.provide("connection", { isLoopback: true });
root.provide("remote", { $on: () => () => {} });
root.provide("slots", {
  inject: () => {},
  register: () => () => {},
  entries: () => [],
  getVersion: () => 0,
  subscribe: () => () => {},
  install: () => {}
});

(async () => {
  const problems = [];

  try {
    await root.plugin(themeExports); // official theme plugin -> provides "theme"
  } catch (error) {
    console.error("FAIL: mounting official theme plugin:", error);
    process.exit(1);
  }
  const theme = root.get("theme");
  if (!theme) {
    console.error("FAIL: 'theme' service missing after theme plugin mounted");
    process.exit(1);
  }

  try {
    await root.plugin(ourExports); // our plugin -> registers themes + section
  } catch (error) {
    console.error("FAIL: mounting our plugin:", error);
    process.exit(1);
  }

  const snap0 = theme.getTheme();
  const ids = snap0.themes.map((t) => t.id);
  for (const want of ["caishen", "deep-red", "cream"]) {
    if (!ids.includes(want)) problems.push("theme not registered: " + want);
  }
  console.log("registered themes:", ids.join(", "));

  // presenter-like listener (what ui-layout does)
  const changes = [];
  root.on("theme/change", (s) => changes.push({ preference: s.preference, active: s.active.id }));

  // simulate the card click: setTheme("deep-red") — exactly what pick() calls
  theme.setTheme("deep-red");
  const snap1 = theme.getTheme();
  if (snap1.preference !== "deep-red") problems.push("preference not updated: " + snap1.preference);
  if (snap1.active.id !== "deep-red") problems.push("active not resolved: " + snap1.active.id);
  if (!snap1.active.tokens || !snap1.active.tokens["--dsw-alias-bg-base"]) problems.push("active tokens missing alias base");
  if (changes.length !== 1 || changes[0].preference !== "deep-red") problems.push("theme/change not delivered: " + JSON.stringify(changes));

  // reset to system (the Appearance row path)
  theme.setTheme("system");
  const snap2 = theme.getTheme();
  if (snap2.preference !== "system") problems.push("system preference not set");
  if (!["light", "dark"].includes(snap2.active.id)) problems.push("system not resolved to a base palette: " + snap2.active.id);
  if (changes.length !== 2 || changes[1].preference !== "system") problems.push("second theme/change not delivered: " + JSON.stringify(changes));

  // clicking the SAME theme again is a no-op by design (preference unchanged)
  theme.setTheme("deep-red");
  theme.setTheme("deep-red");
  if (changes.length !== 3) problems.push("same-theme re-click emitted an extra change");

  console.log("change log:", JSON.stringify(changes));

  // ── phase 2: adopt-reset guard（F5 持久化）──────────────────────────────
  // 用户保存了 deep-red；官方 adopt() 会把偏好重置回文档值(system)，守卫应在窗口内重贴回。
  storage["dsh-theme-manager:theme"] = "deep-red";
  const root2 = new Context();
  const fakeHost2 = {
    getSnapshot: () => ({ status: "ready", value: { preference: "system" } }),
    set: () => {},
    subscribe: () => () => {}
  };
  root2.provide("settingsScope", { bind: () => fakeHost2 });
  root2.provide("locale", { register: () => {}, bind: () => () => "x" });
  root2.provide("connection", { isLoopback: true });
  root2.provide("remote", { $on: () => () => {} });
  root2.provide("slots", {
    inject: () => {},
    register: () => () => {},
    entries: () => [],
    getVersion: () => 0,
    subscribe: () => () => {},
    install: () => {}
  });
  const theme2Exports = materialize("@deepseek-ai/dsh-client-ui-theme");
  const our2Exports = materialize("dsh-client-ui-theme-manager");
  await root2.plugin(theme2Exports);
  await root2.plugin(our2Exports);
  const theme2 = root2.get("theme");
  if (theme2.getTheme().preference !== "deep-red") problems.push("restore on load failed: " + theme2.getTheme().preference);
  else console.log("phase2 restore on load ok (preference=deep-red)");
  // 模拟 adopt() 竞态：作用域就绪把偏好重置为 system
  theme2.setTheme("system");
  // 事件驱动即时拉回（同步，emit 内完成）：无需等待
  if (theme2.getTheme().preference !== "deep-red") problems.push("instant re-assert failed: preference=" + theme2.getTheme().preference);
  else console.log("phase2 instant re-assert ok (preference=" + theme2.getTheme().preference + ")");
  // 再等看门狗一轮，确认没有被再次打回（安全网不干扰）
  await new Promise((resolve) => setTimeout(resolve, 2600));
  if (theme2.getTheme().preference !== "deep-red") problems.push("watchdog conflict: preference=" + theme2.getTheme().preference);
  else console.log("phase2 watchdog stable ok");

  if (problems.length > 0) {
    console.error("FAIL:");
    for (const p of problems) console.error(" - " + p);
    process.exit(1);
  }
  console.log("INTEGRATION OK");
  process.exit(0);
})().catch((error) => {
  console.error("FAIL: unexpected:", error);
  process.exit(1);
});
