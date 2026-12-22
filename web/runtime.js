"use strict";

function mountTheme(options) {
    const root = document.querySelector("#app-mount");
    const previous = window.__izanamiTheme;
    if (!root) return false;
    const states = previous?.root === root ? previous.states : new Map();
    previous?.dispose();
    const { layout = {}, video } = options;
    const targets = [
        ["hideServers", '[class*="sidebar_"] > [class*="guilds_"]', "Servidores"],
        ["hideChats", '[class*="sidebar_"] > [class*="sidebarList_"]', "Conversas"],
        ["hideFriends", '[class*="peopleColumn_"]', "Adicionados"],
        [
            "hideOnline",
            '[class*="membersWrap_"], [class*="nowPlayingColumn_"], [class*="members_"]:not([class*="membersWrap_"] *)',
            "Online",
        ],
    ];
    const controls = new Map();
    let frame, player;
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(sync);
    };
    const resize = new ResizeObserver(schedule);
    const selectorList = targets
        .filter(([key]) => layout[key])
        .map(([, selector]) => selector)
        .join(",");
    const observer = new MutationObserver((records) => {
        if (frame) return;
        for (const record of records) {
            if (record.type === "attributes" || [...controls.keys()].some((panel) => !panel.isConnected))
                return schedule();
            for (const node of record.addedNodes) {
                if (node.nodeType === 1 && (node.matches(selectorList) || node.querySelector(selectorList)))
                    return schedule();
            }
        }
    });

    function sync() {
        frame = 0;
        const current = new Set();
        for (const [flag, selector, label] of targets) {
            if (!layout[flag]) {
                states.delete(flag);
                continue;
            }
            const panel = [...root.querySelectorAll(selector)].find((node) => node.getClientRects().length);
            if (!panel) continue;
            current.add(panel);
            let button = controls.get(panel);
            if (!button) {
                button = document.createElement("button");
                button.type = "button";
                button.className = "izanami-arrow";
                button.dataset.panel = flag;
                button.addEventListener("click", () => {
                    states.set(flag, !states.get(flag));
                    sync();
                });
                root.append(button);
                controls.set(panel, button);
                resize.observe(panel);
            }
            const expanded = !!states.get(flag);
            panel.toggleAttribute("data-iz-folded", !expanded);
            button.setAttribute("aria-expanded", String(expanded));
            button.setAttribute("aria-label", (expanded ? "Recolher " : "Expandir ") + label);
            button.title = button.getAttribute("aria-label");
            button.dataset.direction = (flag === "hideOnline") !== expanded ? "left" : "right";
        }
        for (const [panel, button] of controls) {
            if (current.has(panel)) continue;
            resize.unobserve(panel);
            button.remove();
            panel.removeAttribute("data-iz-folded");
            controls.delete(panel);
        }
        const items = [...controls].map(([panel, button]) => ({
            button,
            rect: panel.getBoundingClientRect(),
        }));
        if (!items.length) return;
        const top = Math.max(...items.map((i) => i.rect.top));
        const bottom = Math.min(...items.map((i) => i.rect.bottom));
        for (const { button, rect } of items) {
            const edge = button.dataset.panel === "hideOnline" ? rect.left + 8 : rect.right - 8;
            button.style.left = Math.round(edge) + "px";
            button.style.top = Math.round((top + bottom) / 2) + "px";
        }
    }

    if (targets.some(([key]) => layout[key])) {
        sync();
        resize.observe(root);
        observer.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["hidden"],
        });
        window.addEventListener("resize", schedule);
    }

    function playback() {
        if (document.hidden) player.pause();
        else player.play().catch(() => {});
    }

    if (video) {
        player = document.createElement("video");
        player.id = "izanami-background";
        player.loop = player.muted = player.playsInline = true;
        player.disablePictureInPicture = true;
        player.setAttribute("aria-hidden", "true");
        player.src = video;
        root.prepend(player);
        document.addEventListener("visibilitychange", playback);
        playback();
    }
    window.__izanamiTheme = {
        root,
        states,
        dispose() {
            cancelAnimationFrame(frame);
            resize.disconnect();
            observer.disconnect();
            window.removeEventListener("resize", schedule);
            document.removeEventListener("visibilitychange", playback);
            if (player) {
                player.pause();
                player.removeAttribute("src");
                player.load();
                player.remove();
                if (video.startsWith("blob:")) URL.revokeObjectURL(video);
            }
            for (const [panel, button] of controls) {
                panel.removeAttribute("data-iz-folded");
                button.remove();
            }
            delete window.__izanamiTheme;
        },
    };
    return true;
}

if (typeof module !== "undefined") module.exports = { mountTheme };
