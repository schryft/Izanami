"use strict";

const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { execFile, spawn } = require("node:child_process");

const KEPT_SWITCHES = ["--start-minimized", "--start-inactive"];

function run(cmd, args, timeout) {
    return new Promise((resolve) => {
        execFile(cmd, args, { windowsHide: true, timeout }, (err, stdout) =>
            resolve({ ok: !err, stdout: String(stdout || "") })
        );
    });
}

async function isRunning(discord) {
    if (!discord.found) return false;
    const { stdout } = await run("tasklist", ["/FI", `IMAGENAME eq ${discord.exeName}`, "/NH"], 4000);
    return stdout.toLowerCase().includes(discord.exeName.toLowerCase());
}

function startedAt({ lock }) {
    try {
        return fs.statSync(lock).mtimeMs;
    } catch {
        return 0;
    }
}

function readCommandLines(text) {
    const main = text
        .split(/\r?\n/)
        .filter((line) => line.trim() && !/\s--type=/.test(line))
        .join(" ");
    if (!main) return null;
    const link = /\s--url\s+--\s+"?(discord:\/\/[^\s"]+)/i.exec(main);
    return {
        port: Number(/\s--remote-debugging-port=(\d+)/.exec(main)?.[1] ?? 0),
        args: [
            ...KEPT_SWITCHES.filter((name) => main.includes(name)),
            ...(link ? ["--url", "--", link[1]] : []),
        ],
    };
}

async function inspect({ exeName }) {
    const query = `Get-CimInstance Win32_Process -Filter "Name='${exeName}'" | ForEach-Object CommandLine`;
    const { ok, stdout } = await run(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", query],
        15000
    );
    return ok ? readCommandLines(stdout) : { port: 0, args: [] };
}

async function close(discord) {
    await run("taskkill", ["/IM", discord.exeName, "/F"], 8000);
    for (let tries = 0; tries < 20; tries++) {
        if (!(await isRunning(discord))) return true;
        await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return false;
}

function freePort(port) {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once("error", () => resolve(port ? freePort(0) : 0));
        server.listen(port, "127.0.0.1", () => {
            const free = server.address().port;
            server.close(() => resolve(free));
        });
    });
}

function launch(discord, port, args = []) {
    return new Promise((resolve) => {
        const child = spawn(
            discord.exe,
            ["--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${port}`, ...args],
            { cwd: path.dirname(discord.exe), detached: true, stdio: "ignore" }
        );
        child.once("error", () => resolve({ ok: false, error: "Não foi possível abrir o Discord." }));
        child.once("spawn", () => {
            child.unref();
            resolve({ ok: true });
        });
    });
}

module.exports = { isRunning, startedAt, inspect, close, freePort, launch };
