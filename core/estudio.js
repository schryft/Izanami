"use strict";

const paths = require("./paths");
const { readJson, writeJson } = require("./files");
const config = require("./config");
const { buildCss } = require("./theme");
const library = require("./library");
const presets = () => [...config.listPresets(), ...library.cards()];
const assets = require("./assets");
const { applyTheme, removeTheme } = require("./apply");
const cdp = require("./cdp");
const discord = require("./discord");
const { version } = require("../package.json");

class Aviso extends Error {}

const isPort = (n) => Number.isInteger(n) && n > 0 && n < 65536;

function loadState() {
    const saved = readJson(paths.STATE_FILE) || {};
    return {
        applied: !!saved.applied,
        pending: !!saved.pending,
        wasLive: saved.wasLive === true || saved.live === true,
        live: false,
        port: isPort(saved.port) ? saved.port : cdp.DEFAULT_PORT,
    };
}

const state = loadState();
let currentConfig = config.loadConfig();
let previewCss = buildCss(currentConfig, true);
function snapshotTheme() {
    const { layout, covers } = currentConfig;
    return {
        css: buildCss(currentConfig),
        layout,
        video: config.isVideo(covers.app.src) ? covers.app.src : "",
    };
}
let applied = null;

function setState(patch) {
    const next = { ...state, ...patch };
    writeJson(paths.STATE_FILE, {
        applied: next.applied,
        pending: next.pending,
        wasLive: next.wasLive,
        port: next.port,
    });
    Object.assign(state, next);
}

async function readStatus() {
    const { found, channel, version } = paths.detectDiscord();
    const live = state.live ? await cdp.status(state.port) : { reachable: false, targets: [] };
    return {
        state: { ...state },
        status: {
            discord: { found, channel, version },
            themeClients: paths
                .detectThemeClients()
                .map(({ id, label, installed }) => ({ id, label, installed })),
            live: { reachable: live.reachable, windows: live.targets.length },
        },
    };
}

async function updateConfig(next) {
    const clean = config.normalize(next);
    const serialized = JSON.stringify(clean, null, 2);
    if (Buffer.byteLength(serialized) > 32 * 1048576)
        throw new Aviso("Configuração muito grande. Prefira enviar imagens por arquivo.");
    const css = buildCss(clean, true);
    currentConfig = config.saveNormalized(clean, serialized);
    previewCss = css;
    return { config: currentConfig, warnings: [] };
}

function shareConfig() {
    const { colors, scope, surface, fonts, icons, layout } = currentConfig;
    const shared = config.normalize({ colors, scope, surface, layout });
    for (const key of ["messageSize", "lineHeight", "letterSpacing"]) shared.fonts[key] = fonts[key];
    for (const slot of ["ui", "display", "code"]) shared.fonts[slot].weight = fonts[slot].weight;
    shared.icons.size = icons.size;
    shared.icons.color = icons.color;
    shared.icons.overrides = Object.fromEntries(
        Object.entries(icons.overrides).filter(([, icon]) => icon.kind === "builtin")
    );
    return JSON.stringify(shared, null, 2);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function injectWhenReady(timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (state.live && Date.now() < deadline) {
        if ((await cdp.injectCss(applied.css, state.port, applied)).ok) return true;
        await wait(700);
    }
    return false;
}

async function ensureLive() {
    return state.live ? cdp.ensureCss(applied.css, state.port, applied) : 0;
}

const saved = (result) => {
    if (!result.ok) throw new Aviso(result.error);
    return result;
};

const acoes = {
    estado: async () => ({
        config: currentConfig,
        presets: presets(),
        meta: { iconTargets: config.ICON_TARGETS, coverKeys: config.COVER_KEYS, version },
        ...(await readStatus()),
    }),

    situacao: readStatus,

    css: () => buildCss(currentConfig),
    previa: () => previewCss,

    salvar: ({ config: next }) => {
        if (!config.looksLikeConfig(next)) throw new Aviso("Configuração inválida.");
        return updateConfig(next);
    },

    async importar({ config: next, incluirCss = false }) {
        if (!config.looksLikeConfig(next)) throw new Aviso("Este arquivo não é uma configuração do izanami.");
        const clean = config.normalize(next);
        const failed = [];
        const refs = [
            ...config.COVER_KEYS.map(({ id }) => next.covers?.[id]?.src),
            next.profile?.avatar,
            next.profile?.banner,
        ];
        if (refs.some((ref) => typeof ref === "string" && /^https?:/i.test(ref))) {
            failed.push("Links ignorados. Baixe as imagens manualmente em Fundo ou Perfil.");
        }
        if (clean.extraCss && incluirCss !== true) {
            clean.extraCss = "";
            failed.push("CSS adicional ignorado por segurança.");
        }
        const { config: cfg, warnings } = await updateConfig(clean);
        return { config: cfg, warnings: [...failed, ...warnings] };
    },

    padrao() {
        return updateConfig(config.defaultConfig(currentConfig.profile));
    },
    predefinicao({ id }) {
        const savedTheme = library.load(id);
        const next = savedTheme ? { ...currentConfig, ...savedTheme } : config.withPreset(currentConfig, id);
        if (!next) throw new Aviso("Tema não encontrado.");
        return updateConfig(next);
    },

    guardarTema({ id }) {
        const key = library.store(currentConfig, id);
        if (!key) throw new Aviso("Informe um nome e confira se o tema ainda existe.");
        return { id: key, presets: presets() };
    },

    excluirTema({ id }) {
        if (!library.remove(id)) throw new Aviso("Tema não encontrado.");
        return presets();
    },

    enviarArquivo: ({ kind, name, data }) => saved(assets.saveAsset(kind, name, data)),

    baixarImagem: async ({ url, allowVideo }) =>
        saved(await assets.saveRemoteImage(url, allowVideo === true)),

    async aplicar() {
        const snapshot = snapshotTheme();
        const theme = await applyTheme(snapshot.css, { notes: true });
        applied = snapshot;
        const clients = theme.enabled.filter((item) => item.enabled).length;
        const pending = theme.enabled.length - clients;
        if (pending) theme.warnings.push("Ative o tema manualmente no cliente indicado.");
        const live =
            state.live || state.wasLive
                ? await cdp.injectCss(applied.css, state.port, applied)
                : { ok: false };
        setState({ applied: theme.enabled.length > 0, pending: pending > 0, live: live.ok || state.live });
        const out = {
            clients,
            live: live.ok,
            written: theme.written.map(({ client, bytes }) => ({ client, bytes })),
            enabled: theme.enabled,
            warnings: theme.warnings,
            notes: clients ? theme.notes : [],
            falta: null,
        };
        const interactive =
            snapshot.video ||
            ["hideServers", "hideChats", "hideFriends", "hideOnline"].some((k) => snapshot.layout[k]);
        if (live.ok || (!interactive && (clients || pending))) return out;
        const found = paths.detectDiscord();
        out.falta = !found.found ? "instalar" : (await discord.isRunning(found)) ? "reiniciar" : "abrir";
        return out;
    },

    async conectar({ reiniciar = false } = {}) {
        const found = paths.detectDiscord();
        if (!found.found) throw new Aviso("Discord não encontrado neste computador.");
        if (await discord.isRunning(found)) {
            if (!reiniciar)
                throw new Aviso("O Discord já está aberto. Reinicie-o pelo izanami para aplicar o tema.");
            if (!(await discord.kill(found)).ok)
                throw new Aviso("Não foi possível fechar o Discord. Feche-o manualmente.");
            await wait(1200);
        }
        const launched = await discord.launch(found, state.port);
        if (!launched.ok) throw new Aviso(launched.error);
        applied = snapshotTheme();
        setState({ live: true, wasLive: true });
        return { live: await injectWhenReady(45000) };
    },

    async remover() {
        applied = null;
        const wasLive = state.wasLive;
        setState({ applied: false, pending: false, live: false, wasLive: false });
        const result = removeTheme();
        const windows = wasLive ? await cdp.removeInjection(state.port) : [];
        if (wasLive && !windows.length)
            result.warnings.push("Sem confirmação do modo ao vivo. Feche e abra o Discord normalmente.");
        return {
            ...result,
            removed: result.removed.map(({ client }) => ({ client })),
            windows: windows.length,
        };
    },

    compartilhar: shareConfig,
    exportar: () => JSON.stringify(currentConfig, null, 2),
};

module.exports = { Aviso, acoes, ensureLive };
