"use strict";

const { createHash } = require("node:crypto");
const { mountTheme } = require("../web/runtime");
const { resolveAsset } = require("./assets");
const { isVideo } = require("./config");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
let lastCss, lastRevision, lastOptions;
function revisionOf(css, options) {
    if (lastCss !== css || lastOptions !== options) {
        lastRevision = createHash("sha256")
            .update(css)
            .update(JSON.stringify([options?.layout, options?.video]))
            .digest("hex");
        lastCss = css;
        lastOptions = options;
    }
    return lastRevision;
}

const DEFAULT_PORT = 9222;
const STYLE_ID = "izanami-live-style";
const OLD_STYLE_ID = "vitral-live-style";

async function listPages(port) {
    try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
            signal: AbortSignal.timeout(1200),
            redirect: "error",
        });
        const targets = res.ok ? await res.json() : [];
        return Array.isArray(targets) ? targets.filter((t) => t.type === "page") : [];
    } catch {
        return [];
    }
}

function isDiscordPage(target, port) {
    try {
        const page = new URL(target.url);
        const socket = new URL(target.webSocketDebuggerUrl);
        return (
            target.type === "page" &&
            ["https://discord.com", "https://ptb.discord.com", "https://canary.discord.com"].includes(
                page.origin
            ) &&
            !page.username &&
            !page.password &&
            socket.origin === "ws://127.0.0.1:" + port &&
            !socket.username &&
            !socket.password &&
            !socket.search &&
            !socket.hash &&
            typeof target.id === "string" &&
            /^[a-z0-9-]+$/i.test(target.id) &&
            socket.pathname === "/devtools/page/" + target.id
        );
    } catch {
        return false;
    }
}

async function discordPages(port) {
    return (await listPages(port)).filter((t) => isDiscordPage(t, port));
}

async function status(port) {
    const pages = await discordPages(port);
    return { port, reachable: pages.length > 0, targets: pages.map((t) => ({ id: t.id })) };
}

function evaluate(wsUrl, expression, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        const finish = (settle, value) => {
            clearTimeout(timer);
            settle(value);
            ws.close();
        };
        const fail = (message) => finish(reject, new Error(message));
        const timer = setTimeout(() => fail("tempo esgotado ao falar com o Discord"), timeoutMs);

        ws.addEventListener("open", () => {
            ws.send(
                JSON.stringify({
                    id: 1,
                    method: "Runtime.evaluate",
                    params: { expression, returnByValue: true },
                })
            );
        });
        ws.addEventListener("message", (ev) => {
            let msg;
            try {
                msg = JSON.parse(ev.data);
            } catch {
                return fail("resposta inesperada na porta de depuração");
            }
            if (msg.id !== 1) return;
            const problem = msg.error?.message || msg.result?.exceptionDetails?.text;
            if (problem) fail(problem);
            else finish(resolve, msg.result?.result?.value);
        });
        ws.addEventListener("error", () => fail("falha na conexão com o Discord"));
        ws.addEventListener("close", () => fail("conexão encerrada pelo Discord"));
    });
}

async function evaluateAll(pages, expression) {
    const settled = await Promise.allSettled(
        pages.map((t) =>
            typeof expression === "function"
                ? expression(t.webSocketDebuggerUrl)
                : evaluate(t.webSocketDebuggerUrl, expression)
        )
    );
    const done = [];
    const errors = [];
    settled.forEach((r, i) => {
        if (r.status === "fulfilled") done.push({ title: "Discord", result: String(r.value) });
        else errors.push(`Discord: ${r.reason.message}`);
    });
    return { done, errors };
}

async function transferVideo(ws, src, key) {
    const file = isVideo(src) && resolveAsset(src);
    if (!file || (await fs.promises.stat(file)).size > 96 * 1024 * 1024)
        throw new Error("Vídeo indisponível.");
    await evaluate(ws, `${key}=[];true`);
    for await (const chunk of fs.createReadStream(file, { highWaterMark: 1536 * 1024 })) {
        await evaluate(ws, `${key}.push(Uint8Array.fromBase64("${chunk.toString("base64")}"))`);
    }
    return `URL.createObjectURL(new Blob(${key},{type:"video/${src.endsWith(".mp4") ? "mp4" : "webm"}"}))`;
}
function applyVisuals(mount, layout, video, css, revision, styleId, previousId) {
    if (!document.querySelector("#app-mount")) throw new Error("Discord indisponível");
    document.getElementById(previousId)?.remove();
    let style = document.getElementById(styleId);
    if (!style) {
        style = document.createElement("style");
        style.id = styleId;
        (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = css;
    mount({ layout, video });
    style.dataset.revision = revision;
    return "ok:" + css.length;
}

async function injectInto(pages, css, options = {}) {
    const revision = revisionOf(css, options);
    const { done, errors } = await evaluateAll(pages, async (ws) => {
        const key = "window[" + JSON.stringify(randomUUID()) + "]";
        const large = css.length > 4 * 1024 * 1024;
        const styles = "window[" + JSON.stringify(randomUUID()) + "]";
        try {
            if (large) {
                await evaluate(ws, `${styles}=[];true`);
                for (let i = 0; i < css.length; i += 2097152)
                    await evaluate(ws, `${styles}.push(${JSON.stringify(css.slice(i, i + 2097152))})`);
            }
            const url = options.video ? await transferVideo(ws, options.video, key) : '""';
            return await evaluate(
                ws,
                `(${applyVisuals.toString()})(${mountTheme.toString()},${JSON.stringify(options.layout || {})},${url},${large ? styles + '.join("")' : JSON.stringify(css)},"${revision}","${STYLE_ID}","${OLD_STYLE_ID}")`
            );
        } finally {
            if (options.video || large) await evaluate(ws, `delete ${key};delete ${styles}`).catch(() => {});
        }
    });
    return { ok: done.length > 0, injected: done, errors };
}

async function injectCss(css, port, options) {
    const pages = await discordPages(port);
    if (!pages.length)
        return { ok: false, injected: [], errors: ["O Discord não está aberto no modo ao vivo."] };
    return injectInto(pages, css, options);
}

async function ensureCss(css, port, options) {
    const pages = await discordPages(port);
    if (!pages.length) return 0;
    const revision = revisionOf(css, options);
    const versions = await Promise.all(
        pages.map((t) =>
            evaluate(
                t.webSocketDebuggerUrl,
                `window.__izanamiTheme?.root?.isConnected ? document.getElementById("${STYLE_ID}")?.dataset.revision : ""`
            ).catch(() => revision)
        )
    );
    const missing = pages.filter((t, i) => versions[i] !== revision);
    return missing.length ? (await injectInto(missing, css, options)).injected.length : 0;
}

async function removeInjection(port) {
    const { done } = await evaluateAll(
        await discordPages(port),
        `(() => {
        window.__izanamiTheme?.dispose();for (const id of ["${STYLE_ID}", "${OLD_STYLE_ID}"]) document.getElementById(id)?.remove();
        return "removido";
    })()`
    );
    return done;
}

module.exports = { isDiscordPage, DEFAULT_PORT, status, injectCss, ensureCss, removeInjection };
