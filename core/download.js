"use strict";

const dns = require("node:dns");
const https = require("node:https");
const { BlockList, isIP } = require("node:net");

const reserved = new BlockList();
for (const [ip, prefix] of [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
])
    reserved.addSubnet(ip, prefix);

function publicAddress(ip) {
    return isIP(ip) === 4 && !reserved.check(ip);
}

function destination(value) {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, "");
    if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        !host.includes(".") ||
        host.endsWith(".local") ||
        host.endsWith(".localhost") ||
        host.startsWith("[") ||
        (isIP(host) && !publicAddress(host))
    ) {
        throw new Error("Destino não permitido.");
    }
    return url;
}

function lookup(host, options, done) {
    dns.lookup(host, { family: 4 }, (err, ip) => {
        if (err || !publicAddress(ip)) return done(new Error("Destino indisponível."));
        done(null, ip, 4);
    });
}

async function download(value, limit) {
    const signal = AbortSignal.timeout(90000);
    let url = destination(value);
    for (let hop = 0; hop <= 3; hop++) {
        const res = await new Promise((resolve, reject) => {
            https.get(url, { agent: false, signal, family: 4, lookup }, resolve).on("error", reject);
        });
        try {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                url = destination(new URL(res.headers.location, url));
                continue;
            }
            if (res.statusCode !== 200 || Number(res.headers["content-length"]) > limit) return null;
            let total = 0;
            const chunks = [];
            for await (const chunk of res) {
                total += chunk.length;
                if (total > limit) return null;
                chunks.push(chunk);
            }
            return Buffer.concat(chunks, total);
        } finally {
            res.destroy();
        }
    }
    return null;
}

module.exports = { download, destination, publicAddress };
