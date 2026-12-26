"use strict";

const os = require("node:os");
const path = require("node:path");
const { exists, listDir } = require("./files");

const ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const DEFAULT_WALLPAPER = "assets/covers/izanami.jpg";
const USER_DIR = process.env.IZANAMI_DADOS || path.join(ROOT, "dados");
const ASSETS_DIR = path.join(USER_DIR, "assets");
const OUTPUT_DIR = path.join(USER_DIR, "output");
const PRESETS_DIR = path.join(DATA_DIR, "presets");
const BUILTIN_ICONS_DIR = path.join(DATA_DIR, "icons", "builtin");
const CONFIG_FILE = path.join(USER_DIR, "config.json");
const STATE_FILE = path.join(USER_DIR, "state.json");
const WEB_DIR = path.join(ROOT, "web");

const THEME_FILE_NAME = "izanami.theme.css";
const OLD_THEME_FILE_NAME = "vitral.theme.css";
const OUTPUT_THEME = path.join(OUTPUT_DIR, THEME_FILE_NAME);
const APPLIED_FILE = path.join(OUTPUT_DIR, "aplicado.json");

const localAppData = () => process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
const appData = () => process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");

function resolveInside(base, rel) {
    const root = path.resolve(base);
    const abs = path.resolve(root, rel);
    return abs.startsWith(root + path.sep) ? abs : null;
}

const DISCORD_CHANNELS = [
    { channel: "stable", folder: "Discord", exeName: "Discord.exe" },
    { channel: "ptb", folder: "DiscordPTB", exeName: "DiscordPTB.exe" },
    { channel: "canary", folder: "DiscordCanary", exeName: "DiscordCanary.exe" },
];

function compareVersions(a, b) {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] || 0) - (pb[i] || 0);
        if (d) return d;
    }
    return 0;
}

function detectDiscord() {
    for (const { channel, folder, exeName } of DISCORD_CHANNELS) {
        const base = path.join(localAppData(), folder);
        const version = listDir(base)
            .filter((name) => /^app-\d/.test(name) && exists(path.join(base, name, exeName)))
            .map((name) => name.slice("app-".length))
            .sort(compareVersions)
            .pop();
        if (version)
            return {
                found: true,
                channel,
                version,
                exeName,
                exe: path.join(base, `app-${version}`, exeName),
                lock: path.join(appData(), folder.toLowerCase(), "lockfile"),
            };
    }
    return { found: false, channel: null, version: null, exeName: null, exe: null, lock: null };
}

function detectClientA() {
    const dataDir = path.join(appData(), "Vencord");
    return {
        id: "a",
        label: "Vencord",
        installed: exists(dataDir) || exists(path.join(localAppData(), "Vencord")),
        themesDir: path.join(dataDir, "themes"),
        settingsFiles: [path.join(dataDir, "settings", "settings.json")],
    };
}

function detectClientB() {
    const base = path.join(appData(), "BetterDiscord");
    const themeDirs = [path.join(base, "themes"), path.join(base, "data", "themes")];
    return {
        id: "b",
        label: "BetterDiscord",
        installed: exists(base),
        themesDir: themeDirs.find(exists) || themeDirs[0],
        settingsFiles: [
            path.join(base, "data", "bd-settings.json"),
            path.join(base, "data", "settings.json"),
            path.join(base, "settings.json"),
        ],
    };
}

const detectThemeClients = () => [detectClientA(), detectClientB()];

module.exports = {
    ROOT,
    DATA_DIR,
    DEFAULT_WALLPAPER,
    USER_DIR,
    ASSETS_DIR,
    PRESETS_DIR,
    BUILTIN_ICONS_DIR,
    CONFIG_FILE,
    STATE_FILE,
    WEB_DIR,
    OUTPUT_THEME,
    APPLIED_FILE,
    THEME_FILE_NAME,
    OLD_THEME_FILE_NAME,
    resolveInside,
    detectDiscord,
    detectThemeClients,
};
