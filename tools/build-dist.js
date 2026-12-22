"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const resedit = require("resedit");
const pkg = require("../package.json");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist", pkg.version);
let STAGE;
const ELECTRON = path.dirname(require("electron"));
const ICON = path.join(ROOT, "web", "img", "izanami.ico");
const NSIS_CACHE =
    process.env.NSIS_CACHE || path.join(process.env.LOCALAPPDATA || ROOT, "electron-builder", "Cache");
const SETUP = `izanami-${pkg.version}-Setup.exe`;

const PROGRAM = [
    "app/main.js",
    "app/paginas.js",
    "app/preload.js",
    ...[
        "apply",
        "assets",
        "cdp",
        "config",
        "discord",
        "download",
        "estudio",
        "files",
        "library",
        "migrar",
        "paths",
        "surfaces",
        "theme",
    ].map((name) => "core/" + name + ".js"),
    ...[
        "app.js",
        "app.css",
        "index.html",
        "preview-frame.css",
        "preview-frame.html",
        "preview-frame.js",
        "runtime.js",
        "ui.js",
        "img/avatar.svg",
        "img/ceifeiro.png",
        "img/izanami.ico",
    ].map((name) => "web/" + name),
    "data/presets/vidro.json",
    "data/preview-base.css",
    "data/wallpaper.jpg",
    ...require("../core/config").ICON_TARGETS.map(({ id }) => "data/icons/builtin/" + id + ".svg"),
];
const LOCALES = new Set(["pt-BR.pak", "en-US.pak"]);
const USER_DATA = "dados";

function brandExe(file) {
    const { NtExecutable, NtExecutableResource, Data, Resource } = resedit;
    const exe = NtExecutable.from(fs.readFileSync(path.join(ELECTRON, "electron.exe")));
    const res = NtExecutableResource.from(exe);

    const { icons } = Data.IconFile.from(fs.readFileSync(ICON));
    for (const group of Resource.IconGroupEntry.fromEntries(res.entries)) {
        Resource.IconGroupEntry.replaceIconsForResource(
            res.entries,
            group.id,
            group.lang,
            icons.map((i) => i.data)
        );
    }

    const [major, minor, patch] = pkg.version.split(".").map(Number);
    for (const info of Resource.VersionInfo.fromEntries(res.entries)) {
        info.setFileVersion(major, minor, patch, 0);
        info.setProductVersion(major, minor, patch, 0);
        for (const lang of info.getAllLanguagesForStringValues()) {
            info.setStringValues(lang, {
                ProductName: "izanami",
                FileDescription: "izanami",
                InternalName: "izanami",
                OriginalFilename: "izanami.exe",
                CompanyName: "izanami",
                LegalCopyright: "izanami",
            });
        }
        info.outputToResourceEntries(res.entries);
    }
    res.outputResource(exe);
    fs.writeFileSync(file, Buffer.from(exe.generate()));
}

function buildLauncher(work) {
    const compiler = path.join(process.env.WINDIR, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");
    const metadata = path.join(work, "Version.cs");
    fs.writeFileSync(
        metadata,
        `using System.Reflection;
[assembly: AssemblyTitle("izanami")]
[assembly: AssemblyProduct("izanami")]
[assembly: AssemblyVersion("${pkg.version}.0")]`
    );
    const result = spawnSync(
        compiler,
        [
            "/nologo",
            "/target:winexe",
            "/platform:x64",
            "/optimize+",
            "/win32icon:" + ICON,
            "/out:" + path.join(STAGE, "izanami.exe"),
            metadata,
            path.join(ROOT, "installer", "Launcher.cs"),
        ],
        { encoding: "utf8", windowsHide: true }
    );
    if (result.error) throw result.error;
    if (result.status) throw new Error(result.stdout + result.stderr);
}

async function buildFolder() {
    const { createPackage } = await import("@electron/asar");
    fs.mkdirSync(DIST, { recursive: true });
    const work = fs.mkdtempSync(path.join(DIST, "build-"));
    try {
        const bin = path.join(STAGE, "app");
        fs.mkdirSync(path.join(bin, "locales"), { recursive: true });
        fs.mkdirSync(path.join(bin, "resources"), { recursive: true });
        buildLauncher(work);
        for (const name of fs.readdirSync(ELECTRON)) {
            if (["electron.exe", "resources", "locales"].includes(name)) continue;
            fs.copyFileSync(path.join(ELECTRON, name), path.join(bin, name));
        }
        for (const name of LOCALES)
            fs.copyFileSync(path.join(ELECTRON, "locales", name), path.join(bin, "locales", name));
        brandExe(path.join(bin, "izanami.exe"));
        const app = path.join(work, "app");
        for (const file of PROGRAM) {
            const target = path.join(app, file);
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.copyFileSync(path.join(ROOT, file), target);
        }
        const { name, version, main } = pkg;
        fs.writeFileSync(
            path.join(app, "package.json"),
            JSON.stringify({ name, version, main, private: true })
        );
        await createPackage(app, path.join(bin, "resources", "app.asar"));
    } finally {
        fs.rmSync(work, { recursive: true, force: true });
    }
}

function findMakensis() {
    const candidates = [
        process.env.MAKENSIS,
        ...(process.env.PATH || "").split(path.delimiter).map((d) => d && path.join(d, "makensis.exe")),
        ...[process.env["ProgramFiles(x86)"], process.env.ProgramFiles].map(
            (d) => d && path.join(d, "NSIS", "makensis.exe")
        ),
    ];

    if (fs.existsSync(NSIS_CACHE)) {
        for (const dir of fs
            .readdirSync(NSIS_CACHE)
            .filter((n) => /^nsis-\d/.test(n))
            .sort()
            .reverse()) {
            const base = path.join(NSIS_CACHE, dir);
            for (const sub of ["", ...fs.readdirSync(base)])
                candidates.push(path.join(base, sub, "makensis.exe"));
        }
    }
    const found = candidates.find((p) => p && fs.existsSync(p));
    if (!found)
        throw new Error(
            "makensis.exe não encontrado. Instale o NSIS 3 ou aponte a variável MAKENSIS para ele."
        );
    return found;
}

function filesByDir(dir = "", out = new Map()) {
    for (const entry of fs.readdirSync(path.join(STAGE, dir), { withFileTypes: true })) {
        if (!dir && entry.name === USER_DATA) continue;
        if (entry.isDirectory()) filesByDir(path.join(dir, entry.name), out);
        else out.set(dir, [...(out.get(dir) || []), entry.name]);
    }
    return out;
}

function nsisLists() {
    const install = [];
    const remove = [];
    const dirs = new Set();
    for (const [dir, names] of filesByDir()) {
        install.push(`SetOutPath "${path.join("$INSTDIR", dir)}"`);
        for (const name of names) {
            install.push(`File "${path.join(STAGE, dir, name)}"`);
            remove.push(`Delete "${path.join("$INSTDIR", dir, name)}"`);
        }
        for (let d = dir; d && d !== "."; d = path.dirname(d)) dirs.add(d);
    }

    const depth = (d) => d.split(path.sep).length;
    for (const dir of [...dirs].sort((a, b) => depth(b) - depth(a)))
        remove.push(`RMDir "${path.join("$INSTDIR", dir)}"`);
    return { install, remove };
}

function buildSetup() {
    const work = fs.mkdtempSync(path.join(DIST, "obra-"));
    try {
        const lists = nsisLists();
        const writeList = (name, lines) => {
            const file = path.join(work, name);
            fs.writeFileSync(file, `\uFEFF${lines.join("\r\n")}\r\n`);
            return file;
        };
        const target = path.join(work, SETUP);
        const defines = {
            VERSION: pkg.version,
            ICONE: ICON,
            LATERAL: path.join(ROOT, "installer", "lateral.bmp"),
            OUTFILE: target,
            LISTA_INSTALAR: writeList("instalar.nsh", lists.install),
            LISTA_REMOVER: writeList("remover.nsh", lists.remove),
        };
        const args = [
            "/V2",
            "/WX",
            ...Object.entries(defines).map(([k, v]) => `/D${k}=${v}`),
            path.join(ROOT, "installer", "izanami.nsi"),
        ];
        const res = spawnSync(findMakensis(), args, { encoding: "utf8", windowsHide: true });
        if (res.error) throw res.error;
        if (res.status !== 0)
            throw new Error(`NSIS falhou (código ${res.status}).\n${res.stdout}${res.stderr}`);
        fs.renameSync(target, path.join(DIST, SETUP));
    } finally {
        fs.rmSync(work, { recursive: true, force: true });
    }
}

const README = `izanami ${pkg.version}

Execute ${SETUP} com dois cliques e siga o assistente.
Não precisa de administrador nem de outro programa instalado.

O instalador não tem assinatura digital. Confira a origem antes de executá-lo.

SHA256SUMS.txt serve para conferir se o arquivo chegou inteiro.
`;

function writeNotes() {
    const readme = Buffer.from(`\uFEFF${README.replace(/\n/g, "\r\n")}`);
    fs.writeFileSync(path.join(DIST, "LEIA-ME.txt"), readme);
    const sum = (data) => crypto.createHash("sha256").update(data).digest("hex");
    const lines = [
        [SETUP, fs.readFileSync(path.join(DIST, SETUP))],
        ["LEIA-ME.txt", readme],
    ].map(([name, data]) => `${sum(data)}  ${name}`);
    fs.writeFileSync(path.join(DIST, "SHA256SUMS.txt"), lines.join("\r\n") + "\r\n");
}

async function main() {
    fs.mkdirSync(DIST, { recursive: true });
    STAGE = fs.mkdtempSync(path.join(DIST, "stage-"));
    try {
        await buildFolder();

        if (!process.argv.includes("--pasta")) {
            buildSetup();
            writeNotes();
            console.log(
                `instalador: ${path.join(DIST, SETUP)} (${(fs.statSync(path.join(DIST, SETUP)).size / 1048576).toFixed(1)} MB)`
            );
        }
        const target = path.join(DIST, "izanami");
        if (fs.existsSync(target)) {
            for (const item of ["izanami.exe", "app"])
                fs.cpSync(path.join(STAGE, item), path.join(target, item), { recursive: true });
        } else fs.renameSync(STAGE, target);
        console.log("programa:", target);
    } finally {
        fs.rmSync(STAGE, { recursive: true, force: true });
    }
}
main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
