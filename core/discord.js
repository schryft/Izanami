"use strict";

const { execFile, spawn } = require("node:child_process");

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

function kill(discord) {
    return run("taskkill", ["/IM", discord.exeName, "/F"], 8000);
}

function launch(discord, port) {
    return new Promise((resolve) => {
        const child = spawn(
            discord.exe,
            ["--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${port}`],
            { detached: true, stdio: "ignore" }
        );
        child.once("error", () => resolve({ ok: false, error: "Não foi possível abrir o Discord." }));
        child.once("spawn", () => {
            child.unref();
            resolve({ ok: true, pid: child.pid });
        });
    });
}

module.exports = { isRunning, kill, launch };
