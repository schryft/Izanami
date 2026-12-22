"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { ASSETS_DIR, BUILTIN_ICONS_DIR, DATA_DIR, DEFAULT_WALLPAPER, resolveInside } = require("./paths");
const { listDir } = require("./files");

const { download } = require("./download");
const MB = 1024 * 1024;

const MIME = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".avif": "image/avif",
};

const KINDS = {
    fonts: { exts: [".woff2", ".woff", ".ttf", ".otf"], maxBytes: 20 * MB },
    icons: { exts: [".svg", ".png", ".webp"], maxBytes: 2 * MB },
    covers: { exts: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".mp4", ".webm"], maxBytes: 96 * MB },
};

function resolveAsset(rel) {
    if (rel === DEFAULT_WALLPAPER) return path.join(DATA_DIR, "wallpaper.jpg");
    const match = typeof rel === "string" && /^assets\/(fonts|icons|covers)\/[\w.-]+$/.exec(rel);
    if (!match || !KINDS[match[1]].exts.includes(path.extname(rel).toLowerCase())) return null;
    const file = resolveInside(ASSETS_DIR, rel.slice("assets/".length));
    try {
        if (!file || [ASSETS_DIR, path.dirname(file), file].some((p) => fs.lstatSync(p).isSymbolicLink()))
            return null;
        return file;
    } catch {
        return null;
    }
}

const dataUris = new Map();
const MAX_CACHE = 64 * MB;
let cachedBytes = 0;

function assetDataUri(rel) {
    const abs = resolveAsset(rel);
    if (!abs) return null;
    let uri = dataUris.get(abs);
    if (uri) {
        dataUris.delete(abs);
        cachedBytes -= uri.length;
    } else {
        try {
            const stat = fs.statSync(abs);
            if (!stat.isFile() || stat.size > KINDS[rel.split("/")[1]].maxBytes) return null;
            const mime = MIME[path.extname(abs).toLowerCase()] || "application/octet-stream";
            uri = `data:${mime};base64,${fs.readFileSync(abs, "base64")}`;
        } catch {
            return null;
        }
    }
    dataUris.set(abs, uri);
    cachedBytes += uri.length;
    while (cachedBytes > MAX_CACHE || dataUris.size > 40) {
        const key = dataUris.keys().next().value;
        cachedBytes -= dataUris.get(key).length;
        dataUris.delete(key);
    }
    return uri;
}

function saveAsset(kind, originalName, data) {
    const fail = (error) => ({ ok: false, error });
    if (!Object.hasOwn(KINDS, kind)) return fail(`Tipo inválido: ${kind}`);
    const spec = KINDS[kind];
    const ext = path.extname(String(originalName || "")).toLowerCase();
    if (!spec.exts.includes(ext))
        return fail(`Extensão não suportada: ${ext || "(nenhuma)"}. Aceitas: ${spec.exts.join(", ")}`);

    const payload = typeof data === "string" ? data.slice(data.indexOf(",") + 1) : "";
    if (payload.length > 4 * Math.ceil(spec.maxBytes / 3)) return fail("Arquivo grande demais.");
    if (!/^[A-Za-z0-9+/=\s]*$/.test(payload)) return fail("Base64 inválido.");
    const buf =
        data instanceof Uint8Array
            ? Buffer.from(data.buffer, data.byteOffset, data.byteLength)
            : Buffer.from(payload, "base64");
    if (!buf.length) return fail("Arquivo vazio.");
    if (buf.length > spec.maxBytes)
        return fail(
            `Arquivo grande demais (${(buf.length / MB).toFixed(1)} MB). Limite: ${spec.maxBytes / MB} MB.`
        );

    if (kind === "covers" && ![".mp4", ".webm", ".gif"].includes(ext) && buf.length > 25 * MB)
        return fail("O limite para imagens estáticas é 25 MB.");
    if (!matchesFormat(ext, buf)) return fail("O conteúdo não corresponde ao tipo de arquivo.");
    return store(kind, ext, buf);
}

function matchesFormat(ext, buf) {
    const signature = buf.toString("latin1", 0, 4);
    if (ext === ".svg") return /<svg[\s>]/i.test(buf.toString("utf8", 0, 4096));
    if (ext === ".ttf") return signature === "true" || signature === "\x00\x01\x00\x00";
    const fonts = { ".woff": "wOFF", ".woff2": "wOF2", ".otf": "OTTO" };
    if (fonts[ext]) return fonts[ext] === signature;
    return buf.length > 12 && sniffImage(buf) === (ext === ".jpeg" ? ".jpg" : ext);
}

function store(kind, ext, buf) {
    const fileName = crypto.randomUUID() + ext;
    const dir = path.join(ASSETS_DIR, kind);
    fs.mkdirSync(dir, { recursive: true });
    if ([ASSETS_DIR, dir].some((p) => fs.lstatSync(p).isSymbolicLink()))
        return { ok: false, error: "Pasta de arquivos inválida." };
    fs.writeFileSync(path.join(dir, fileName), buf, { flag: "wx" });
    return { ok: true, path: `assets/${kind}/${fileName}`, size: buf.length };
}

function sniffImage(buf) {
    const ascii = (from, to) => buf.toString("latin1", from, to);
    if (buf.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return ".png";
    if (buf.readUInt16BE(0) === 0xffd8 && buf[2] === 0xff) return ".jpg";
    if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) return ".gif";
    if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return ".webp";
    if (ascii(4, 12) === "ftypavif") return ".avif";
    if (ascii(4, 8) === "ftyp" && /^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)/.test(ascii(8, 12))) return ".mp4";
    if (buf.readUInt32BE(0) === 0x1a45dfa3 && ascii(4, 128).includes("webm")) return ".webm";
    return null;
}

async function saveRemoteImage(url, allowVideo = false) {
    const fail = (error) => ({ ok: false, error });
    let buf;
    try {
        buf = await download(url, allowVideo ? KINDS.covers.maxBytes : 25 * MB);
    } catch {
        return fail("Use um link HTTPS público acessível por IPv4. Confira o endereço e a conexão.");
    }
    if (!buf) return fail("Resposta inválida ou arquivo acima do limite permitido.");
    const ext = buf.length > 12 ? sniffImage(buf) : null;
    if (!ext) return fail("Use o link direto de uma imagem, GIF, MP4 ou WebM.");
    if (!allowVideo && MIME[ext].startsWith("video/"))
        return fail("Vídeos são aceitos apenas no fundo geral.");
    if (![".mp4", ".webm", ".gif"].includes(ext) && buf.length > 25 * MB)
        return fail("O limite para imagens estáticas é 25 MB.");
    return store("covers", ext, buf);
}

const builtinIcons = new Map();

function readBuiltinIcon(name) {
    if (!builtinIcons.size) {
        for (const file of listDir(BUILTIN_ICONS_DIR).filter((f) => f.endsWith(".svg"))) {
            builtinIcons.set(
                path.parse(file).name,
                fs.readFileSync(path.join(BUILTIN_ICONS_DIR, file), "utf8")
            );
        }
    }
    return builtinIcons.get(name) || null;
}

module.exports = { resolveAsset, MIME, assetDataUri, saveAsset, saveRemoteImage, readBuiltinIcon };
