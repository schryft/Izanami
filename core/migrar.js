"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { USER_DIR, CONFIG_FILE, ASSETS_DIR } = require("./paths");
const { exists } = require("./files");

function oldDataDirs() {
    const local = process.env.LOCALAPPDATA;
    return [
        process.env.VITRAL_DADOS,
        path.join(path.dirname(path.dirname(USER_DIR)), "Vitral", "data"),
        local && path.join(local, "Programs", "Vitral", "data"),
    ].filter(Boolean);
}

function migrar() {
    if (exists(CONFIG_FILE)) return null;
    const from = oldDataDirs().find((dir) => exists(path.join(dir, "config.json")));
    if (!from) return null;
    if (exists(path.join(from, "assets")))
        fs.cpSync(path.join(from, "assets"), ASSETS_DIR, { recursive: true });
    fs.mkdirSync(USER_DIR, { recursive: true });
    fs.copyFileSync(path.join(from, "config.json"), CONFIG_FILE);
    return from;
}

module.exports = { migrar };
