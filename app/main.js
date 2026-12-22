"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, dialog, ipcMain, Menu, protocol, session } = require("electron");

const LIVE_CHECK_MS = 4000;

function chooseUserDir() {
    if (process.env.IZANAMI_DADOS) return path.resolve(process.env.IZANAMI_DADOS);
    const home = app.isPackaged
        ? path.resolve(path.dirname(process.execPath), "..")
        : path.join(__dirname, "..");
    const dir = path.join(home, "dados");
    try {
        fs.mkdirSync(dir, { recursive: true });
        fs.accessSync(dir, fs.constants.W_OK);
        return dir;
    } catch {
        return path.join(app.getPath("appData"), "izanami");
    }
}

const userDir = chooseUserDir();
process.env.IZANAMI_DADOS = userDir;
const instance = require("node:crypto")
    .createHash("sha256")
    .update(userDir.toLowerCase())
    .digest("hex")
    .slice(0, 16);
const runtime = path.join(process.env.LOCALAPPDATA || app.getPath("appData"), "izanami", "Runtime", instance);
fs.mkdirSync(runtime, { recursive: true });
app.setPath("userData", runtime);
app.setPath("sessionData", runtime);

protocol.registerSchemesAsPrivileged([
    { scheme: "izanami", privileges: { standard: true, secure: true, stream: true } },
]);

let win = null;

function createWindow() {
    win = new BrowserWindow({
        width: 1440,
        height: 860,
        minWidth: 1040,
        minHeight: 640,
        title: "izanami",
        icon: path.join(__dirname, "..", "web", "img", "izanami.ico"),
        backgroundColor: "#000000",
        show: false,
        titleBarStyle: "hidden",
        titleBarOverlay: { color: "#000000", symbolColor: "#ffffff", height: 40 },
        webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            webviewTag: false,
            preload: path.join(__dirname, "preload.js"),
        },
    });
    win.once("ready-to-show", () => win.show());
    win.on("closed", () => {
        win = null;
    });

    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event) => event.preventDefault());
    win.loadURL("izanami://app/");
}

async function saveAs(defaultPath, extension, content) {
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
        defaultPath: path.join(app.getPath("documents"), defaultPath),
        filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
    });
    if (canceled || !filePath) return null;
    await fs.promises.writeFile(filePath, content, "utf8");
    return true;
}

function answerRequests({ Aviso, acoes }, origin) {
    const actions = {
        ...acoes,
        salvarCss: () => saveAs("izanami.theme.css", "css", acoes.css()),
        compartilhar: () => saveAs("izanami-tema.json", "json", acoes.compartilhar()),
        exportar: () => saveAs("izanami-config.json", "json", acoes.exportar()),
    };
    ipcMain.handle("izanami", async (event, name, data) => {
        const frame = event.senderFrame;
        if (!frame || frame !== win?.webContents.mainFrame || frame.url !== `${origin}/`)
            return { ok: false, erro: "Pedido recusado." };
        if (typeof name !== "string" || !Object.hasOwn(actions, name))
            return { ok: false, erro: "Pedido desconhecido." };
        try {
            return { ok: true, valor: await actions[name](data ?? {}) };
        } catch (err) {
            if (err instanceof Aviso) return { ok: false, erro: err.message };
            return { ok: false, erro: "A operação falhou. Verifique o espaço e as permissões da pasta." };
        }
    });
}

function watchDiscord({ ensureLive }) {
    const check = async () => {
        await ensureLive().catch(() => {});
        setTimeout(check, LIVE_CHECK_MS);
    };
    check();
}

function start() {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_, permission, done) =>
        done(permission === "clipboard-sanitized-write")
    );

    const { ORIGIN, abrir } = require("./paginas");
    protocol.handle("izanami", async ({ url, headers: requestHeaders }) => {
        const { status, body, headers } = await abrir(url, requestHeaders.get("range"));
        return new Response(body, { status, headers });
    });

    require("../core/migrar").migrar();
    const estudio = require("../core/estudio");
    answerRequests(estudio, ORIGIN);
    watchDiscord(estudio);
    createWindow();
}

if (app.requestSingleInstanceLock()) {
    app.on("second-instance", () => {
        if (!win) return;
        if (win.isMinimized()) win.restore();
        win.focus();
    });
    app.on("window-all-closed", () => app.quit());
    app.whenReady()
        .then(start)
        .catch(() => {
            dialog.showErrorBox(
                "izanami",
                "Não foi possível abrir o programa. Verifique a instalação e a pasta de dados."
            );
            app.exit(1);
        });
} else {
    app.quit();
}
