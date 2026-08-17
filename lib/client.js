// dsh-client-ui-theme-manager · 浏览器端客户端插件（纯 JS，无打包器依赖）
// 功能：把 DSH-Dream-Skin 的换肤能力做成「设置 → Dream Skin 换肤」可视化页面。
//  v2 特性：内置主题 + 自定义主题（创建/导入/导出）+ 背景图（文字遮罩）+ 暂停/继续 + 还原官方 + 轻量体检。
// 说明：此文件必须保持 `window.__ModuleLoader__.load` 的 CJS bundle 形态，
//       浏览器 shell 通过该协议注册插件工厂（参见 @deepseek-ai/dsh-client-modules）。
window.__ModuleLoader__.load({
	id: "dsh-client-ui-theme-manager",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		// 平台种子模块（shell 静态模块表提供，见 dsh-client-web 的 getStaticModules）
		let react_jsx_runtime = require("react/jsx-runtime");
		let web_react = require("@deepseek-ai/dsh-client-web-react");
		let react = require("react");

		//#region 常量
		const VERSION = "1.4.1";
		/** 当前主题 id（localStorage）。 */
		const STORAGE_KEY = "dsh-theme-manager:theme";
		/** 自定义主题列表（JSON 数组）。 */
		const CUSTOM_KEY = "dsh-theme-manager:custom-themes";
		/** 暂停标志："1" = 暂停。 */
		const PAUSED_KEY = "dsh-theme-manager:paused";
		/** 背景图 dataURL 前缀（按主题 id）。 */
		const BG_PREFIX = "dsh-theme-manager:bg:";
		/** 背景 art 参数前缀（按主题 id）。 */
		const ART_PREFIX = "dsh-theme-manager:art:";
		/** 设置页 section id。 */
		const SECTION_ID = "dream-skin";
		/** 样式标签 id（data-plugin-css）。 */
		const CSS_TAG = "dsh-client-ui-theme-manager/section.css";
		/** 背景层挂载选择器（来自 DSH-Dream-Skin engine/selectors.json）。
		 *  ._boot_9gj4p_6 是加载页类（页面就绪后消失），单独挂载让加载页也显示主题渐变，
		 *  且不参与 L1 体检误报。 */
		const BG_SELECTORS = [".pI_x6G_frame", ".wSkVaW_root", ".ydkMvW_root", "._boot_9gj4p_6"];
		/** 缺失即提示的 L1 类（其余缺失静默降级；boot 类只存在于加载期，不算缺失）。 */
		const BG_CRITICAL_SELECTORS = [".pI_x6G_frame", ".wSkVaW_root"];
		/** 背景图压缩参数。 */
		const BG_MAX_DIM = 1600;
		const BG_QUALITY = 0.85;
		//#endregion

		//#region 内置主题（与 DSH-Dream-Skin/themes 内置预设一致）
		const BUILTIN_THEMES = [
			{
				id: "caishen",
				name: "财神金",
				desc: "金红撞色，招财纳福",
				colorScheme: "dark",
				colors: {
					background: "#2a1111",
					panel: "#331616",
					panelAlt: "#3c1b1b",
					accent: "#f5c518",
					accentAlt: "#ffd84d",
					secondary: "#c41a1a",
					highlight: "#ffd700",
					text: "#ffe8d0",
					muted: "#c89f78",
					line: "rgba(245,197,24,0.22)"
				}
			},
			{
				id: "deep-red",
				name: "深空红",
				desc: "暗红主调，深邃耐看",
				colorScheme: "dark",
				colors: {
					background: "#160808",
					panel: "#1f0d0d",
					panelAlt: "#2a1414",
					accent: "#e23a3a",
					accentAlt: "#ff5a5a",
					secondary: "#8a1a1a",
					highlight: "#ff8a5a",
					text: "#f5e6e6",
					muted: "#b99a9a",
					line: "rgba(226,58,58,0.28)"
				}
			},
			{
				id: "cream",
				name: "米金白",
				desc: "米白底 + 朱砂金，明亮清爽",
				colorScheme: "light",
				colors: {
					background: "#fff8f0",
					panel: "#fff3e6",
					panelAlt: "#ffecd9",
					accent: "#c41a1a",
					accentAlt: "#e23a3a",
					secondary: "#d98a00",
					highlight: "#b97700",
					text: "#3a0a0a",
					muted: "#8a5a4a",
					line: "rgba(139,26,26,0.18)"
				}
			},
			{
				id: "midnight-blue",
				name: "极夜蓝",
				desc: "深空蓝调，冷静专注",
				colorScheme: "dark",
				colors: {
					background: "#0d1420",
					panel: "#141d2e",
					panelAlt: "#1b2740",
					accent: "#4f9dff",
					accentAlt: "#7ab8ff",
					secondary: "#2b6cb0",
					highlight: "#8ec9ff",
					text: "#e6eef7",
					muted: "#8fa3bd",
					line: "rgba(79,157,255,0.24)"
				}
			},
			{
				id: "bamboo-green",
				name: "青竹绿",
				desc: "竹影青翠，护眼清新",
				colorScheme: "dark",
				colors: {
					background: "#0e1a14",
					panel: "#14241c",
					panelAlt: "#1b2f25",
					accent: "#34c98a",
					accentAlt: "#5ee6a9",
					secondary: "#1e8f60",
					highlight: "#8af0c0",
					text: "#e2f5ea",
					muted: "#8fb8a4",
					line: "rgba(52,201,138,0.25)"
				}
			},
			{
				id: "sakura",
				name: "樱花粉",
				desc: "粉樱烂漫，温柔明媚",
				colorScheme: "light",
				colors: {
					background: "#fff5f7",
					panel: "#ffeef2",
					panelAlt: "#ffe3ea",
					accent: "#e8558a",
					accentAlt: "#ff7fa9",
					secondary: "#c22e6a",
					highlight: "#ff4d88",
					text: "#5a2333",
					muted: "#b98a97",
					line: "rgba(232,85,138,0.22)"
				}
			},
			{
				id: "mint-soda",
				name: "薄荷苏打",
				desc: "薄荷汽水，清凉夏日",
				colorScheme: "light",
				colors: {
					background: "#f2fbf7",
					panel: "#e7f7ef",
					panelAlt: "#d9f2e5",
					accent: "#0fa968",
					accentAlt: "#2ec98a",
					secondary: "#087a4c",
					highlight: "#0fa968",
					text: "#12362a",
					muted: "#7fa898",
					line: "rgba(15,169,104,0.22)"
				}
			},
			{
				id: "amethyst",
				name: "紫晶",
				desc: "幽紫晶光，神秘典雅",
				colorScheme: "dark",
				colors: {
					background: "#171126",
					panel: "#1f1733",
					panelAlt: "#2a1f45",
					accent: "#a78bfa",
					accentAlt: "#c4b0ff",
					secondary: "#7c5ce0",
					highlight: "#c4b0ff",
					text: "#efeaff",
					muted: "#a99ac9",
					line: "rgba(167,139,250,0.26)"
				}
			},
			{
				id: "lemon-soda",
				name: "柠檬汽水",
				desc: "明黄透亮，元气满满",
				colorScheme: "light",
				colors: {
					background: "#fffdf0",
					panel: "#fff9dd",
					panelAlt: "#fff3c4",
					accent: "#e8a100",
					accentAlt: "#ffc233",
					secondary: "#c47f00",
					highlight: "#ffb700",
					text: "#4a3a00",
					muted: "#a8985f",
					line: "rgba(232,161,0,0.25)"
				}
			},
			{
				id: "graphite",
				name: "石墨灰",
				desc: "素净灰调，简约高效",
				colorScheme: "light",
				colors: {
					background: "#f4f5f7",
					panel: "#eceef1",
					panelAlt: "#e2e5ea",
					accent: "#3b82c4",
					accentAlt: "#5c9ad8",
					secondary: "#2a5f96",
					highlight: "#3b82c4",
					text: "#23272d",
					muted: "#7d858f",
					line: "rgba(59,130,196,0.22)"
				}
			}
		];
		//#endregion

		//#region 颜色兜底（与 theme-engine.ps1 一致）
		function normalizeColors(colors) {
			if (!colors || typeof colors !== "object") return null;
			const bg = colors.background;
			if (!bg) return null;
			const accent = colors.accent || "#f5c518";
			return {
				background: bg,
				panel: colors.panel || bg,
				panelAlt: colors.panelAlt || colors.panel || bg,
				accent,
				accentAlt: colors.accentAlt || accent,
				secondary: colors.secondary || accent,
				highlight: colors.highlight || colors.accentAlt || accent,
				text: colors.text || "#ffffff",
				muted: colors.muted || colors.text || "#ffffff",
				line: colors.line || "rgba(128,128,128,0.25)"
			};
		}
		//#endregion

		//#region localStorage helpers
		function lsGet(key, fallback) {
			try {
				const v = localStorage.getItem(key);
				return v === null ? fallback : v;
			} catch (error) {
				console.warn("[ui-theme-manager:lsGet]", error);
				return fallback;
			}
		}
		function lsSet(key, value) {
			try {
				localStorage.setItem(key, value);
				return true;
			} catch (error) {
				console.warn("[ui-theme-manager:lsSet]", key, error);
				return false;
			}
		}
		function lsDel(key) {
			try {
				localStorage.removeItem(key);
			} catch (error) {
				console.warn("[ui-theme-manager:lsDel]", error);
			}
		}
		function readCustomThemes() {
			try {
				const raw = localStorage.getItem(CUSTOM_KEY);
				if (!raw) return [];
				const arr = JSON.parse(raw);
				return Array.isArray(arr) ? arr : [];
			} catch (error) {
				console.warn("[ui-theme-manager:custom]", error);
				return [];
			}
		}
		function writeCustomThemes(list) {
			lsSet(CUSTOM_KEY, JSON.stringify(list));
		}
		function bgKey(id) {
			return BG_PREFIX + id;
		}
		function artKey(id) {
			return ART_PREFIX + id;
		}
		//#endregion

		//#region 主题注册表
		function allThemes() {
			return [...BUILTIN_THEMES, ...readCustomThemes()];
		}
		function findTheme(id) {
			return allThemes().find((t) => t.id === id) || null;
		}
		//#endregion

		//#region 语义色 → DSH token（派生整套 --dsw-alias-*，与官方 theme 插件一致）
		function tokensOf(c) {
			const accent13 = `color-mix(in srgb, ${c.accent} 13%, transparent)`;
			const accent33 = `color-mix(in srgb, ${c.accent} 33%, transparent)`;
			const accent53 = `color-mix(in srgb, ${c.accent} 53%, transparent)`;
			const hl13 = `color-mix(in srgb, ${c.highlight} 13%, transparent)`;
			// 表面色低透明度（Codex-Dream-Skin 沉浸式思路）：让渐变/背景图从侧栏、输入框、
			// 弹窗等所有区域明显透出；文字/强调色保持不透明保证可读性
			const tBg = `color-mix(in srgb, ${c.background} 68%, transparent)`;
			const tPanel = `color-mix(in srgb, ${c.panel} 74%, transparent)`;
			const tPanelAlt = `color-mix(in srgb, ${c.panelAlt} 80%, transparent)`;
			const tPanelAlt2 = `color-mix(in srgb, ${c.panelAlt} 88%, transparent)`;
			return {
				"--dsw-alias-bg-base": tBg,
				"--dsw-alias-bg-layer-1": tPanel,
				"--dsw-alias-bg-layer-2": tPanelAlt,
				"--dsw-alias-bg-layer-3": tPanelAlt,
				"--dsw-alias-bg-overlay": tPanel,
				"--dsw-alias-bg-module-platform": tPanelAlt,
				"--dsw-alias-bg-multi-select": tPanelAlt,
				"--dsw-alias-bg-skeleton": "rgba(127,127,127,0.12)",
				"--dsw-alias-bg-mask-1": "rgba(0,0,0,0.5)",
				"--dsw-alias-bg-mask-2": "rgba(0,0,0,0.2)",
				"--dsw-alias-bg-mask-3": "rgba(0,0,0,0.48)",
				"--dsw-alias-bg-mask-photo": "rgba(0,0,0,0.88)",
				"--dsw-alias-bg-mask-drop": "rgba(0,0,0,0.5)",
				"--dsw-alias-brand-primary": c.accent,
				"--dsw-alias-brand-primary-invert": c.background,
				"--dsw-alias-brand-text": c.accent,
				"--dsw-alias-button-primary-fill": c.accent,
				"--dsw-alias-button-primary-hover": c.accentAlt,
				"--dsw-alias-button-primary-dimmed": tPanelAlt2,
				"--dsw-alias-button-info-fill": c.accent,
				"--dsw-alias-button-info-hover": c.accentAlt,
				"--dsw-alias-button-contrast-fill": c.text,
				"--dsw-alias-button-elevated-fill": tPanel,
				"--dsw-alias-button-floating-fill": tPanel,
				"--dsw-alias-button-floating-hover": tPanelAlt,
				"--dsw-alias-button-ghost-active-fill": tPanelAlt,
				"--dsw-alias-button-ghost-active-hover": tPanel,
				"--dsw-alias-button-ghost-active-border": c.muted,
				"--dsw-alias-button-tool-bar-fill": "rgba(127,127,127,0.24)",
				"--dsw-alias-button-tool-bar-hover": "rgba(127,127,127,0.34)",
				"--dsw-alias-button-tool-bar-fill-invisible": "rgba(127,127,127,0.14)",
				"--dsw-alias-interactive-bg-hover": c.line,
				"--dsw-alias-interactive-bg-active": "rgba(127,127,127,0.16)",
				"--dsw-alias-interactive-bg-hover-solid": tPanelAlt,
				"--dsw-alias-interactive-bg-hover-accent": accent13,
				"--dsw-alias-interactive-bg-hover-danger": "rgba(226,58,58,0.12)",
				"--dsw-alias-label-primary": c.text,
				"--dsw-alias-label-secondary": c.muted,
				"--dsw-alias-label-tertiary": c.muted,
				"--dsw-alias-label-caption": c.muted,
				"--dsw-alias-label-dimmed": c.muted,
				"--dsw-alias-label-primary-dimmed": c.muted,
				"--dsw-alias-label-primary-bluish": c.highlight,
				"--dsw-alias-label-primary-foreground": c.background,
				"--dsw-alias-label-primary-inverted": c.background,
				"--dsw-alias-border-l1": c.line,
				"--dsw-alias-border-l2": c.line,
				"--dsw-alias-border-l2-darkmode-thin": c.line,
				"--dsw-alias-border-l3": c.line,
				"--dsw-alias-border-l4": c.line,
				"--dsw-alias-border-inverted": c.line,
				"--dsw-alias-border-inverted2": c.line,
				"--dsw-alias-markdown-code-block": tPanel,
				"--dsw-alias-markdown-code-block-banner": tPanel,
				"--dsw-alias-markdown-code-segment-selected": tPanelAlt,
				"--dsw-alias-markdown-code-segment-unselected": tPanel,
				"--dsw-alias-markdown-inline-code": tPanel,
				"--dsw-alias-markdown-placeholder": tPanel,
				"--dsw-alias-markdown-tag": tPanel,
				"--dsw-alias-markdown-citation": tPanelAlt,
				"--dsw-alias-state-business-primary": c.accent,
				"--dsw-alias-state-business-tertiary": accent13,
				"--dsw-alias-state-warn-primary": c.highlight,
				"--dsw-alias-state-warn-secondary": c.accentAlt,
				"--dsw-alias-state-warn-tertiary": hl13,
				"--dsw-alias-state-warn-label": c.highlight,
				"--dsw-alias-state-error-primary": "#e23a3a",
				"--dsw-alias-state-error-secondary": "#f26a6a",
				"--dsw-alias-state-success-primary": "#3fb950",
				"--dsw-alias-state-success-secondary": "#56d364",
				"--dsw-alias-state-success-tertiary": "#1f3d28",
				"--dsw-alias-scrollbar-bg-l1": c.muted,
				"--dsw-alias-scrollbar-bg-l2": c.muted,
				"--dsw-alias-scrollbar-hover-l1": c.text,
				"--dsw-alias-scrollbar-hover-l2": c.text,
				"--dsw-alias-toast-bg": tPanelAlt2,
				"--dsw-alias-tooltip-bg": tPanelAlt2,
				"--dsw-specific-menu": tPanel,
				"--dsw-specific-selector": tPanelAlt,
				"--dsw-specific-tip": tPanelAlt,
				"--dsw-specific-input-major": tPanel,
				"--dsw-specific-login-input": tPanel,
				"--dsw-specific-bubble": tPanel,
				"--dsw-specific-bubble-highlight": tPanelAlt,
				"--dsw-specific-sidebar-fill": tBg,
				"--dsw-specific-sidebar-nav-item-active": tPanelAlt,
				"--dsw-specific-sidebar-nav-item-active-accent": c.accent,
				"--dsw-specific-sidebar-nav-item-hover": tPanel
			};
		}
		//#endregion

		//#region 活跃主题快照 store（组件只读，apply 侧写入）
		function createStore(init) {
			let value = init;
			const listeners = /* @__PURE__ */ new Set();
			return {
				getSnapshot: () => value,
				subscribe: (fn) => {
					listeners.add(fn);
					return () => {
						listeners.delete(fn);
					};
				},
				update(fn) {
					const next = fn(value);
					if (next === value) return;
					value = next;
					for (const listener of [...listeners]) listener();
				}
			};
		}
		const store = createStore({ active: "system", revision: -1, diagBump: 0 });
		const useActive = web_react.bindSnapshotSelector(store);
		//#endregion

		//#region 背景层（gradient 或 图 + 文字遮罩；类名来自 selectors.json）
		let appliedBgEls = [];
		function clearBgStyles() {
			const html = document.documentElement;
			const body = document.body;
			if (html && html.style) {
				for (const p of ["background-color", "background-image", "background-size", "background-position", "background-attachment"]) html.style.removeProperty(p);
			}
			if (body && body.style) {
				for (const p of ["background-color", "background-image", "background-size", "background-position", "background-attachment"]) body.style.removeProperty(p);
			}
			for (const el of appliedBgEls) {
				for (const p of ["background-color", "background-image", "background-size", "background-position", "background-attachment"]) el.style.removeProperty(p);
			}
			appliedBgEls = [];
		}
		/** 计算主题背景（渐变或图+遮罩），返回 { image, size, pos, bg }。 */
		function buildBackgroundCss(themeDef, c) {
			const art = { focusX: 0.5, focusY: 0.5, safeArea: "left", ...(themeDef.art || {}) };
			try {
				const savedArt = JSON.parse(localStorage.getItem(artKey(themeDef.id)) || "null");
				if (savedArt && typeof savedArt === "object") Object.assign(art, savedArt);
			} catch (error) {
				console.warn("[ui-theme-manager:art]", error);
			}
			const bg = c.background;
			const accent13 = `color-mix(in srgb, ${c.accent} 13%, transparent)`;
			const accent33 = `color-mix(in srgb, ${c.accent} 33%, transparent)`;
			const accent53 = `color-mix(in srgb, ${c.accent} 53%, transparent)`;
			const secondary60 = `color-mix(in srgb, ${c.secondary} 60%, transparent)`;
			const secondary40 = `color-mix(in srgb, ${c.secondary} 40%, transparent)`;
			const hl33 = `color-mix(in srgb, ${c.highlight} 33%, transparent)`;
			const bg80 = `color-mix(in srgb, ${bg} 80%, transparent)`;
			const scrim =
				art.safeArea === "right"
					? `linear-gradient(270deg, ${bg} 0%, ${bg80} 24%, transparent 58%)`
					: `linear-gradient(90deg, ${bg} 0%, ${bg80} 24%, transparent 58%)`;
			const dataUrl = themeDef.bgImage || lsGet(bgKey(themeDef.id), "");
			let image;
			let size = "auto";
			const pos = `${Math.round(art.focusX * 100)}% ${Math.round(art.focusY * 100)}%`;
			if (dataUrl) {
				image = `${scrim}, url(${dataUrl})`;
				size = "cover";
			} else {
				// 强对比默认渐变：浓色晕 + 三色层次，浅色主题也一眼可辨
				image = `radial-gradient(1200px 620px at 88% -14%, ${accent53}, transparent 56%), radial-gradient(980px 580px at 2% 118%, ${secondary60}, transparent 58%), radial-gradient(760px 460px at 55% 108%, ${hl33}, transparent 62%), linear-gradient(160deg, ${bg} 0%, ${c.panel} 42%, ${c.panelAlt} 100%)`;
			}
			return { image, size, pos, bg };
		}

		/** 持久皮肤 <style>：token + 背景 + 明暗信号全部带 !important 写入样式表。
		 *  官方 presenter/adopt 只能动 body 内联变量，动不了样式表 —— 主题不可被清除。 */
		let skinStyleEl = null;
		function applySkinStyle(themeDef) {
			try {
				if (!themeDef) {
					if (skinStyleEl) {
						skinStyleEl.remove();
						skinStyleEl = null;
					}
					return;
				}
				const c = normalizeColors(themeDef.colors);
				if (!c) return;
				if (!skinStyleEl) {
					skinStyleEl = document.createElement("style");
					skinStyleEl.id = "dsh-theme-manager-skin";
					skinStyleEl.dataset.plugin = "dsh-client-ui-theme-manager";
					(document.head || document.documentElement).appendChild(skinStyleEl);
				}
				const tokens = tokensOf(c);
				const lines = Object.entries(tokens).map(([k, v]) => k + ": " + v + " !important;");
				const bg = buildBackgroundCss(themeDef, c);
				const scheme = themeDef.colorScheme === "light" ? "light" : "dark";
				skinStyleEl.textContent = [
					"html{color-scheme:" + scheme + " !important}",
					"html,body{background-color:" + bg.bg + " !important;background-image:" + bg.image + " !important;background-size:" + bg.size + " !important;background-position:" + bg.pos + " !important;background-attachment:fixed !important}",
					"body{" + lines.join("") + "}",
					"body[data-ds-dark-theme]{" + lines.join("") + "}"
				].join("");
			} catch (error) {
				console.warn("[ui-theme-manager:skin-style]", error);
			}
		}

		function applyBackground(themeDef) {
			clearBgStyles();
			if (!themeDef) {
				DIAG.bg = "背景已清除";
				return;
			}
			const c = normalizeColors(themeDef.colors);
			if (!c) {
				DIAG.bg = "背景: 主题缺少 colors";
				return;
			}
			const bg = buildBackgroundCss(themeDef, c);
			const image = bg.image;
			const size = bg.size;
			const pos = bg.pos;
			/** transparent=true 时只铺图不铺底色（框架层），让图真正透出。 */
			const setBg = (el, transparent) => {
				el.style.backgroundColor = transparent ? "transparent" : bg.bg;
				el.style.backgroundImage = image;
				el.style.backgroundSize = size;
				el.style.backgroundPosition = pos;
				el.style.backgroundAttachment = "fixed";
			};
			const html = document.documentElement;
			const body = document.body;
			if (html && html.style) setBg(html, false);
			if (body && body.style) setBg(body, false);
			let missing = [];
			for (const sel of BG_SELECTORS) {
				let els;
				try {
					els = document.querySelectorAll(sel);
				} catch (error) {
					missing.push(sel + "(查询失败)");
					continue;
				}
				if (els.length === 0) {
					if (BG_CRITICAL_SELECTORS.includes(sel)) missing.push(sel);
					continue;
				}
				els.forEach((el) => {
					if (el.style) {
						setBg(el, true);
						appliedBgEls.push(el);
					}
				});
			}
			DIAG.bg = missing.length
				? "背景类名缺失: " + missing.join(" ") + "（dsh 可能已升级，背景可能不完整）"
				: dataUrl
					? "背景图已应用"
					: "渐变背景已应用";
		}
		//#endregion

		//#region 图片压缩（canvas → dataURL）
		function compressImage(file) {
			return new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onerror = () => reject(new Error("读取文件失败"));
				reader.onload = () => {
					const img = new Image();
					img.onerror = () => reject(new Error("图片解析失败"));
					img.onload = () => {
						try {
							const scale = Math.min(1, BG_MAX_DIM / Math.max(img.width, img.height));
							const w = Math.max(1, Math.round(img.width * scale));
							const h = Math.max(1, Math.round(img.height * scale));
							const canvas = document.createElement("canvas");
							canvas.width = w;
							canvas.height = h;
							const ctx = canvas.getContext("2d");
							ctx.drawImage(img, 0, 0, w, h);
							let out = canvas.toDataURL("image/jpeg", BG_QUALITY);
							if (out.length > 900 * 1024) out = canvas.toDataURL("image/jpeg", 0.6);
							resolve(out);
						} catch (error) {
							reject(error);
						}
					};
					img.src = reader.result;
				};
				reader.readAsDataURL(file);
			});
		}
		//#endregion

		//#region 下载（导出主题）
		function downloadFile(name, content, mime) {
			try {
				const blob = new Blob([content], { type: mime });
				const url = URL.createObjectURL(blob);
				const a = document.createElement("a");
				a.href = url;
				a.download = name;
				document.body.appendChild(a);
				a.click();
				a.remove();
				setTimeout(() => URL.revokeObjectURL(url), 4000);
			} catch (error) {
				console.warn("[ui-theme-manager:download]", error);
			}
		}
		//#endregion

		//#region 设置页组件（react/jsx-runtime 手写 JSX，不依赖打包器）
		let ctxRef = null;

		/** 运行诊断（渲染在设置页状态条，便于浏览器端排障）。 */
		const DIAG = {
			registered: 0,
			errors: [],
			last: "尚未操作",
			changes: 0,
			bg: ""
		};

		/** 强制设置页重渲染（每次操作都 bump）。 */
		function bumpDiag() {
			store.update((s) => ({ ...s, diagBump: (s.diagBump ?? 0) + 1 }));
		}

		/** 核心：调 theme 服务切换主题 + 探针。返回是否成功。 */
		function applyTheme(id) {
			if (ctxRef === null) {
				DIAG.last = "applyTheme: ctx 未就绪";
				return false;
			}
			try {
				ctxRef.theme.setTheme(id);
				DIAG.last = "setTheme(" + id + ") → ok";
				console.log("[ui-theme-manager:pick]", id, "ok");
				try {
					const probe = {
						aliasBg: document.body.style.getPropertyValue("--dsw-alias-bg-base"),
						colorScheme: document.documentElement.style.colorScheme,
						darkAttr: document.body.hasAttribute("data-ds-dark-theme"),
						bodyBg: getComputedStyle(document.body).backgroundColor,
						tokenCount: document.body.style.cssText.split("--dsw-").length - 1,
						sidebarBg: probeSurface(".hHd-Xa_root"),
						frameBg: probeSurface(".pI_x6G_frame"),
						convBg: probeSurface(".wSkVaW_root")
					};
					DIAG.last = "setTheme(" + id + ") → ok · " + JSON.stringify(probe);
					console.log("[ui-theme-manager:probe]", JSON.stringify(probe));
				} catch (probeError) {
					console.warn("[ui-theme-manager:probe]", probeError);
				}
				return true;
			} catch (error) {
				DIAG.last = "setTheme(" + id + ") → " + error.message;
				console.warn("[ui-theme-manager:pick]", id, error);
				return false;
			}
		}
		/** 读某选择器的计算背景色（含首个子元素，排查子元素覆盖）。 */
		function probeSurface(sel) {
			try {
				const el = document.querySelector(sel);
				if (!el) return "无";
				const bg = getComputedStyle(el).backgroundColor;
				const img = getComputedStyle(el).backgroundImage;
				let child = "";
				const first = el.firstElementChild;
				if (first) {
					const cb = getComputedStyle(first).backgroundColor;
					const ci = getComputedStyle(first).backgroundImage;
					child = "子:" + cb + (ci && ci !== "none" ? "·有图" : "");
				}
				return bg + (img && img !== "none" ? "·有图" : "") + (child ? " [" + child + "]" : "");
			} catch (error) {
				return "读取失败";
			}
		}

		/**
		 * 自愈式 token 应用：把主题的 --dsw-alias-* 直接写到 body（与官方 presenter 幂等并存）。
		 * 即使 presenter 未生效/被重置，我们的 token 也保证落盘；官方外观（system/light/dark）时不干预。
		 */
		/** 上次自愈应用的 token 主题 id（只在该主题首次应用/变化时打日志，避免看门狗噪音）。 */
		let lastTokensApplied = "";
		function applyTokensToBody(themeDef) {
			try {
				// 持久 <style>（!important）：主题不可被官方 presenter/adopt 清除
				applySkinStyle(themeDef);
				const body = document.body;
				if (!body || !body.style || !themeDef) return;
				const c = normalizeColors(themeDef.colors);
				if (!c) return;
				const tokens = tokensOf(c);
				for (const [name, value] of Object.entries(tokens)) {
					try {
						body.style.setProperty(name, value);
					} catch (tokenError) {
						console.warn("[ui-theme-manager:tokens]", name, tokenError);
					}
				}
				// 同步基础面板信号（与 presenter 同规则，保证 light/dark 基础色正确）
				const scheme = themeDef.colorScheme === "light" ? "light" : "dark";
				if (document.documentElement && document.documentElement.style) {
					document.documentElement.style.colorScheme = scheme;
				}
				if (scheme === "dark") body.setAttribute("data-ds-dark-theme", "");
				else body.removeAttribute("data-ds-dark-theme");
				if (lastTokensApplied !== themeDef.id) {
					lastTokensApplied = themeDef.id;
					console.log("[ui-theme-manager:tokens] 已自愈应用", Object.keys(tokens).length, "个 token →", themeDef.id);
				}
			} catch (error) {
				console.warn("[ui-theme-manager:tokens]", error);
			}
		}

		/** 用户点击主题卡片：换肤 + 记住（system 清记忆并解除暂停）。 */
		function pick(id) {
			if (id === "system") {
				lsDel(STORAGE_KEY);
				lsDel(PAUSED_KEY);
			} else {
				lsSet(STORAGE_KEY, id);
				lsDel(PAUSED_KEY);
			}
			applyTheme(id);
			bumpDiag();
		}

		/** 暂停：回到系统外观但保留记忆；继续：恢复记忆。 */
		function togglePause() {
			if (lsGet(PAUSED_KEY, "") === "1") {
				lsDel(PAUSED_KEY);
				const saved = lsGet(STORAGE_KEY, "");
				applyTheme(saved && findTheme(saved) ? saved : "system");
				DIAG.last = "已继续换肤";
			} else {
				lsSet(PAUSED_KEY, "1");
				applyTheme("system");
				DIAG.last = "已暂停换肤（回到官方外观，记忆保留）";
			}
			bumpDiag();
		}

		// ── 自定义主题 ──
		function addCustomTheme(def) {
			const list = readCustomThemes().filter((t) => t.id !== def.id);
			list.push(def);
			writeCustomThemes(list);
			try {
				ctxRef.theme.register({ id: def.id, colorScheme: def.colorScheme, tokens: tokensOf(normalizeColors(def.colors)) });
				DIAG.registered += 1;
			} catch (error) {
				DIAG.errors.push(def.id + ": " + error.message);
				console.warn("[ui-theme-manager:register-custom]", error);
			}
		}
		function removeCustomTheme(id) {
			const t = findTheme(id);
			if (!t) return;
			if (!window.confirm("确定删除自定义主题「" + t.name + "」吗？\n该主题的背景图设置也会一并删除。")) return;
			writeCustomThemes(readCustomThemes().filter((x) => x.id !== id));
			lsDel(bgKey(id));
			lsDel(artKey(id));
			DIAG.last = "已删除主题「" + t.name + "」";
			if (lsGet(STORAGE_KEY, "") === id) pick("system");
			else bumpDiag();
		}

		// ── 创建 ──
		function createTheme(input) {
			const colors = normalizeColors({
				background: input.background || "#1e1e1e",
				panel: input.panel || "",
				panelAlt: input.panelAlt || "",
				accent: input.accent || "#4f9dff",
				accentAlt: input.accentAlt || "",
				secondary: input.secondary || "",
				highlight: input.highlight || "",
				text: input.text || "#ffffff",
				muted: input.muted || "",
				line: input.line || ""
			});
			if (!colors) {
				DIAG.last = "创建失败: 缺少背景色";
				bumpDiag();
				return null;
			}
			const name = (input.name || "").trim() || "未命名主题";
			const slug = name.replace(/[^\w\-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 20) || "theme";
			let id = "custom-" + slug + "-" + Math.random().toString(36).slice(2, 6);
			while (findTheme(id)) id = "custom-" + slug + "-" + Math.random().toString(36).slice(2, 6);
			const def = {
				id,
				name,
				desc: "自定义主题",
				colorScheme: input.appearance === "light" ? "light" : "dark",
				colors
			};
			addCustomTheme(def);
			pick(id);
			DIAG.last = "已创建并应用「" + name + "」(" + id + ")";
			return def;
		}

		// ── 导入 ──
		/** 最小 ZIP 读取：解析中央目录，返回条目列表。仅支持 stored(0) 与 deflate(8)。 */
		function readZip(buffer) {
			const view = new DataView(buffer);
			const decoder = new TextDecoder();
			let eocd = -1;
			for (let i = buffer.byteLength - 22; i >= 0; i--) {
				if (view.getUint32(i, true) === 0x06054b50) {
					eocd = i;
					break;
				}
			}
			if (eocd < 0) throw new Error("不是有效的 zip 文件");
			const count = view.getUint16(eocd + 10, true);
			const cdOffset = view.getUint32(eocd + 16, true);
			const entries = [];
			let p = cdOffset;
			for (let i = 0; i < count; i++) {
				if (view.getUint32(p, true) !== 0x02014b50) break;
				const method = view.getUint16(p + 10, true);
				const compSize = view.getUint32(p + 20, true);
				const nameLen = view.getUint16(p + 28, true);
				const extraLen = view.getUint16(p + 30, true);
				const commentLen = view.getUint16(p + 32, true);
				const localOffset = view.getUint32(p + 42, true);
				const name = decoder.decode(new Uint8Array(buffer, p + 46, nameLen));
				entries.push({ name, method, compSize, localOffset });
				p += 46 + nameLen + extraLen + commentLen;
			}
			return entries;
		}
		/** 解压一个条目（stored 直接切片；deflate 用原生 DecompressionStream）。 */
		async function extractEntry(buffer, entry) {
			const view = new DataView(buffer);
			const nameLen = view.getUint16(entry.localOffset + 26, true);
			const extraLen = view.getUint16(entry.localOffset + 28, true);
			const dataStart = entry.localOffset + 30 + nameLen + extraLen;
			const comp = new Uint8Array(buffer, dataStart, entry.compSize);
			if (entry.method === 0) return comp;
			if (entry.method === 8) {
				if (typeof DecompressionStream === "undefined") throw new Error("当前浏览器不支持 zip 解压（请用新版 Chrome/Edge，或先解压取 theme.json）");
				const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
				return new Uint8Array(await new Response(stream).arrayBuffer());
			}
			throw new Error("zip 压缩方式不支持: " + entry.method);
		}
		function bytesToDataUrl(bytes, mime) {
			return new Promise((resolve, reject) => {
				const blob = new Blob([bytes], { type: mime || "image/png" });
				const reader = new FileReader();
				reader.onerror = () => reject(new Error("图片读取失败"));
				reader.onload = () => resolve(String(reader.result));
				reader.readAsDataURL(blob);
			});
		}
		/** 导入入口：file 为 .zip（自动解压取 theme.json + 背景图）或 theme.json 文本文件。 */
		async function importThemeFile(file, extraImageDataUrl) {
			try {
				if (/\.zip$/i.test(file.name)) {
					const buffer = await file.arrayBuffer();
					const entries = readZip(buffer);
					const tjEntry = entries.find((e) => e.name.replace(/\\/g, "/").endsWith("theme.json"));
					if (!tjEntry) throw new Error("zip 里找不到 theme.json");
					const jsonText = new TextDecoder().decode(await extractEntry(buffer, tjEntry));
					let imageDataUrl = extraImageDataUrl || "";
					let parsed = null;
					try {
						parsed = JSON.parse(jsonText);
					} catch (error) {
						throw new Error("zip 内 theme.json 解析失败");
					}
					if (!imageDataUrl && parsed && parsed.image) {
						const imgBase = String(parsed.image).split("/").pop().toLowerCase();
						const imgEntry = entries.find((e) => e.name.replace(/\\/g, "/").split("/").pop().toLowerCase() === imgBase);
						if (imgEntry) {
							const mime = /\.png$/i.test(parsed.image) ? "image/png" : "image/jpeg";
							const raw = await bytesToDataUrl(await extractEntry(buffer, imgEntry), mime);
							imageDataUrl = await compressImage(new File([Uint8Array.from(atob(raw.split(",")[1]), (c) => c.charCodeAt(0))], "bg", { type: mime })).catch(() => raw);
						}
					}
					importTheme(jsonText, imageDataUrl);
				} else {
					const text = await file.text();
					importTheme(text, extraImageDataUrl);
				}
			} catch (error) {
				DIAG.last = "导入失败: " + error.message;
				console.warn("[ui-theme-manager:import]", error);
				bumpDiag();
			}
		}
		function importTheme(themeJsonText, imageDataUrl) {
			let parsed;
			try {
				parsed = JSON.parse(themeJsonText);
			} catch (error) {
				DIAG.last = "导入失败: theme.json 解析错误";
				bumpDiag();
				return null;
			}
			const colors = normalizeColors(parsed.colors);
			if (!parsed.name || !colors) {
				DIAG.last = "导入失败: 需要 name 和 colors.background";
				bumpDiag();
				return null;
			}
			let id = typeof parsed.id === "string" && /^[\w-]+$/.test(parsed.id) ? parsed.id : "custom-import-" + Math.random().toString(36).slice(2, 6);
			if (findTheme(id)) id = "custom-" + id + "-" + Math.random().toString(36).slice(2, 6);
			const def = {
				id,
				name: parsed.name,
				desc: "导入主题",
				colorScheme: parsed.appearance === "light" ? "light" : "dark",
				colors,
				...(parsed.art && typeof parsed.art === "object" ? { art: parsed.art } : {})
			};
			addCustomTheme(def);
			if (imageDataUrl) {
				lsSet(bgKey(id), imageDataUrl);
				if (parsed.art && typeof parsed.art === "object") lsSet(artKey(id), JSON.stringify(parsed.art));
			}
			pick(id);
			DIAG.last = "已导入并应用「" + def.name + "」(" + id + ")";
			return def;
		}

		// ── 导出（当前主题） ──
		function exportTheme(activeId) {
			const t = findTheme(activeId);
			if (!t) {
				DIAG.last = "导出失败: 未找到当前主题";
				bumpDiag();
				return;
			}
			const json = {
				schemaVersion: 1,
				id: t.id,
				name: t.name,
				appearance: t.colorScheme === "light" ? "light" : "dark",
				colors: normalizeColors(t.colors)
			};
			const dataUrl = t.bgImage || lsGet(bgKey(t.id), "");
			if (dataUrl) json.image = "background.png";
			downloadFile(t.id + ".json", JSON.stringify(json, null, 2), "application/json");
			if (dataUrl) {
				try {
					const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
					if (m) {
						const bin = atob(m[2]);
						const bytes = new Uint8Array(bin.length);
						for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
						downloadFile(t.id + "-background.png", new Blob([bytes], { type: "image/png" }), "image/png");
					}
				} catch (error) {
					console.warn("[ui-theme-manager:export-bg]", error);
				}
			}
			DIAG.last = "已导出「" + t.name + "」(" + t.id + ".json" + (dataUrl ? " + 背景图" : "") + ")";
			bumpDiag();
		}

		// ── 背景图操作（作用于当前主题） ──
		async function setBackgroundImage(activeId, file) {
			try {
				const dataUrl = await compressImage(file);
				if (!lsSet(bgKey(activeId), dataUrl)) {
					DIAG.last = "背景图保存失败（localStorage 可能已满）";
					bumpDiag();
					return;
				}
				applyBackground(findTheme(activeId));
				DIAG.last = "已设置背景图（已压缩）";
				bumpDiag();
			} catch (error) {
				DIAG.last = "背景图设置失败: " + error.message;
				console.warn("[ui-theme-manager:bg]", error);
				bumpDiag();
			}
		}
		function clearBackgroundImage(activeId) {
			lsDel(bgKey(activeId));
			applyBackground(findTheme(activeId));
			DIAG.last = "已清除背景图（恢复渐变背景）";
			bumpDiag();
		}
		function setBgArt(activeId, patch) {
			let art = { focusX: 0.5, focusY: 0.5, safeArea: "left" };
			try {
				const saved = JSON.parse(localStorage.getItem(artKey(activeId)) || "null");
				if (saved && typeof saved === "object") Object.assign(art, saved);
			} catch (error) {
				console.warn("[ui-theme-manager:art]", error);
			}
			Object.assign(art, patch);
			lsSet(artKey(activeId), JSON.stringify(art));
			applyBackground(findTheme(activeId));
			bumpDiag();
		}

		// ── 组件 ──
		function ThemeCard({ t, current, onPick, onDelete }) {
			return (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "dsm-card" + (current === t.id ? " selected" : ""),
				"aria-pressed": current === t.id,
				onClick: () => onPick(t.id),
				children: [
					(0, react_jsx_runtime.jsx)("div", {
						className: "dsm-swatch",
						style: {
							background: `linear-gradient(135deg, ${t.colors.background} 0%, ${t.colors.panel} 52%, ${t.colors.accent} 130%)`
						}
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dsm-name",
						children: [
							(0, react_jsx_runtime.jsx)("span", {
								className: "dsm-dot",
								style: { background: t.colors.accent }
							}),
							t.name,
							onDelete
								? (0, react_jsx_runtime.jsx)("span", {
										className: "dsm-del",
										title: "删除此自定义主题",
										onClick: (e) => {
											e.stopPropagation();
											onDelete();
										},
										children: "✕"
									})
								: null
						]
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: "dsm-desc",
						children: t.desc
					})
				]
			});
		}

		function DreamSkinSection() {
			const current = useActive((s) => s.active);
			// diagBump 变化即重渲染，保证操作后界面刷新
			useActive((s) => s.diagBump);
			const paused = lsGet(PAUSED_KEY, "") === "1";
			const themes = allThemes();
			const customThemes = readCustomThemes();
			const activeTheme = findTheme(current);
			const label = activeTheme ? activeTheme.name : current === "system" ? "跟随系统" : current;
			const bgDataUrl = activeTheme ? activeTheme.bgImage || lsGet(bgKey(activeTheme.id), "") : "";
			const hasBg = !!bgDataUrl;
			const bgSizeKB = bgDataUrl ? Math.max(1, Math.round((bgDataUrl.length * 3) / 4 / 1024)) : 0;
			const art = (() => {
				const base = { focusX: 0.5, focusY: 0.5, safeArea: "left" };
				try {
					const saved = JSON.parse(localStorage.getItem(artKey(current)) || "null");
					if (saved && typeof saved === "object") return { ...base, ...saved };
				} catch (error) {
					console.warn("[ui-theme-manager:art]", error);
				}
				return base;
			})();
			// 预览样式：与应用到页面的背景一致（图 + 遮罩）；官方外观时给中性预览
			const previewStyle = (() => {
				if (!activeTheme) {
					return {
						background: "linear-gradient(135deg, #1f2530 0%, #2a303c 55%, #3a4150 100%)",
						backgroundSize: "cover"
					};
				}
				const c = normalizeColors(activeTheme.colors) || {};
				if (!bgDataUrl) {
					return {
						background: `linear-gradient(160deg, ${c.background} 0%, ${c.panel || c.background} 50%, ${c.panelAlt || c.panel || c.background} 100%)`
					};
				}
				const scrim =
					art.safeArea === "right"
						? `linear-gradient(270deg, ${c.background} 0%, color-mix(in srgb, ${c.background} 80%, transparent) 24%, transparent 58%)`
						: `linear-gradient(90deg, ${c.background} 0%, color-mix(in srgb, ${c.background} 80%, transparent) 24%, transparent 58%)`;
				return {
					backgroundImage: `${scrim}, url(${bgDataUrl})`,
					backgroundSize: "cover",
					backgroundPosition: `${Math.round((art.focusX ?? 0.5) * 100)}% ${Math.round((art.focusY ?? 0.5) * 100)}%`
				};
			})();

			// 创建表单本地状态（预填引擎默认值，所见即所得：不填的颜色也用默认值兜底）
			const DEFAULT_FORM = {
				name: "",
				appearance: "dark",
				background: "#1e1e1e",
				panel: "#1e1e1e",
				panelAlt: "#1e1e1e",
				accent: "#4f9dff",
				accentAlt: "#4f9dff",
				secondary: "#4f9dff",
				highlight: "#4f9dff",
				text: "#ffffff",
				muted: "#ffffff",
				line: "rgba(128,128,128,0.25)"
			};
			const [form, setForm] = react.useState(DEFAULT_FORM);
			const setF = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
			const [importImage, setImportImage] = react.useState("");
			const [importImageName, setImportImageName] = react.useState("");

			const colorFields = [
				["background", "背景"],
				["panel", "面板"],
				["panelAlt", "次级面板"],
				["accent", "强调"],
				["accentAlt", "强调hover"],
				["secondary", "次强调"],
				["highlight", "高亮"],
				["text", "文字"],
				["muted", "次要文字"]
			];

			const cards = themes.map((t) =>
				(0, react_jsx_runtime.jsx)(
					ThemeCard,
					{
						t,
						current,
						onPick: pick,
						onDelete: customThemes.some((c) => c.id === t.id)
							? () => removeCustomTheme(t.id)
							: null
					},
					t.id
				)
			);

			return (0, react_jsx_runtime.jsxs)("div", {
				className: "dsm-root",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dsm-head",
						children: [
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-title",
								children: "Dream Skin 换肤"
							}),
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-desc",
								children: "点击卡片即时换肤，选择自动记住；自定义主题保存在本浏览器（localStorage）。"
							})
						]
					}),
					// ── 主题卡片 ──
					(0, react_jsx_runtime.jsx)("div", {
						className: "dsm-grid",
						children: cards
					}),
					// ── 背景与细节（仅选中主题后显示） ──
					activeTheme
						? (0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-block",
								children: [
									(0, react_jsx_runtime.jsx)("div", {
										className: "dsm-block-title",
										children: "背景与细节（作用于当前主题「" + label + "」）"
									}),
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dsm-row",
										children: [
											(0, react_jsx_runtime.jsx)("label", {
												className: "dsm-file",
												children: [
													"选择背景图",
													(0, react_jsx_runtime.jsx)("input", {
														type: "file",
														accept: "image/*",
														style: { display: "none" },
														onChange: (e) => {
															const f = e.target.files && e.target.files[0];
															if (f) setBackgroundImage(current, f);
															e.target.value = "";
														}
													})
												]
											}),
											(0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dsm-btn",
												disabled: !hasBg,
												onClick: () => clearBackgroundImage(current),
												children: "清除背景图"
											}),
											(0, react_jsx_runtime.jsx)("label", {
												className: "dsm-label",
												children: "文字安全区"
											}),
											(0, react_jsx_runtime.jsx)("select", {
												className: "dsm-select",
												value: art.safeArea,
												onChange: (e) => setBgArt(current, { safeArea: e.target.value }),
												children: [
													(0, react_jsx_runtime.jsx)("option", { value: "left", children: "左侧（文字在左）" }, "left"),
													(0, react_jsx_runtime.jsx)("option", { value: "right", children: "右侧（文字在右）" }, "right")
												]
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: "dsm-current",
												children: DIAG.bg
											})
										]
									}),
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dsm-row",
										children: [
											(0, react_jsx_runtime.jsx)("div", {
												className: "dsm-preview",
												style: previewStyle
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: "dsm-current",
												children: hasBg ? "已存背景图 " + bgSizeKB + " KB（预览即实际效果）" : "未设置背景图（当前为渐变背景）"
											})
										]
									})
								]
							})
						: null,
					// ── 导入 / 导出 ──
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dsm-block",
						children: [
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-block-title",
								children: "导入 / 导出"
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-row",
								children: [
									(0, react_jsx_runtime.jsx)("label", {
										className: "dsm-file",
										children: [
											"选主题包 (.zip / theme.json)",
											(0, react_jsx_runtime.jsx)("input", {
												type: "file",
												accept: ".zip,application/zip,.json,application/json",
												style: { display: "none" },
												onChange: (e) => {
													const f = e.target.files && e.target.files[0];
													if (f) importThemeFile(f, importImage);
													e.target.value = "";
												}
											})
										]
									}),
									(0, react_jsx_runtime.jsx)("label", {
										className: "dsm-file",
										children: [
											"补背景图(仅json时)",
											(0, react_jsx_runtime.jsx)("input", {
												type: "file",
												accept: "image/*",
												style: { display: "none" },
												onChange: (e) => {
													const f = e.target.files && e.target.files[0];
													if (!f) return;
													compressImage(f)
														.then((dataUrl) => {
															setImportImage(dataUrl);
															setImportImageName(f.name);
														})
														.catch((error) => {
															DIAG.last = "背景图读取失败: " + error.message;
															bumpDiag();
														});
												}
											})
										]
									}),
									(0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dsm-btn",
										onClick: () => exportTheme(current),
										children: "导出当前主题"
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "dsm-current",
										children: importImageName ? "已选补充背景图: " + importImageName : "选择文件后自动导入并应用"
									})
								]
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-community",
								children: [
									(0, react_jsx_runtime.jsx)("div", {
										className: "dsm-community-title",
										children: "🎨 主题社区 · 海量背景图与主题"
									}),
									(0, react_jsx_runtime.jsx)("div", {
										className: "dsm-community-desc",
										children: "dreamskin.cc/gallery 汇聚社区创作者分享的多种风格主题与背景图：下载 .zip 主题包后在本页直接导入，即换即用、无需重启；导入的主题会出现在上方卡片里，多种主题自由切换，随时换、随时还原。"
									}),
									(0, react_jsx_runtime.jsx)("a", {
										className: "dsm-link",
										href: "https://dreamskin.cc/gallery",
										target: "_blank",
										rel: "noreferrer",
										children: "前往 dreamskin.cc/gallery 浏览社区主题 →"
									})
								]
							}),
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-desc",
								children: "支持 .zip（DreamSkin 主题包，自动解压取 theme.json + 背景图，CSS 不执行）或 theme.json 文件；zip 需新版 Chrome/Edge（原生解压）。"
							})
						]
					}),
					// ── 创建主题 ──
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dsm-block",
						children: [
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-block-title",
								children: "创建主题（颜色已按默认值预填，随意调整；只改背景色也能出主题）"
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-row",
								children: [
									(0, react_jsx_runtime.jsx)("input", {
										className: "dsm-input",
										placeholder: "主题名（如：星云紫）",
										value: form.name,
										onChange: setF("name")
									}),
									(0, react_jsx_runtime.jsx)("select", {
										className: "dsm-select",
										value: form.appearance,
										onChange: setF("appearance"),
										children: [
											(0, react_jsx_runtime.jsx)("option", { value: "dark", children: "深色外观" }, "dark"),
											(0, react_jsx_runtime.jsx)("option", { value: "light", children: "浅色外观" }, "light")
										]
									})
								]
							}),
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-cgrid",
								children: colorFields.map(([key, labelText]) =>
									(0, react_jsx_runtime.jsxs)("label", {
										className: "dsm-color",
										children: [
											labelText,
											(0, react_jsx_runtime.jsx)("input", {
												type: "color",
												value: form[key] || "#000000",
												onChange: setF(key)
											})
										]
									}, key)
								)
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-row",
								children: [
									(0, react_jsx_runtime.jsx)("input", {
										className: "dsm-input dsm-input-line",
										placeholder: "边框色 line（如 rgba(128,128,128,0.25)）",
										value: form.line,
										onChange: setF("line")
									}),
									(0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dsm-btn dsm-btn-primary",
										onClick: () => {
											createTheme(form);
										},
										children: "创建并应用"
									})
								]
							})
						]
					}),
					// ── 其他操作 ──
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dsm-block",
						children: [
							(0, react_jsx_runtime.jsx)("div", {
								className: "dsm-block-title",
								children: "其他"
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dsm-row",
								children: [
									(0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dsm-btn" + (paused ? " dsm-btn-warn" : ""),
										onClick: togglePause,
										children: paused ? "继续换肤" : "暂停换肤"
									}),
									(0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dsm-btn",
										onClick: () => pick("system"),
										children: "跟随系统（还原官方外观）"
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "dsm-current",
										children: "当前：" + label + (paused ? "（已暂停）" : "")
									})
								]
							})
						]
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: "dsm-diag",
						children:
							"v" +
							VERSION +
							" · 诊断：主题 " +
							DIAG.registered +
							"/" +
							themes.length +
							" · theme/change×" +
							DIAG.changes +
							" · " +
							DIAG.last +
							(DIAG.bg ? " · " + DIAG.bg : "") +
							(DIAG.errors.length > 0 ? " · 注册失败：" + DIAG.errors.join("；") : "")
					})
				]
			});
		}
		//#endregion

		//#region 样式（按官方 data-plugin-css 约定注入，避免与主样式冲突）
		function injectCss() {
			if (typeof document === "undefined") return;
			if (document.querySelector("style[data-plugin-css=" + JSON.stringify(CSS_TAG) + "]") !== null) return;
			const css = [
				".dsm-root{display:flex;flex-direction:column;gap:14px;width:100%;box-sizing:border-box}",
				".dsm-head{display:flex;flex-direction:column;gap:4px;padding:16px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}",
				".dsm-title{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:500;line-height:22px}",
				".dsm-desc{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}",
				".dsm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}",
				".dsm-card{box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer;transition:border-color .12s,background .12s}",
				".dsm-card:hover{background:var(--dsw-alias-interactive-bg-hover)}",
				".dsm-card.selected{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-module-platform)}",
				".dsm-swatch{height:42px;border-radius:9px;flex:none;border:1px solid rgba(127,127,127,.25)}",
				".dsm-name{display:flex;align-items:center;gap:6px;font-weight:500}",
				".dsm-dot{width:8px;height:8px;border-radius:50%;flex:none}",
				".dsm-del{flex:none;margin-left:auto;width:18px;height:18px;border-radius:50%;background:rgba(127,127,127,.18);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px;text-align:center;cursor:pointer}",
				".dsm-del:hover{background:rgba(226,58,58,.25);color:#e23a3a}",
				".dsm-desc{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px}",
				".dsm-block{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px}",
				".dsm-block-title{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:20px}",
				".dsm-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}",
				".dsm-btn{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;padding:7px 14px;cursor:pointer}",
				".dsm-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}",
				".dsm-btn:disabled{opacity:.45;cursor:not-allowed}",
				".dsm-btn-primary{background:var(--dsw-alias-button-primary-fill);border-color:transparent;color:var(--dsw-alias-button-primary-invert,var(--dsw-alias-label-primary-foreground))}",
				".dsm-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}",
				".dsm-btn-warn{border-color:var(--dsw-alias-state-warn-primary)}",
				".dsm-file{box-sizing:border-box;display:inline-block;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;padding:7px 14px;cursor:pointer}",
				".dsm-file:hover{background:var(--dsw-alias-interactive-bg-hover)}",
				".dsm-label{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}",
				".dsm-input{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;padding:7px 10px;min-width:160px}",
				".dsm-input-line{flex:1;min-width:220px}",
				".dsm-select{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:6px 8px}",
				".dsm-cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}",
				".dsm-color{display:flex;flex-direction:column;gap:4px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px}",
				".dsm-color input[type=color]{width:100%;height:30px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:none;padding:2px;cursor:pointer}",
				".dsm-foot{display:flex;align-items:center;gap:10px;padding-top:2px}",
				".dsm-link{color:var(--dsw-alias-brand-text);text-decoration:none;font-size:12px;line-height:18px;cursor:pointer}",
				".dsm-link:hover{text-decoration:underline}",
				".dsm-community{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px dashed var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-interactive-bg-hover-accent)}",
				".dsm-community-title{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:20px}",
				".dsm-community-desc{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}",
				".dsm-preview{flex:1;min-width:200px;height:96px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background-size:cover;background-position:center;background-attachment:local}",
				".dsm-current{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}",
				".dsm-diag{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;padding:8px 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:8px;word-break:break-all}"
			].join("");
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-client-ui-theme-manager";
			tag.dataset.pluginCss = CSS_TAG;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		//#endregion

		//#region 插件主体
		/** 所需服务：slots（设置插槽）、theme（官方主题服务）。 */
		const inject = ["slots", "theme"];

		let applied = false;

		/**
		 * 插件入口：
		 *  1. 注册内置 + 自定义主题
		 *  2. 订阅 theme/change（更新快照 + 应用背景层）
		 *  3. 恢复上次选择（暂停时不恢复）
		 *  4. 把换肤页面注册进「设置」
		 */
		function apply(ctx) {
			if (applied) return;
			applied = true;
			ctxRef = ctx;
			try {
				// 1. 注册主题
				const disposers = [];
				for (const t of allThemes()) {
					try {
						disposers.push(ctx.theme.register({ id: t.id, colorScheme: t.colorScheme, tokens: tokensOf(normalizeColors(t.colors)) }));
						DIAG.registered += 1;
					} catch (error) {
						DIAG.errors.push(t.id + ": " + error.message);
						console.warn("[ui-theme-manager:register]", t.id, error);
					}
				}
				console.log("[ui-theme-manager:apply]", tLog(), "registered", DIAG.registered);

				// 2. 订阅主题变化（含背景层应用）
				const off = ctx.on("theme/change", (snapshot) => {
					DIAG.changes += 1;
					console.log("[ui-theme-manager:theme/change]", tLog(), "active=" + snapshot.active.id, "revision=" + snapshot.revision);
					try {
						applyBackground(findTheme(snapshot.active.id));
					} catch (error) {
						console.warn("[ui-theme-manager:bg]", error);
					}
					// 自愈：确保 token 已写到 body（不依赖官方 presenter 是否生效）
					try {
						applyTokensToBody(findTheme(snapshot.active.id));
					} catch (error) {
						console.warn("[ui-theme-manager:tokens]", error);
					}
					// 事件驱动即时拉回：adopt 把偏好重置为官方值时，同步 setTheme 拉回。
					// 整个 emit 同步完成，浏览器同一帧内被覆盖，不会画出官方浅色 → 无延迟无闪烁。
					try {
						if (lsGet(PAUSED_KEY, "") !== "1") {
							const saved = lsGet(STORAGE_KEY, "");
							if (saved && saved !== snapshot.preference && findTheme(saved)) {
								const OFFICIAL = ["light", "dark", "system"];
								if (OFFICIAL.includes(snapshot.preference)) {
									console.log("[ui-theme-manager:instant]", tLog(), "偏好=" + snapshot.preference + " → 立即拉回 " + saved);
									ctx.theme.setTheme(saved);
								}
							}
						}
					} catch (instantError) {
						console.warn("[ui-theme-manager:instant]", instantError);
					}
					try {
						console.log(
							"[ui-theme-manager:surface]",
							JSON.stringify({
								sidebar: probeSurface(".hHd-Xa_root"),
								frame: probeSurface(".pI_x6G_frame"),
								conv: probeSurface(".wSkVaW_root")
							})
						);
					} catch (surfaceError) {
						console.warn("[ui-theme-manager:surface]", surfaceError);
					}
					store.update((s) =>
						snapshot.revision > s.revision ? { active: snapshot.active.id, revision: snapshot.revision } : s
					);
				});
				ctx.effect(() => () => {
					try {
						off();
					} catch (error) {
						console.warn("[ui-theme-manager:off]", error);
					}
				});

				// 3. 初始快照 + 背景 + 恢复上次选择（暂停时不自动恢复）
				const snapshot = ctx.theme.getTheme();
				store.update(() => ({ active: snapshot.active.id, revision: snapshot.revision, diagBump: 0 }));
				try {
					applyBackground(findTheme(snapshot.active.id));
				} catch (error) {
					console.warn("[ui-theme-manager:bg-init]", error);
				}
				try {
					applyTokensToBody(findTheme(snapshot.active.id));
				} catch (error) {
					console.warn("[ui-theme-manager:tokens-init]", error);
				}
				if (lsGet(PAUSED_KEY, "") !== "1") {
					const saved = lsGet(STORAGE_KEY, "");
					if (saved !== null && findTheme(saved)) {
						try {
							ctx.theme.setTheme(saved);
						} catch (error) {
							console.warn("[ui-theme-manager:restore]", error);
						}
					}
				}

				// 3.5 永久看门狗：官方 adopt() 会把偏好重置为文档值（自定义主题无法写入
				//     ui-theme 文档，schema 只允许 light/dark/system），且重置时机不可控。
				//     看门狗每 2 秒：① 强制重贴 token+背景 ② 若偏好被打回官方值则 setTheme 拉回。
				//     只要保存了主题（未暂停），任何重置源都会在 2 秒内被压制。
				{
					const OFFICIAL = ["light", "dark", "system"];
					let lastWatchdogLog = 0;
					const watchdog = setInterval(() => {
						try {
							if (lsGet(PAUSED_KEY, "") === "1") return;
							const saved = lsGet(STORAGE_KEY, "");
							if (!saved) return;
							const themeDef = findTheme(saved);
							if (!themeDef) return;
							// ① 强制重贴 token + 背景（自愈，不依赖 presenter）
							applyTokensToBody(themeDef);
							applyBackground(themeDef);
							// ② 纠正偏好
							const snap = ctx.theme.getTheme();
							if (snap.preference !== saved && OFFICIAL.includes(snap.preference)) {
								console.log("[ui-theme-manager:watchdog]", tLog(), "偏好被重置为 " + snap.preference + " → 拉回 " + saved);
								ctx.theme.setTheme(saved);
							}
						} catch (error) {
							const now = Date.now();
							if (now - lastWatchdogLog > 30000) {
								lastWatchdogLog = now;
								console.warn("[ui-theme-manager:watchdog]", error);
							}
						}
					}, 2000);
					ctx.effect(() => () => clearInterval(watchdog));
				}

				// 4. 设置页
				injectCss();
				ctx.slots.inject("settings.section", () =>
					ctx.slots.register(
						{
							name: "settings.section",
							id: SECTION_ID,
							order: 30,
							label: () => "Dream Skin 换肤"
						},
						DreamSkinSection
					)
				);
			} catch (error) {
				// 任何失败都不阻断 dsh 界面
				console.warn("[ui-theme-manager]", error);
			}
		}
		//#endregion

		//#region 早期生效：模块加载（materialize）时就应用保存的主题，
		// 让「真实 UI 首个渲染帧」直接带主题，消除加载后的等待/闪烁。
		/** 模块加载时刻，用于日志时间戳。 */
		const T0 = Date.now();
		const tLog = () => "+" + (Date.now() - T0) + "ms";
		try {
			if (typeof localStorage !== "undefined" && typeof document !== "undefined" && localStorage.getItem(PAUSED_KEY) !== "1") {
				const savedId = localStorage.getItem(STORAGE_KEY);
				if (savedId) {
					const def = findTheme(savedId);
					if (def) {
						const earlyBoot = () => {
							try {
								applyTokensToBody(def);
								applyBackground(def);
								console.log("[ui-theme-manager:early]", tLog(), "首帧即应用主题 →", def.id);
							} catch (error) {
								console.warn("[ui-theme-manager:early]", error);
							}
						};
						if (document.body) earlyBoot();
						else document.addEventListener("DOMContentLoaded", earlyBoot, { once: true });
					}
				}
			}
		} catch (earlyError) {
			console.warn("[ui-theme-manager:early]", earlyError);
		}
		//#endregion

		exports.name = "ui-theme-manager";
		exports.inject = inject;
		exports.apply = apply;
		return module.exports;
	}
});
