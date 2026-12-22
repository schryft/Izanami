"use strict";

const fs = require("node:fs");
const path = require("node:path");
const paths = require("./paths");
const discord = require("./discord");
const { exists, readJson, writeAtomic, writeJson, backupOnce } = require("./files");
const { THEME_FILE_NAME, OLD_THEME_FILE_NAME } = paths;

const ACTIVATION = {
    a: {
        get: (cfg, name) => (Array.isArray(cfg.enabledThemes) ? cfg.enabledThemes.includes(name) : null),
        set(cfg, name, on) {
            const others = Array.isArray(cfg.enabledThemes)
                ? cfg.enabledThemes.filter((t) => t !== name)
                : [];
            cfg.enabledThemes = on ? [...others, name] : others;
        },
    },
    b: {
        get: (cfg, name) =>
            cfg.themes && typeof cfg.themes === "object" && !Array.isArray(cfg.themes)
                ? cfg.themes[name] === true
                : null,
        set(cfg, name, on) {
            if (on) cfg.themes[name] = true;
            else delete cfg.themes[name];
        },
    },
};

function setActive(client, name, on) {
    const { get, set } = ACTIVATION[client.id];
    for (const file of client.settingsFiles) {
        const cfg = readJson(file);
        const current = cfg && typeof cfg === "object" ? get(cfg, name) : null;
        if (current === null) continue;
        if (current === on) return "igual";
        set(cfg, name, on);
        backupOnce(file);
        writeJson(file, cfg);
        return "mudou";
    }
    return "ausente";
}

const ENABLE_MESSAGES = {
    mudou: "Tema ativado no cliente de temas.",
    igual: "Já estava ativo no cliente de temas.",
    ausente:
        "Configuração do cliente de temas não encontrada. Abra o Discord com o cliente uma vez e reaplique, ou ative o tema na lista de temas dele.",
};

async function applyTheme(css, { notes = false } = {}) {
    const bytes = Buffer.byteLength(css, "utf8");
    const result = {
        ok: true,
        at: new Date().toISOString(),
        written: [],
        enabled: [],
        warnings: [],
        notes: [],
    };

    writeAtomic(paths.OUTPUT_THEME, css);
    result.written.push({ client: "izanami", path: paths.OUTPUT_THEME, bytes });

    const clients = paths.detectThemeClients().filter((c) => c.installed);
    for (const client of clients) {
        const file = path.join(client.themesDir, THEME_FILE_NAME);
        try {
            writeAtomic(file, css);
            removeFrom(client, OLD_THEME_FILE_NAME);
            result.written.push({ client: client.label, path: file, bytes });
            const outcome = setActive(client, THEME_FILE_NAME, true);
            result.enabled.push({
                client: client.label,
                enabled: outcome !== "ausente",
                message: ENABLE_MESSAGES[outcome],
            });
        } catch {
            result.ok = false;
            result.warnings.push(`${client.label} — verifique as permissões de gravação.`);
        }
    }

    if (notes && !clients.length) {
        result.notes.push(
            "Nenhum cliente de temas detectado. O tema foi salvo em dados/output/izanami.theme.css."
        );
    }
    if (notes && clients.length && (await discord.isRunning(paths.detectDiscord()))) {
        result.notes.push(
            "O Discord está aberto: o CSS recarrega sozinho, mas a ativação pode ser desfeita quando ele fechar. Se isso acontecer, aplique com o Discord fechado."
        );
    }

    return result;
}

function removeFrom(client, name) {
    const file = path.join(client.themesDir, name);
    const existed = exists(file);
    if (existed) fs.unlinkSync(file);
    return { file, existed, disabled: setActive(client, name, false) === "mudou" };
}

function removeTheme() {
    const result = { ok: true, at: new Date().toISOString(), removed: [], disabled: [], warnings: [] };
    for (const client of paths.detectThemeClients().filter((c) => c.installed)) {
        for (const name of [THEME_FILE_NAME, OLD_THEME_FILE_NAME]) {
            try {
                const { file, existed, disabled } = removeFrom(client, name);
                if (existed) result.removed.push({ client: client.label, path: file });
                if (disabled && !result.disabled.includes(client.label)) result.disabled.push(client.label);
            } catch {
                result.ok = false;
                result.warnings.push(`${client.label} — verifique as permissões de gravação.`);
            }
        }
    }
    return result;
}

module.exports = { applyTheme, removeTheme };
