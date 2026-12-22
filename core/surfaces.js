"use strict";

function readable(background, preferred) {
    const light = (hex) => {
        const rgb = hex.length <= 5 ? [...hex.slice(1, 4)].map((x) => x + x) : hex.slice(1, 7).match(/../g);
        return rgb.reduce((sum, x, i) => {
            const n = parseInt(x, 16) / 255;
            return (
                sum + [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
            );
        }, 0);
    };
    const a = light(background) + 0.05,
        b = light(preferred) + 0.05;
    return Math.max(a / b, b / a) >= 4.5 ? preferred : a > 0.229 ? "#000000" : "#ffffff";
}

function profileCss({ colors: c, profile }, banner) {
    const root =
        ':is(.user-profile-popout, .user-profile-modal, .user-profile-modal-v2, .user-profile-sidebar, [class*="userProfileOuter_"])';
    const own = profile.userId
        ? root + ':has(img[src*="/avatars/' + profile.userId + '/"])'
        : ':is([class*="accountPopout_"], [class*="editingPanelEnabled_"]) ' + root;
    const fill = '[class*="banner_"] > [class*="fill_"], [class*="banner_"]:not(:has([class*="banner_"]))';
    const friend =
        '#app-mount [class*="addFriend_"]:is([role="tab"], [role="button"], button, [class*="item_"])';
    const contrast = readable(c.accent, c.accentText);
    const friendBg = /^#(?:fff|ffffff|ffffffff)$/i.test(c.accent) ? c.surface : c.accent;
    const friendFg = readable(friendBg, friendBg === c.surface ? c.textStrong : c.accentText);
    const rules = [
        `${root} {
            --profile-gradient-primary-color: ${c.surface} !important;
            --profile-gradient-secondary-color: ${c.sidebar} !important;
            --profile-body-background-color: ${c.chat} !important;
            --profile-body-background-hover: ${c.input} !important;
            --background-base-lowest: ${c.frame} !important;
            --background-base-lower: ${c.sidebar} !important;
            --background-base-low: ${c.chat} !important;
            --background-surface-high: ${c.surface} !important;
            --background-surface-higher: ${c.input} !important;
            --background-surface-highest: ${c.floating} !important;
            --text-default: ${c.text} !important;
            --text-strong: ${c.textStrong} !important;
            --text-muted: ${c.textMuted} !important;
            --text-subtle: ${c.textSubtle} !important;
            --text-link: ${c.link} !important;
            --border-subtle: ${c.border} !important;
            --control-primary-background-default: ${c.accent} !important;
            --control-primary-text-default: ${contrast} !important;
            background: ${c.surface} !important;
            color: ${c.text} !important;
            border-color: ${c.border} !important;
        }
        ${root} > [class*="inner_"], ${root} [class*="profile_"] {
            background: ${c.chat} !important; color: ${c.text} !important;
        }
        ${root} :is([class*="section_"], [class*="widget_"], [class*="overlayBackground_"]) {
            background-color: ${c.surface} !important; border-color: ${c.border} !important;
        }
        ${root} :is([class*="editProfileButton_"] button, button[class*="primary_"]) {
            background: ${c.accent} !important; color: ${contrast} !important;
        }
        ${friend} {
            background: ${friendBg} !important;
            color: ${friendFg} !important;
            --text-default: ${friendFg} !important; --text-strong: ${friendFg} !important;
        }
        ${friend} * { color: ${friendFg} !important; -webkit-text-fill-color: ${friendFg} !important; }
        ${friend}:hover { box-shadow: inset 0 0 0 2px ${friendFg} !important; }`,
    ];
    if (banner) {
        const previous = profile.userId ? ', [style*="/banners/' + profile.userId + '/"]' : "";
        rules.push(`${own} :is(${fill})${previous} {
            background: ${c.frame} url(${banner}) center / cover no-repeat !important;
            opacity: 1 !important;
        }`);
        if (profile.userId)
            rules.push(`img[src*="/banners/${profile.userId}/"] { content: url(${banner}) !important; }`);
    }
    return rules.join("\n");
}

function collapseCss(layout, colors) {
    if (!layout.hideServers && !layout.hideChats && !layout.hideFriends && !layout.hideOnline) return "";
    const base = '#app-mount [class*="base_"]:has(> [class*="content_"] > [class*="sidebar_"])';
    const side = base + ' > [class*="content_"] > [class*="sidebar_"]';
    const rules = [
        `
        #app-mount [data-iz-folded] {
            box-sizing:border-box !important;
            padding-inline:0 !important; margin-inline:0 !important;
            flex:0 0 16px !important; min-width:16px !important;
            width:16px !important; max-width:16px !important;
            background:transparent !important; border:0 !important;
            backdrop-filter:none !important; box-shadow:none !important;
            overflow:hidden !important; pointer-events:none !important;
        }
        #app-mount [data-iz-folded] > *, #app-mount [data-iz-folded]::before,
        #app-mount [data-iz-folded]::after { visibility:hidden !important; }
        #app-mount button.izanami-arrow {
            display:grid; place-items:center; position:fixed; z-index:9;
            transform:translate(-50%,-50%); width:16px; height:52px;
            background:transparent; border:0; padding:0; cursor:pointer;
            color:${colors.textStrong}; opacity:.82; outline-offset:-2px;
        }
        #app-mount .izanami-arrow::before {
            content:""; display:block; width:7px; height:32px; background:currentColor;
            clip-path:polygon(0 0, 30% 0, 100% 50%, 30% 100%, 0 100%, 68% 50%);
        }
        #app-mount .izanami-arrow[data-direction="left"]::before { transform:scaleX(-1); }
        #app-mount .izanami-arrow:is(:hover,:focus-visible) { opacity:1; filter:drop-shadow(0 0 2px currentColor); }
    `,
    ];
    if (layout.hideServers || layout.hideChats) {
        rules.push(`${base}:has([data-iz-folded]) {
            --iz-servers:var(--custom-guild-list-width,72px);
            --iz-chats:calc(var(--custom-guild-sidebar-width,320px) - var(--custom-guild-list-width,72px));
            grid-template-columns:[start] var(--iz-servers) [guildsEnd] var(--iz-chats) [channelsEnd] minmax(0,1fr) [end] !important;
        }
        ${side}:has(> [data-iz-folded]) {
            width:calc(var(--iz-servers) + var(--iz-chats)) !important; min-width:0 !important;
            background:transparent !important;
        }`);
    }
    if (layout.hideServers)
        rules.push(`${base}:has([class*="guilds_"][data-iz-folded]) { --iz-servers: 16px; }`);
    if (layout.hideChats)
        rules.push(`${base}:has([class*="sidebarList_"][data-iz-folded]) { --iz-chats: 16px; }
        ${side}:has(> [class*="sidebarList_"][data-iz-folded]) > :is([class*="panels_"],[class*="sidebarResizeHandle_"]) { visibility:hidden !important; }`);
    if (layout.hideOnline)
        rules.push(
            '#app-mount [class*="membersWrap_"][data-iz-folded], #app-mount [class*="nowPlayingColumn_"][data-iz-folded] {margin-left:auto !important;}'
        );
    if (layout.hideFriends)
        rules.push(
            '#app-mount [class*="peopleColumn_"][data-iz-folded] ~ [class*="nowPlayingColumn_"] {margin-left:auto !important;}'
        );
    return rules.join("\n");
}

module.exports = { profileCss, collapseCss };
