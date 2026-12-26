"use strict";

const fs = require("node:fs");
const path = require("node:path");
const paths = require("../core/paths");
const assets = require("../core/assets");

const ORIGIN = "izanami://app";

const MIME = {
    ...assets.MIME,
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
};

const CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
].join("; ");
const CSP_MEDIA = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

const reply = (status, body = "", type = "text/plain; charset=utf-8", csp = CSP) => ({
    status,
    body,
    headers: {
        "Content-Type": type,
        "Cache-Control": csp === CSP_MEDIA ? "max-age=31536000, immutable" : "no-store",
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
    },
});

function fileFor(rel) {
    if (rel === "/") return path.join(paths.WEB_DIR, "index.html");
    if (rel === "/preview-base.css") return path.join(paths.DATA_DIR, "preview-base.css");

    if (rel.startsWith("/avatars/")) return path.join(paths.WEB_DIR, "img", "avatar.svg");
    if (rel.startsWith("/builtin-icons/"))
        return paths.resolveInside(paths.BUILTIN_ICONS_DIR, rel.slice("/builtin-icons/".length));
    if (rel.startsWith("/media/")) return assets.resolveAsset("assets/" + rel.slice("/media/".length));
    return paths.resolveInside(paths.WEB_DIR, rel.slice(1));
}

async function streamVideo(file, type, range) {
    const { size } = await fs.promises.stat(file);
    const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match ? (match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))) : 0;
    const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start > end || (range && !match))
        return { ...reply(416), headers: { "Content-Range": "bytes */" + size } };
    const body = require("node:stream").Readable.toWeb(fs.createReadStream(file, { start, end }));
    const response = reply(range ? 206 : 200, body, type, CSP_MEDIA);
    response.headers["Accept-Ranges"] = "bytes";
    response.headers["Content-Length"] = String(end - start + 1);
    if (range) response.headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    return response;
}
async function abrir(url, range) {
    let rel;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== "izanami:" || parsed.host !== "app" || parsed.username || parsed.password)
            return reply(403);
        rel = decodeURIComponent(parsed.pathname);
        if (/[\\:\x00]/.test(rel) || rel.split("/").includes("..")) return reply(400);
    } catch {
        return reply(400);
    }
    const file = fileFor(rel);
    if (!file) return reply(400);
    try {
        const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
        if (type.startsWith("video/")) return await streamVideo(file, type, range);
        return reply(
            200,
            await fs.promises.readFile(file),
            type,
            rel.startsWith("/media/") ? CSP_MEDIA : CSP
        );
    } catch {
        return reply(404);
    }
}

module.exports = { ORIGIN, abrir };
