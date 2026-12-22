"use strict";

const { isVideo, ICON_TARGETS, COVER_KEYS } = require("./config");
const { assetDataUri, readBuiltinIcon } = require("./assets");
const { profileCss, collapseCss } = require("./surfaces");
const { version } = require("../package.json");

function parseHex(hex) {
    let h = String(hex || "")
        .replace("#", "")
        .trim();
    if (h.length === 3)
        h = h
            .split("")
            .map((c) => c + c)
            .join("");
    if (h.length === 4)
        h = h
            .split("")
            .map((c) => c + c)
            .join("");
    if (h.length !== 6 && h.length !== 8) return null;
    return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
}

function toHex({ r, g, b }) {
    const h = (v) =>
        Math.round(Math.min(255, Math.max(0, v)))
            .toString(16)
            .padStart(2, "0");
    return `#${h(r)}${h(g)}${h(b)}`;
}

function rgba(hex, alpha = 1) {
    const c = parseHex(hex);
    if (!c) return "transparent";
    const a = Math.round(Math.min(1, Math.max(0, alpha * c.a)) * 1000) / 1000;
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`;
}

function mix(hexA, hexB, t) {
    const a = parseHex(hexA),
        b = parseHex(hexB);
    if (!a) return hexB;
    if (!b) return hexA;
    return toHex({
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t,
    });
}

function rgbToHsl({ r, g, b }) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b),
        min = Math.min(r, g, b);
    let h, s;
    const l = (max + min) / 2;
    if (max === min) {
        h = 0;
        s = 0;
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = (g - b) / d + (g < b ? 6 : 0);
                break;
            case g:
                h = (b - r) / d + 2;
                break;
            default:
                h = (r - g) / d + 4;
        }
        h /= 6;
    }
    return {
        h: Math.round(h * 360),
        s: Math.round(s * 1000) / 10,
        l: Math.round(l * 1000) / 10,
    };
}

function hslTriplet(hex) {
    const c = parseHex(hex);
    if (!c) return null;
    const { h, s, l } = rgbToHsl(c);
    return `${h} ${s}% ${l}%`;
}

function num(n, fallback = 0) {
    return Number.isFinite(Number(n)) ? Number(n) : fallback;
}

function px(n) {
    return `${Math.round(num(n) * 100) / 100}px`;
}

function cssString(s) {
    return `"${String(s)
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/[\r\n]+/g, " ")}"`;
}

function comment(text) {
    return String(text)
        .replace(/[\r\n\f]/g, " ")
        .replace(/\*\//g, "* /");
}

const DEFAULT_FONT_FALLBACK = `"gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif`;
const DEFAULT_CODE_FALLBACK = `"gg mono", "Source Code Pro", Consolas, "Andale Mono WT", "Andale Mono", "DejaVu Sans Mono", "Liberation Mono", Monaco, "Courier New", monospace`;

const BRAND_STEPS = [
    ...Object.entries({
        100: 0.82,
        130: 0.76,
        160: 0.7,
        200: 0.62,
        230: 0.55,
        260: 0.47,
        300: 0.38,
        330: 0.3,
        345: 0.25,
        360: 0.22,
        400: 0.12,
        430: 0.06,
        460: 0,
        500: 0,
    }).map(([step, amount]) => [step, "#ffffff", amount]),
    ...Object.entries({
        530: 0.08,
        560: 0.18,
        600: 0.28,
        630: 0.36,
        660: 0.44,
        700: 0.52,
        730: 0.58,
        760: 0.64,
        800: 0.7,
        830: 0.76,
        860: 0.82,
        900: 0.88,
    }).map(([step, amount]) => [step, "#000000", amount]),
];

function buildTokens(cfg) {
    const c = cfg.colors;
    const out = [];
    const add = (name, value) => out.push(`    ${name}: ${value};`);

    add("--background-base-lowest", c.frame);
    add("--background-base-lower", c.sidebar);
    add("--background-base-low", c.chat);
    add("--background-surface-high", c.surface);
    add("--background-surface-higher", c.surface);
    add("--background-surface-highest", c.floating);
    add("--background-secondary-alt", c.frame);
    add("--background-tertiary", c.frame);
    add("--background-secondary", c.sidebar);
    add("--background-primary", c.chat);
    add("--background-floating", c.floating);
    add("--modal-background", c.surface);
    add("--modal-footer-background", c.surface);
    add("--bg-surface-raised", c.surface);
    add("--background-accent", c.surface);
    add("--channeltextarea-background", c.input);
    add("--input-background-default", c.input);
    add("--input-background-error-default", rgba(c.danger, 0.16));
    add("--background-code", rgba(c.codeBg, 0.85));
    add("--background-mod-subtle", rgba(c.text, 0.06));
    add("--background-mod-normal", rgba(c.text, 0.1));
    add("--background-mod-strong", rgba(c.text, 0.16));
    add("--background-mod-muted", rgba(c.text, 0.04));
    add("--activity-card-background", c.surface);

    add("--text-default", c.text);
    add("--text-normal", c.text);
    add("--text-strong", c.textStrong);
    add("--header-primary", c.textStrong);
    add("--text-muted", c.textMuted);
    add("--header-secondary", c.textMuted);
    add("--text-subtle", c.textSubtle);
    add("--channels-default", c.textMuted);
    add("--text-link", c.link);
    add("--text-invert", c.frame);
    add("--text-positive", c.success);
    add("--text-warning", c.warning);
    add("--text-danger", c.danger);
    add("--text-code", c.text);

    add("--icon-default", c.text);
    add("--icon-strong", c.textStrong);
    add("--icon-subtle", c.textSubtle);
    add("--icon-muted", c.textMuted);
    add("--icon-brand", c.accent);
    add("--icon-link", c.link);
    add("--icon-invert", c.frame);
    add("--logo-primary", c.accent);

    add("--interactive-icon-default", c.textMuted);
    add("--interactive-icon-hover", c.textStrong);
    add("--interactive-icon-active", c.textStrong);
    add("--interactive-text-default", c.textMuted);
    add("--interactive-text-hover", c.textStrong);
    add("--interactive-text-active", c.textStrong);
    add("--interactive-text-selected", c.textStrong);
    add("--interactive-background-hover", rgba(c.text, 0.07));
    add("--interactive-background-active", rgba(c.text, 0.11));
    add("--interactive-background-selected", rgba(c.accent, 0.22));
    add("--interactive-normal", c.textMuted);
    add("--interactive-hover", c.textStrong);
    add("--interactive-active", c.textStrong);
    add("--interactive-muted", rgba(c.text, 0.3));

    if (cfg.surface.borders) {
        add("--border-subtle", rgba(c.border, 0.55));
        add("--border-normal", c.border);
        add("--border-strong", mix(c.border, c.text, 0.25));
        add("--border-muted", rgba(c.border, 0.35));
        add("--input-border-default", c.border);
        add("--input-border-hover", mix(c.border, c.accent, 0.5));
        add("--input-border-active", c.accent);
        add(
            "--shadow-border",
            `1px 0 0 0 ${rgba(c.border, 0.5)}, 0 1px 0 0 ${rgba(c.border, 0.5)}, -1px 0 0 0 ${rgba(c.border, 0.5)}, 0 -1px 0 0 ${rgba(c.border, 0.5)}`
        );
    } else {
        for (const k of [
            "--border-subtle",
            "--border-normal",
            "--border-strong",
            "--border-muted",
            "--input-border-default",
            "--input-border-hover",
            "--input-border-active",
        ]) {
            add(k, "transparent");
        }
    }
    add("--input-text-default", c.text);
    add("--input-placeholder-text-default", c.textSubtle);
    add("--input-icon-default", c.textMuted);

    const brand = {};
    for (const [step, target, amount] of BRAND_STEPS)
        brand[step] = amount ? mix(c.accent, target, amount) : c.accent;
    for (const [step, value] of Object.entries(brand)) {
        add(`--brand-${step}`, value);
        const hsl = hslTriplet(value);
        if (hsl) add(`--brand-${step}-hsl`, hsl);
    }
    add("--control-primary-background-default", c.accent);
    add("--control-primary-background-hover", mix(c.accent, "#ffffff", 0.12));
    add("--control-primary-background-active", mix(c.accent, "#000000", 0.16));
    add("--control-primary-text-default", c.accentText);
    add("--control-primary-text-hover", c.accentText);
    add("--control-primary-icon-default", c.accentText);
    add("--control-brand-foreground", c.accent);
    add("--focus-primary", c.accent);
    add("--brand-tracking", c.accent);

    add("--mention-background", c.mentionBg);
    add("--mention-foreground", c.mentionText);
    add("--status-positive", c.success);
    add("--status-danger", c.danger);
    add("--status-warning", c.warning);
    add("--status-online", mix(c.success, "#ffffff", 0.12));
    add("--status-idle", c.warning);
    add("--status-dnd", c.danger);
    add("--status-offline", c.textSubtle);
    add("--status-speaking", c.success);
    add("--status-positive-background", rgba(c.success, 0.18));
    add("--status-positive-text", c.textStrong);
    add("--status-warning-background", rgba(c.warning, 0.18));
    add("--status-warning-text", c.textStrong);

    if (cfg.layout.customScrollbar) {
        add("--scrollbar-thin-thumb", c.scrollbar);
        add("--scrollbar-thin-track", "transparent");
        add("--scrollbar-auto-thumb", c.scrollbar);
        add("--scrollbar-auto-track", rgba(c.frame, 0.4));
        add("--scrollbar-auto-scrollbar-color-thumb", c.scrollbar);
        add("--scrollbar-auto-scrollbar-color-track", rgba(c.frame, 0.4));
    }

    const r = cfg.surface.radius;
    add("--radius-none", "0px");
    add("--radius-xs", px(r / 3));
    add("--radius-sm", px(r * 0.66));
    add("--radius-md", px(r));
    add("--radius-lg", px(r * 1.33));
    add("--radius-xl", px(r * 2));
    add("--radius-xxl", px(r * 2.6));
    add("--radius-round", "9999px");
    add("--button-border-radius", px(r * 0.66));
    add("--button-border-radius-lg", px(r));

    add(
        "--elevation-low",
        `0 1px 0 ${rgba("#000000", 0.28)}, 0 1.5px 0 ${rgba("#000000", 0.1)}, 0 2px 0 ${rgba("#000000", 0.06)}`
    );
    add("--elevation-high", `0 8px 24px ${rgba("#000000", 0.42)}`);
    add("--elevation-medium", `0 4px 12px ${rgba("#000000", 0.3)}`);
    add("--shadow-low", `0 1px 4px ${rgba("#000000", 0.28)}`);
    add("--shadow-high", `0 12px 28px ${rgba("#000000", 0.45)}`);
    add("--shadow-ledge", `0 1px 0 ${rgba("#000000", 0.3)}`);
    add("--shadow-top-low", `0 -1px 4px ${rgba("#000000", 0.28)}`);
    add("--shadow-top-high", `0 -12px 28px ${rgba("#000000", 0.45)}`);

    return out;
}

function quotedImage(src) {
    if (/^data:image\//i.test(src)) return cssString(src);
    const uri = assetDataUri(src);
    return uri ? `"${uri}"` : null;
}

const FONT_FORMATS = { ".woff2": "woff2", ".woff": "woff", ".ttf": "truetype", ".otf": "opentype" };

const FONT_SLOTS = [
    { slot: "ui", name: "izanami UI", fallback: DEFAULT_FONT_FALLBACK },
    { slot: "display", name: "izanami Display", fallback: DEFAULT_FONT_FALLBACK },
    { slot: "code", name: "izanami Code", fallback: DEFAULT_CODE_FALLBACK },
];

function buildFonts(cfg) {
    const css = [];
    const stacks = {};
    for (const { slot, name, fallback } of FONT_SLOTS) {
        const { file, family } = cfg.fonts[slot];
        const stack = [];
        const uri = file && assetDataUri(file);
        if (uri) {
            const ext = file.slice(file.lastIndexOf(".")).toLowerCase();
            css.push(
                `@font-face {`,
                `    font-family: "${name}";`,
                `    src: url("${uri}") format("${FONT_FORMATS[ext] || "woff2"}");`,
                `    font-weight: 100 900;`,
                `    font-style: normal;`,
                `    font-display: swap;`,
                `}`,
                ``
            );
            stack.push(`"${name}"`);
        }
        if (family) stack.push(cssString(family));
        stacks[slot] = [...stack, fallback].join(", ");
    }
    return { css: css.join("\n"), stacks };
}

function svgDataUri(svg) {
    const clean = svg.replace(/\r?\n/g, " ").trim();
    return `data:image/svg+xml;base64,${Buffer.from(clean, "utf8").toString("base64")}`;
}

function resolveIcon({ kind, value }) {
    if (kind === "asset") return assetDataUri(value);
    if (/^data:image\//i.test(value.trim())) return value.trim();
    const svg = kind === "builtin" ? readBuiltinIcon(value) : value;
    return svg && /<svg[\s>]/i.test(svg) ? svgDataUri(svg) : null;
}

function buildIcons(cfg) {
    const rules = [];
    const size = px(cfg.icons.size);
    for (const target of ICON_TARGETS) {
        const override = cfg.icons.overrides[target.id];
        const uri = override && resolveIcon(override);
        if (!uri) continue;
        const labels = target.labels.map((l) => `[aria-label=${cssString(l)}]`).join(", ");
        const sel = `:is(button, a, [role="button"]):is(${labels})`;
        rules.push(
            `${sel} svg { display: none !important; }`,
            `${sel}::before {`,
            `    content: "";`,
            `    flex: 0 0 auto;`,
            `    width: ${size};`,
            `    height: ${size};`,
            `    background-color: currentColor;`,
            `    --izanami-icon: url(${cssString(uri)});`,
            `    -webkit-mask: var(--izanami-icon) center / contain no-repeat;`,
            `    mask: var(--izanami-icon) center / contain no-repeat;`,
            `}`
        );
    }
    return rules.join("\n");
}

const LAYOUT = `[class*="baseLayer_"]`;
const COLUMNS = `${LAYOUT} [class*="content_"] > [class*="sidebar_"]`;
const PANELS = {
    top: { selector: `${LAYOUT} [class*="base_"] > [class*="bar_"]`, base: "frame" },
    rail: { selector: `${COLUMNS} > [class*="guilds_"]`, base: "frame" },
    sidebar: { selector: `${COLUMNS} > [class*="sidebarList_"]`, base: "sidebar" },
    user: { selector: `${COLUMNS} > [class*="panels_"]`, base: "surface", raised: true },
    chat: { selector: `${LAYOUT} [class*="content_"] > [class*="page_"]`, base: "chat" },
    header: {
        selector: `${LAYOUT} [class*="page_"] section[class*="themed_"]`,
        base: "chat",
        coverOnly: true,
    },
};

const INNER_BACKGROUNDS = [
    "--background-base-lowest",
    "--background-base-lower",
    "--background-base-low",
    "--background-primary",
    "--background-secondary",
    "--background-secondary-alt",
    "--background-tertiary",
];

const raise = (alpha, amount) => alpha + (1 - alpha) * amount;

function buildPanels(cfg, alpha) {
    const c = cfg.colors;
    const raised = rgba(c.surface, raise(alpha, 0.75));
    const rules = [
        `${LAYOUT}, ${LAYOUT} :is(.theme-dark, .theme-darker, .theme-midnight, .theme-light) {`,
        ...INNER_BACKGROUNDS.map((name) => `    ${name}: transparent;`),
        `    --background-surface-high: ${raised};`,
        `    --background-surface-higher: ${raised};`,
        `    --bg-surface-raised: ${raised};`,
        `    --activity-card-background: ${raised};`,
        `    --channeltextarea-background: ${rgba(c.input, raise(alpha, 0.5))};`,
        `    --input-background-default: ${rgba(c.input, raise(alpha, 0.5))};`,
        `}`,
    ];
    for (const [id, { selector, base, raised: isRaised, coverOnly }] of Object.entries(PANELS)) {
        const cover = cfg.covers[id];
        const uri = cover?.src && quotedImage(cover.src);
        if (uri) {
            rules.push(
                `${selector} {`,
                `    background: ${shade(c[base], cover.opacity)}, url(${uri}) ${cover.position} / ${cover.size} no-repeat ${c[base]} !important;`,
                `}`
            );
        } else if (!coverOnly) {
            rules.push(
                `${selector} { background: ${rgba(c[base], isRaised ? raise(alpha, 0.5) : alpha)} !important; }`
            );
        }
    }
    return rules.join("\n");
}

function shade(hex, presence) {
    const color = rgba(hex, 1 - presence);
    return `linear-gradient(${color}, ${color})`;
}

function buildRootVars(cfg, appCover) {
    const app = cfg.covers.app;
    return [
        `:root {`,
        `    --background-image: ${appCover ? `url(${appCover})` : "none"};`,
        `    --main-color: ${cfg.colors.accent};`,
        `    --hover-color: ${mix(cfg.colors.accent, "#ffffff", 0.14)};`,
        `    --background-shading-percent: ${Math.round((1 - app.opacity) * 100)}%;`,
        `    --background-size: ${app.size};`,
        `    --background-position: ${app.position};`,
        `    --background-blur: ${px(app.blur)};`,
        `}`,
    ].join("\n");
}

function buildBackground(cfg) {
    const { frame } = cfg.colors;
    const { opacity, blur } = cfg.covers.app;
    return [
        `html, body { background-color: ${frame} !important; }`,
        `#app-mount { isolation: isolate; background-color: transparent !important; }`,
        `#app-mount [class*="app_"], #app-mount [class*="app_"] > [class*="bg_"] { background-color: transparent !important; }`,
        `#app-mount::before {`,
        `    content: "";`,
        `    position: fixed;`,
        `    inset: 0;`,
        `    z-index: -1;`,
        `    pointer-events: none;`,

        `    background: ${shade(frame, opacity)}, var(--background-image) var(--background-position) / var(--background-size) no-repeat ${frame};`,
        ...(blur > 0 ? [`    filter: blur(${px(blur)});`, `    transform: scale(1.06);`] : []),
        `}`,
    ].join("\n");
}

function buildProfile(cfg) {
    const rules = [];
    const { userId: uid, avatar: avatarSrc, banner: bannerSrc } = cfg.profile;
    const avatar = avatarSrc && quotedImage(avatarSrc);
    const banner = bannerSrc && quotedImage(bannerSrc);

    if (avatar) {
        if (uid) {
            rules.push(`img[src*="avatars/${uid}/"] { content: url(${avatar}) !important; }`);
        } else {
            rules.push(
                `:is([class*="panels_"],[class*="accountPopout_"],[class*="editingPanelEnabled_"] [class*="profileHeader_"]) img[src*="/avatars/"] { content: url(${avatar}) !important; }`
            );
        }
    }

    rules.push(profileCss(cfg, banner));

    return rules.join("\n");
}

function buildGlass({ glass, blur }) {
    if (!glass || blur <= 0) return "";
    const filter = `blur(${px(blur)}) saturate(140%) !important`;
    const panels = Object.values(PANELS)
        .filter((p) => !p.coverOnly)
        .map((p) => p.selector);
    return [
        `${panels.join(",\n")} {`,
        `    -webkit-backdrop-filter: ${filter};`,
        `    backdrop-filter: ${filter};`,
        `}`,
    ].join("\n");
}

function buildLayout(cfg) {
    const rules = [];
    if (cfg.layout.customScrollbar) {
        rules.push(
            `#app-mount ::-webkit-scrollbar { width: 8px; height: 8px; }`,
            `#app-mount ::-webkit-scrollbar-thumb { background: ${rgba(cfg.colors.scrollbar, 0.85)}; border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }`,
            `#app-mount ::-webkit-scrollbar-thumb:hover { background: ${rgba(cfg.colors.scrollbar, 1)}; background-clip: padding-box; }`,
            `#app-mount ::-webkit-scrollbar-track { background: transparent; }`
        );
    }
    if (cfg.layout.hideNitro) {
        const selectors = [
            `[class*="premiumPromo"]`,
            `[class*="premiumUpsell"]`,
            `[class*="upsell_"]`,
            `[class*="nitroUpsell"]`,
            `[class*="giftButton"]`,
            `[class*="nitroBanner"]`,
            `[class*="premiumTab"]`,
            `[aria-label="Send a gift"]`,
            `[aria-label="Enviar um presente"]`,
            `[aria-label="Gift Nitro"]`,
            `[aria-label="Presentear com Nitro"]`,
            `[aria-label="Give Nitro"]`,
            `[aria-label="Dar Nitro"]`,
        ];
        rules.push(`${selectors.join(", ")} { display: none !important; }`);
    }
    return rules.join("\n");
}

function buildTypography(cfg, stacks) {
    const F = cfg.fonts;
    const rules = [];
    rules.push(
        `:root {`,
        `    --font-primary: ${stacks.ui};`,
        `    --font-display: ${stacks.display};`,
        `    --font-code: ${stacks.code};`,
        `    --font-headline: ${stacks.display};`,
        `}`
    );
    const size = px(F.messageSize);
    rules.push(
        `[class*="messageContent_"], [class*="markup_"] {`,
        `    font-weight: ${F.ui.weight} !important;`,
        `    font-size: ${size} !important;`,
        `    line-height: ${num(F.lineHeight, 1.4)} !important;`,
        `}`,
        `#app-mount :is(h1,h2,h3) { font-weight: ${F.display.weight} !important; }`,
        `#app-mount :is(pre,code) { font-weight: ${F.code.weight} !important; }`,
        `#app-mount { letter-spacing: ${px(F.letterSpacing)}; }`
    );
    return rules.join("\n");
}

const SCOPES = {
    dark: `html.theme-dark, .theme-dark, .theme-darker`,
    light: `html.theme-light, .theme-light`,
    both: `:root, html, body, .theme-dark, .theme-darker, .theme-light`,
};

function buildIconColor({ color }) {
    if (!color) return "";
    return [
        `#app-mount {`,
        `    --icon-default: ${color};`,
        `    --icon-subtle: ${rgba(color, 0.7)};`,
        `    --icon-muted: ${rgba(color, 0.55)};`,
        `    --interactive-icon-default: ${rgba(color, 0.8)};`,
        `}`,
    ].join("\n");
}

function buildCss(cfg, preview = false) {
    const translucent = cfg.surface.glass || COVER_KEYS.some(({ id }) => cfg.covers[id].src);
    const media = cfg.covers.app;
    const video = isVideo(media.src);
    const localPreview = preview && media.src.startsWith("assets/covers/");
    const appCover =
        !video &&
        media.src &&
        (localPreview ? cssString(media.src.replace("assets/", "/media/")) : quotedImage(media.src));
    const fonts = buildFonts(cfg);

    const header = [
        `/**`,
        ` * @name izanami - ${comment(cfg.meta.name || "Meu tema")}`,
        ` * @author ${comment(cfg.meta.author || "izanami")}`,
        ` * @version ${version}`,
        ` * @description Tema gerado pelo programa izanami.`,
        ` */`,
        ``,
    ].join("\n");

    const videoCss = video
        ? `
        #app-mount::before {background:${cfg.colors.frame} !important;}
        #app-mount > video#izanami-background {
            position:fixed; inset:0; width:100%; height:100%; z-index:-1;
            pointer-events:none; object-fit:${media.size === "auto" ? "none" : media.size};
            object-position:${media.position}; opacity:${media.opacity};
            filter:blur(${media.blur}px); transform:scale(${media.blur ? 1.06 : 1});
        }`
        : "";
    return [
        header,
        fonts.css,
        buildRootVars(cfg, appCover),
        `${SCOPES[cfg.scope]} {\n${buildTokens(cfg).join("\n")}\n}`,
        translucent && buildPanels(cfg, cfg.surface.opacity),
        (appCover || video) && buildBackground(cfg),
        videoCss,
        buildTypography(cfg, fonts.stacks),
        buildIconColor(cfg.icons),
        buildIcons(cfg),
        buildProfile(cfg),
        buildGlass(cfg.surface),
        buildLayout(cfg),
        collapseCss(cfg.layout, cfg.colors),
        cfg.extraCss.trim(),
    ]
        .filter(Boolean)
        .join("\n\n");
}

module.exports = { buildCss };
