"use strict";

const BARS = {
    hideServers: '[class*="sidebar_"] > [class*="guilds_"]',
    hideChats: '[class*="sidebar_"] > [class*="sidebarList_"]',
    hideFriends: '[class*="peopleColumn_"]',
    hideOnline: ':is([class*="nowPlayingColumn_"], [class*="membersWrap_"])',
};

const barsOf = (layout) => Object.keys(BARS).flatMap((key) => (layout[key] ? BARS[key] : []));

function mountTheme({ foldable, video }) {
    const root = document.querySelector("#app-mount");
    if (!root) return false;
    const previous = window.__izanamiTheme;
    let open = foldable && previous?.root === root && previous.open === true;
    previous?.dispose();

    const events = new AbortController();
    let player;

    const listen = (target, type, handler) =>
        target.addEventListener(type, handler, { capture: true, passive: true, signal: events.signal });

    if (foldable) {
        root.toggleAttribute("data-iz-folded", !open);
        listen(window, "dblclick", () => {
            open = !open;
            root.toggleAttribute("data-iz-folded", !open);
        });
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
        listen(document, "visibilitychange", playback);
        playback();
    }

    window.__izanamiTheme = {
        root,
        get open() {
            return open;
        },
        intact: () => root.isConnected && (!player || player.isConnected),
        dispose() {
            events.abort();
            root.removeAttribute("data-iz-folded");
            if (player) {
                player.pause();
                player.removeAttribute("src");
                player.load();
                player.remove();
                if (video.startsWith("blob:")) URL.revokeObjectURL(video);
            }
            delete window.__izanamiTheme;
        },
    };
    return true;
}

if (typeof module !== "undefined") module.exports = { barsOf, mountTheme };
