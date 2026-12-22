"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const { USER_DIR } = require("./paths");
const { normalize } = require("./config");
const { readJson, writeJson, listDir } = require("./files");

const folder = path.join(USER_DIR, "temas");
const valid = (id) => typeof id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
const file = (id) => path.join(folder, id + ".json");

function visual(data) {
    const { meta, colors, scope, surface, covers, fonts, icons, layout } = normalize(data);
    return { meta, colors, scope, surface, covers, fonts, icons, layout };
}

function load(id) {
    if (!valid(id)) return null;
    const data = readJson(file(id));
    return data?.meta?.name && data.colors ? visual(data) : null;
}

function cards() {
    return listDir(folder)
        .filter((name) => name.endsWith(".json"))
        .flatMap((name) => {
            const id = name.slice(0, -5);
            const theme = load(id);
            if (!theme) return [];
            const { meta, colors } = theme;
            return [
                {
                    id,
                    name: meta.name,
                    description: meta.description,
                    bg: colors.sidebar,
                    bg2: colors.chat,
                    accent: colors.accent,
                    personal: true,
                },
            ];
        })
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function store(theme, id) {
    if (id && !load(id)) return null;
    const copy = visual(theme);
    copy.meta.name = copy.meta.name.trim();
    copy.meta.description = copy.meta.description.trim();
    if (!copy.meta.name) return null;
    const key = id || randomUUID();
    writeJson(file(key), copy);
    return key;
}

function remove(id) {
    if (!load(id)) return false;
    fs.unlinkSync(file(id));
    return true;
}

module.exports = { load, cards, store, remove };
