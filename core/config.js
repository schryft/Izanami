"use strict";

const path = require("node:path");
const { CONFIG_FILE, PRESETS_DIR, DEFAULT_WALLPAPER } = require("./paths");
const { readJson, writeAtomic, backupOnce } = require("./files");

const COLOR_KEYS = [
    "frame",
    "sidebar",
    "chat",
    "surface",
    "floating",
    "input",
    "text",
    "textStrong",
    "textMuted",
    "textSubtle",
    "link",
    "accent",
    "accentText",
    "mentionBg",
    "mentionText",
    "success",
    "danger",
    "warning",
    "border",
    "scrollbar",
    "codeBg",
];

const ICON_TARGETS = [
    { id: "settings", label: "Configurações", labels: ["User Settings", "Configurações do usuário"] },
    { id: "mute", label: "Microfone", labels: ["Mute", "Silenciar"] },
    { id: "deafen", label: "Fones", labels: ["Deafen", "Ensurdecer"] },
    { id: "emoji", label: "Emoji", labels: ["Select emoji", "Selecionar emoji"] },
    { id: "gif", label: "GIF", labels: ["Open GIF picker", "Abrir seletor de GIF"] },
    { id: "sticker", label: "Figurinhas", labels: ["Open sticker picker", "Abrir seletor de figurinhas"] },
    { id: "attach", label: "Anexar", labels: ["Upload a file", "Enviar um arquivo"] },
    { id: "send", label: "Enviar", labels: ["Send Message", "Enviar mensagem"] },
    { id: "search", label: "Buscar", labels: ["Search", "Pesquisar"] },
    { id: "inbox", label: "Caixa de entrada", labels: ["Inbox", "Caixa de entrada"] },
    { id: "help", label: "Ajuda", labels: ["Help", "Ajuda"] },
    { id: "members", label: "Lista de membros", labels: ["Show Member List", "Mostrar lista de membros"] },
    { id: "pin", label: "Fixadas", labels: ["Pinned Messages", "Mensagens fixadas"] },
    { id: "threads", label: "Tópicos", labels: ["Threads"] },
    { id: "addReaction", label: "Reagir", labels: ["Add Reaction", "Adicionar reação"] },
    { id: "more", label: "Mais opções", labels: ["More", "Mais"] },
    { id: "call", label: "Chamada", labels: ["Start Voice Call", "Iniciar chamada"] },
    { id: "screen", label: "Compartilhar tela", labels: ["Share Your Screen", "Compartilhar sua tela"] },
    { id: "gift", label: "Presente", labels: ["Send a gift", "Enviar um presente"] },
    { id: "home", label: "Início", labels: ["Direct Messages", "Mensagens diretas"] },
];

const COVER_KEYS = [
    { id: "app", label: "Fundo do aplicativo" },
    { id: "sidebar", label: "Barra de canais" },
    { id: "chat", label: "Área de conversa" },
    { id: "rail", label: "Coluna de servidores" },
    { id: "header", label: "Cabeçalho do chat" },
];

const DEFAULT_CONFIG = {
    version: 1,
    meta: { name: "Meu tema", author: "", description: "" },
    scope: "both",
    colors: {
        frame: "#000000",
        sidebar: "#080808",
        chat: "#000000",
        surface: "#121112",
        floating: "#000000",
        input: "#000000",
        text: "#ffffff",
        textStrong: "#ddd5d5",
        textMuted: "#f8f1f1",
        textSubtle: "#f3f2f2",
        link: "#990000",
        accent: "#990000",
        accentText: "#f7f7f7",
        mentionBg: "#990000",
        mentionText: "#eeeded",
        success: "#5fe0b0",
        danger: "#ff6b85",
        warning: "#ffcc66",
        border: "#3a4a6b",
        scrollbar: "#4d618a",
        codeBg: "#000000",
    },
    surface: { opacity: 0.65, blur: 0, glass: true, radius: 40, borders: true },
    fonts: {
        ui: { family: "", file: "", weight: 400 },
        display: { family: "", file: "", weight: 650 },
        code: { family: "", file: "", weight: 400 },
        messageSize: 16,
        lineHeight: 1.45,
        letterSpacing: 0,
    },
    icons: {
        size: 20,
        color: "",
        overrides: Object.fromEntries(ICON_TARGETS.map(({ id }) => [id, { kind: "builtin", value: id }])),
    },
    covers: {
        app: { src: "", opacity: 0.85, blur: 0, position: "center", size: "cover" },
        sidebar: { src: "", opacity: 0.45, blur: 0, position: "right", size: "cover" },
        chat: { src: "", opacity: 0.4, blur: 0, position: "center", size: "cover" },
        rail: { src: "", opacity: 0.7, blur: 0, position: "center", size: "cover" },
        header: { src: "", opacity: 0.5, blur: 0, position: "center", size: "cover" },
    },
    profile: {
        userId: "",
        avatar: "",
        banner: "",
    },
    layout: {
        hideNitro: false,
        hideServers: false,
        hideChats: false,
        hideOnline: false,
        hideFriends: false,
        customScrollbar: true,
    },
    extraCss: "",
};

function isObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
}

function deepMerge(base, extra) {
    const out = { ...base };
    for (const [k, v] of Object.entries(extra)) {
        if (!Object.hasOwn(base, k)) continue;
        if (k === "overrides") {
            out[k] = isObject(v) ? normalizeIconOverrides(v) : {};
            continue;
        }
        if (isObject(base[k])) {
            if (isObject(v)) out[k] = deepMerge(base[k], v);
        } else if (v === null || typeof v !== "object") out[k] = v;
    }
    return out;
}

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function isHex(v) {
    return typeof v === "string" && HEX_RE.test(v);
}

function isVideo(src) {
    return typeof src === "string" && /^assets\/covers\/[\w-]+\.(mp4|webm)$/i.test(src);
}

function isImageRef(v) {
    return (
        typeof v === "string" &&
        v.length > 0 &&
        (/^assets\/covers\/[\w.-]+\.(jpe?g|gif|png|webp|avif)$/i.test(v) ||
            /^data:image\/[a-z0-9.+-]+[;,]/i.test(v))
    );
}

function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

const oneOf = (v, options, fallback) => (options.includes(v) ? v : fallback);
const text = (v, max, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);

const imageRef = (v) => (isImageRef(v) && v.length <= (/^data:/i.test(v) ? 16e6 : 4000) ? v : "");

function normalizeIconOverrides(overrides) {
    const out = {};
    for (const { id } of ICON_TARGETS) {
        const ov = overrides[id];
        if (!isObject(ov) || !["builtin", "asset", "paste"].includes(ov.kind)) continue;
        if (typeof ov.value !== "string" || !ov.value.trim() || ov.value.length > 400000) continue;
        if (ov.kind === "asset" && !/^assets\/icons\/[\w.-]+\.(svg|png|webp)$/i.test(ov.value)) continue;
        if (ov.kind === "builtin" && !ICON_TARGETS.some((target) => target.id === ov.value)) continue;
        out[id] = { kind: ov.kind, value: ov.value };
    }
    return out;
}

function normalize(raw) {
    const cfg = deepMerge(structuredClone(DEFAULT_CONFIG), isObject(raw) ? raw : {});
    const def = DEFAULT_CONFIG;
    const { colors, surface, fonts, icons, covers, profile, layout, meta } = cfg;

    cfg.version = 1;
    cfg.scope = oneOf(cfg.scope, ["dark", "light", "both"], def.scope);
    cfg.extraCss = text(cfg.extraCss, 200000);
    meta.name = text(meta.name, 60, def.meta.name);
    meta.author = text(meta.author, 60);
    meta.description = text(meta.description, 200);

    for (const k of COLOR_KEYS) if (!isHex(colors[k])) colors[k] = def.colors[k];

    surface.opacity = clampNum(surface.opacity, 0.05, 1, def.surface.opacity);
    surface.blur = clampNum(surface.blur, 0, 60, def.surface.blur);
    surface.radius = clampNum(surface.radius, 0, 40, def.surface.radius);
    surface.glass = !!surface.glass;
    surface.borders = !!surface.borders;

    for (const slot of ["ui", "display", "code"]) {
        const f = fonts[slot];
        f.family = text(f.family, 120);
        f.file = /^assets\/fonts\/[\w.-]+\.(woff2?|ttf|otf)$/i.test(text(f.file, 300))
            ? text(f.file, 300)
            : "";
        f.weight = clampNum(f.weight, 100, 900, def.fonts[slot].weight);
    }
    fonts.messageSize = clampNum(fonts.messageSize, 10, 28, def.fonts.messageSize);
    fonts.lineHeight = clampNum(fonts.lineHeight, 1, 2.4, def.fonts.lineHeight);
    fonts.letterSpacing = clampNum(fonts.letterSpacing, -1, 2, def.fonts.letterSpacing);

    icons.size = clampNum(icons.size, 12, 40, def.icons.size);
    icons.color = isHex(icons.color) ? icons.color : "";

    for (const { id } of COVER_KEYS) {
        const cov = covers[id];
        cov.src = id === "app" && isVideo(cov.src) ? cov.src : imageRef(cov.src);
        cov.opacity = clampNum(cov.opacity, 0, 1, def.covers[id].opacity);
        cov.blur = clampNum(cov.blur, 0, 30, 0);
        cov.position = oneOf(cov.position, ["center", "top", "bottom", "left", "right"], "center");
        cov.size = oneOf(cov.size, ["cover", "contain", "auto"], "cover");
    }

    profile.userId = text(profile.userId, 100).replace(/\D/g, "").slice(0, 25);
    profile.avatar = imageRef(profile.avatar);
    profile.banner = imageRef(profile.banner);

    for (const key of ["hideServers", "hideChats", "hideOnline", "hideFriends", "hideNitro"])
        layout[key] = layout[key] === true;
    layout.customScrollbar = !!layout.customScrollbar;
    return cfg;
}

function looksLikeConfig(raw) {
    return (
        isObject(raw) &&
        Object.entries(DEFAULT_CONFIG).some(([key, def]) => isObject(def) && isObject(raw[key]))
    );
}

function defaultConfig(profile) {
    return normalize({
        profile,
        covers: { app: { src: DEFAULT_WALLPAPER } },
        layout: { hideServers: true, hideChats: false, hideOnline: true, hideFriends: true },
    });
}
const loadConfig = () => {
    const cfg = readJson(CONFIG_FILE);
    return cfg ? normalize(cfg) : defaultConfig();
};

function saveNormalized(clean, serialized = JSON.stringify(clean, null, 2)) {
    backupOnce(CONFIG_FILE);
    writeAtomic(CONFIG_FILE, serialized);
    return clean;
}

function readPresets() {
    const data = readJson(path.join(PRESETS_DIR, "vidro.json"));
    return data ? [{ ...data, id: "vidro" }] : [];
}

function listPresets() {
    const { accent, sidebar, chat } = DEFAULT_CONFIG.colors;
    return readPresets().map(({ id, name, description, config }) => ({
        id,
        name: name || id,
        description: description || "",
        accent: config?.colors?.accent || accent,
        bg: config?.colors?.sidebar || sidebar,
        bg2: config?.colors?.chat || chat,
    }));
}

function withPreset(current, id) {
    const preset = readPresets().find((p) => p.id === id);
    if (!preset) return null;
    const { scope, colors, surface, fonts, layout } = DEFAULT_CONFIG;
    return { ...current, ...deepMerge({ scope, colors, surface, fonts, layout }, preset.config || {}) };
}

module.exports = {
    ICON_TARGETS,
    COVER_KEYS,
    isVideo,
    defaultConfig,
    normalize,
    looksLikeConfig,
    loadConfig,
    saveNormalized,
    listPresets,
    withPreset,
};
