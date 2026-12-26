"use strict";

const fs = require("node:fs");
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

const CHECK_MS = 4000;
const WAITING_CHECK_MS = 1000;
const READY_MS = 45000;
const RECENT_MS = 2 * 60000;
const RESTART_LIMIT = { times: 3, withinMs: 10 * 60000 };

class Aviso extends Error {}

const isPort = (n) => Number.isInteger(n) && n > 0 && n < 65536;

function loadState() {
    const saved = readJson(paths.STATE_FILE) || {};
    return {
        applied: !!saved.applied,
        pending: !!saved.pending,
        wasLive: saved.wasLive === true || saved.live === true,
        live: false,
        keep: saved.keep === true,
        port: isPort(saved.port) ? saved.port : cdp.DEFAULT_PORT,
    };
}

const state = loadState();
let currentConfig = config.loadConfig();
let previewCss = "";
let applied = null;
let session = 0;
let spared = 0;
let restarts = [];
let turn = Promise.resolve();

const inTurn = (task) => (turn = turn.then(task, task));

function setState(patch) {
    const next = { ...state, ...patch };
    writeJson(paths.STATE_FILE, {
        applied: next.applied,
        pending: next.pending,
        wasLive: next.wasLive,
        keep: next.keep,
        port: next.port,
    });
    Object.assign(state, next);
}

function pack(cfg) {
    const { layout, covers } = cfg;
    return cdp.packTheme({
        css: buildCss(cfg),
        layout,
        video: config.isVideo(covers.app.src) ? covers.app.src : "",
    });
}

function remember(cfg, theme = pack(cfg)) {
    writeJson(paths.APPLIED_FILE, cfg);
    return (applied = theme);
}

function lastApplied() {
    if (!applied) {
        const saved = readJson(paths.APPLIED_FILE);
        if (config.looksLikeConfig(saved)) applied = pack(config.normalize(saved));
    }
    return applied;
}

const needsLive = ({ foldable, video }) => foldable || !!video;

function keptTheme() {
    const theme = state.keep && lastApplied();
    return theme && (!state.applied || needsLive(theme)) ? theme : null;
}

const mantendo = () => keptTheme() !== null;

async function readStatus() {
    const found = paths.detectDiscord();
    const live = state.live ? await cdp.status(state.port) : { reachable: false, windows: 0 };
    return {
        state: { ...state, keeping: mantendo() },
        status: {
            discord: {
                found: found.found,
                channel: found.channel,
                version: found.version,
                open: discord.startedAt(found) > 0,
            },
            themeClients: paths
                .detectThemeClients()
                .map(({ id, label, installed }) => ({ id, label, installed })),
            live,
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

async function open(found, theme, args) {
    const port = await discord.freePort(state.port);
    const launched = await discord.launch(found, port, args);
    if (!launched.ok) throw new Aviso(launched.error);
    setState({ live: true, wasLive: true, port });
    session = 0;
    const deadline = Date.now() + READY_MS;
    while (applied === theme && Date.now() < deadline) {
        const started = discord.startedAt(found);
        if (session && started !== session) break;
        session = started;
        if ((await cdp.injectTheme(theme, port)).done) return true;
        await wait(700);
    }
    return false;
}

async function adopt(theme, found) {
    const live = (port) => setState({ live: true, wasLive: true, port });
    if ((await cdp.status(state.port)).reachable) return live(state.port);
    const now = Date.now();
    restarts = restarts.filter((at) => now - at < RESTART_LIMIT.withinMs);
    if (session === spared || now - session > RECENT_MS || restarts.length >= RESTART_LIMIT.times) return;
    const running = await discord.inspect(found);
    if (!running) return;
    if (running.port) return live(running.port);
    restarts.push(now);
    if (await discord.close(found)) await open(found, theme, running.args);
}

const vigiar = () =>
    inTurn(async () => {
        const theme = keptTheme();
        if (theme) {
            const found = paths.detectDiscord();
            const started = discord.startedAt(found);
            if (started !== session) {
                session = started;
                if (state.live) setState({ live: false });
                if (started) await adopt(theme, found);
            }
            if (!started) return WAITING_CHECK_MS;
        }
        if (state.live && applied) await cdp.ensureTheme(applied, state.port);
        return CHECK_MS;
    });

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
    previa: () => (previewCss ||= buildCss(currentConfig, true)),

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

    aplicar: () =>
        inTurn(async () => {
            const cfg = currentConfig;
            const theme = pack(cfg);
            const { enabled, written, warnings, notes } = await applyTheme(theme.css, { notes: true });
            remember(cfg, theme);
            const clients = enabled.filter((item) => item.enabled).length;
            const pending = enabled.length - clients;
            if (pending) warnings.push("Ative o tema manualmente no cliente indicado.");
            const live =
                (state.live || state.wasLive || state.keep) &&
                (await cdp.injectTheme(theme, state.port)).done > 0;
            setState({
                applied: enabled.length > 0,
                pending: pending > 0,
                live: live || state.live,
                wasLive: live || state.wasLive,
            });
            const out = {
                clients,
                live,
                written: written.map(({ client, bytes }) => ({ client, bytes })),
                enabled,
                warnings,
                notes: clients ? notes : [],
                falta: null,
            };
            if (live || (!needsLive(theme) && enabled.length)) return out;
            const found = paths.detectDiscord();
            spared = discord.startedAt(found);
            out.falta = !found.found ? "instalar" : (await discord.isRunning(found)) ? "reiniciar" : "abrir";
            return out;
        }),

    conectar: ({ reiniciar = false } = {}) =>
        inTurn(async () => {
            const found = paths.detectDiscord();
            if (!found.found) throw new Aviso("Discord não encontrado neste computador.");
            if (await discord.isRunning(found)) {
                if (!reiniciar)
                    throw new Aviso("O Discord já está aberto. Reinicie-o pelo izanami para aplicar o tema.");
                if (!(await discord.close(found)))
                    throw new Aviso("Não foi possível fechar o Discord. Feche-o manualmente.");
            }
            return { live: await open(found, remember(currentConfig)) };
        }),

    manter({ ativo }) {
        const keep = ativo === true;
        if (keep === state.keep) return;
        if (keep) {
            if (!lastApplied()) remember(currentConfig);
            spared = discord.startedAt(paths.detectDiscord());
        }
        setState({ keep });
    },

    remover() {
        applied = null;
        return inTurn(async () => {
            applied = null;
            fs.rmSync(paths.APPLIED_FILE, { force: true });
            const { wasLive } = state;
            setState({ applied: false, pending: false, live: false, wasLive: false });
            const result = removeTheme();
            const windows = wasLive ? (await cdp.removeTheme(state.port)).done : 0;
            if (wasLive && !windows)
                result.warnings.push("Sem confirmação do modo ao vivo. Feche e abra o Discord normalmente.");
            return {
                ...result,
                removed: result.removed.map(({ client }) => ({ client })),
                windows,
            };
        });
    },

    compartilhar: shareConfig,
    exportar: () => JSON.stringify(currentConfig, null, 2),
};

module.exports = { Aviso, acoes, vigiar, mantendo };
