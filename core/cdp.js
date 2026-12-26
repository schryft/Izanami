"use strict";

const fs = require("node:fs");
const { createHash, randomUUID } = require("node:crypto");
const { barsOf, mountTheme } = require("../web/runtime");
const { resolveAsset } = require("./assets");
const { isVideo } = require("./config");

const DEFAULT_PORT = 9222;
const STYLE_ID = "izanami-live-style";
const OLD_STYLE_ID = "vitral-live-style";
const DISCORD_ORIGINS = ["https://discord.com", "https://ptb.discord.com", "https://canary.discord.com"];
const REPLY_MS = 10000;
const CSS_SLICE = 2 * 1024 * 1024;
const VIDEO_SLICE = 1536 * 1024;
const VIDEO_LIMIT = 96 * 1024 * 1024;

function packTheme({ css, layout = {}, video = "" }) {
    const foldable = barsOf(layout).length > 0;
    const revision = createHash("sha256")
        .update(css)
        .update(JSON.stringify([foldable, video]))
        .digest("hex");
    return { css, foldable, video, revision };
}

async function listPages(port) {
    try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
            signal: AbortSignal.timeout(1200),
            redirect: "error",
        });
        const targets = res.ok ? await res.json() : [];
        return Array.isArray(targets) ? targets : [];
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
            DISCORD_ORIGINS.includes(page.origin) &&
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

const discordPages = async (port) => (await listPages(port)).filter((target) => isDiscordPage(target, port));

async function status(port) {
    const { length } = await discordPages(port);
    return { reachable: length > 0, windows: length };
}

async function withPage({ webSocketDebuggerUrl }, task) {
    const ws = new WebSocket(webSocketDebuggerUrl);
    let id = 0;
    let settle, lost;

    const request = (send) =>
        new Promise((resolve, reject) => {
            const timer = setTimeout(() => settle("tempo esgotado ao falar com o Discord"), REPLY_MS);
            settle = (problem, value) => {
                clearTimeout(timer);
                settle = null;
                if (problem) reject(new Error(problem));
                else resolve(value);
            };
            if (lost) settle(lost);
            else send?.();
        });
    const drop = () => {
        lost = "conexão encerrada pelo Discord";
        settle?.(lost);
    };
    const evaluate = (expression) =>
        request(() =>
            ws.send(
                JSON.stringify({
                    id: ++id,
                    method: "Runtime.evaluate",
                    params: { expression, returnByValue: true },
                })
            )
        );

    ws.addEventListener("open", () => settle?.());
    ws.addEventListener("error", drop);
    ws.addEventListener("close", drop);
    ws.addEventListener("message", ({ data }) => {
        let reply;
        try {
            reply = JSON.parse(data);
        } catch {
            return settle?.("resposta inesperada na porta de depuração");
        }
        if (reply.id !== id) return;
        settle?.(reply.error?.message || reply.result?.exceptionDetails?.text, reply.result?.result?.value);
    });

    try {
        await request();
        return await task(evaluate);
    } finally {
        ws.close();
    }
}

async function videoSlices(src) {
    const file = isVideo(src) && resolveAsset(src);
    if (!file || (await fs.promises.stat(file)).size > VIDEO_LIMIT) throw new Error("Vídeo indisponível.");
    return fs.createReadStream(file, { highWaterMark: VIDEO_SLICE });
}

function applyVisuals(mount, { css, video }, { foldable, type, revision, styleId, oldStyleId }) {
    if (!document.querySelector("#app-mount")) throw new Error("Discord indisponível");
    document.getElementById(oldStyleId)?.remove();
    let style = document.getElementById(styleId);
    if (!style) {
        style = document.createElement("style");
        style.id = styleId;
        (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = css.join("");
    mount({ foldable, video: type && URL.createObjectURL(new Blob(video, { type })) });
    style.dataset.revision = revision;
    return true;
}

async function place(evaluate, { css, foldable, video, revision }) {
    const box = `window[${JSON.stringify(randomUUID())}]`;
    const options = {
        foldable,
        type: video && (video.endsWith(".mp4") ? "video/mp4" : "video/webm"),
        revision,
        styleId: STYLE_ID,
        oldStyleId: OLD_STYLE_ID,
    };
    const slices = video ? await videoSlices(video) : [];
    await evaluate(`${box} = { css: [], video: [] }; true`);
    try {
        for (let at = 0; at < css.length; at += CSS_SLICE)
            await evaluate(`${box}.css.push(${JSON.stringify(css.slice(at, at + CSS_SLICE))})`);
        for await (const slice of slices)
            await evaluate(`${box}.video.push(Uint8Array.fromBase64("${slice.toString("base64")}"))`);
        return await evaluate(`(${applyVisuals})(${mountTheme}, ${box}, ${JSON.stringify(options)})`);
    } finally {
        await evaluate(`delete ${box}`).catch(() => {});
    }
}

async function onEveryPage(port, task) {
    const pages = await discordPages(port);
    const settled = await Promise.allSettled(pages.map((page) => withPage(page, task)));
    return {
        done: settled.filter(({ status, value }) => status === "fulfilled" && value).length,
        errors: settled.filter(({ reason }) => reason).map(({ reason }) => reason.message),
    };
}

const injectTheme = (theme, port) => onEveryPage(port, (evaluate) => place(evaluate, theme));

const ensureTheme = (theme, port) =>
    onEveryPage(port, async (evaluate) => {
        const current = await evaluate(
            `window.__izanamiTheme?.intact?.() ? document.getElementById("${STYLE_ID}")?.dataset.revision : ""`
        );
        return current !== theme.revision && place(evaluate, theme);
    });

const removeTheme = (port) =>
    onEveryPage(port, (evaluate) =>
        evaluate(`(() => {
            window.__izanamiTheme?.dispose();
            for (const id of ["${STYLE_ID}", "${OLD_STYLE_ID}"]) document.getElementById(id)?.remove();
            return true;
        })()`)
    );

module.exports = { DEFAULT_PORT, packTheme, status, injectTheme, ensureTheme, removeTheme };
