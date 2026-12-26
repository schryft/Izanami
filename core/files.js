"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

function exists(p) {
    try {
        fs.accessSync(p);
        return true;
    } catch {
        return false;
    }
}

function listDir(dir) {
    try {
        return fs.readdirSync(dir);
    } catch {
        return [];
    }
}

function readJson(file) {
    try {
        return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    } catch {
        return null;
    }
}

function writeAtomic(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + "." + randomUUID() + ".tmp";
    try {
        fs.writeFileSync(tmp, content, { encoding: "utf8", flag: "wx" });
        fs.renameSync(tmp, file);
    } finally {
        fs.rmSync(tmp, { force: true });
    }
}

function writeJson(file, data) {
    writeAtomic(file, JSON.stringify(data, null, 2));
}

function backupOnce(file) {
    const bak = `${file}.izanami-bak`;
    if (exists(file) && !exists(bak)) fs.copyFileSync(file, bak, fs.constants.COPYFILE_EXCL);
}

module.exports = { exists, listDir, readJson, writeAtomic, writeJson, backupOnce };
