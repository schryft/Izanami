"use strict";

const { barsOf } = require("../web/runtime");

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

function collapseCss(layout) {
    const bars = barsOf(layout).join(", ");
    if (!bars) return "";
    const folded = "#app-mount[data-iz-folded]";
    const rules = [
        `${folded} :is(${bars}) {
            flex: none !important; overflow: hidden !important;
            width: 0 !important; min-width: 0 !important; max-width: none !important;
            margin: 0 !important; padding: 0 !important; border: 0 !important;
            background: none !important; box-shadow: none !important;
        }
        ${folded} :is(${bars}) > * { visibility: hidden !important; }`,
    ];
    if (layout.hideServers || layout.hideChats)
        rules.push(`${folded} [class*="content_"] > [class*="sidebar_"] {
            width: auto !important; min-width: 0 !important; background: none !important;
        }`);
    if (layout.hideChats)
        rules.push(`${folded} [class*="sidebar_"] > :is([class*="panels_"], [class*="sidebarResizeHandle_"]),
        ${folded} [class*="content_"] > [class*="sidebar_"]::after { visibility: hidden !important; }
        ${folded} [class*="content_"] > [class*="page_"] { border-inline-start: 0 !important; }`);
    if (layout.hideFriends)
        rules.push(
            `${folded} [class*="peopleColumn_"] ~ [class*="nowPlayingColumn_"] { margin-inline-start: auto !important; }`
        );
    if (layout.hideOnline)
        rules.push(`${folded} [class*="container_"]:has(> [class*="membersWrap_"]) {
            flex: none !important; width: 0 !important; min-width: 0 !important;
            border: 0 !important; background: none !important; overflow: hidden !important;
        }`);
    return rules.join("\n");
}

module.exports = { profileCss, collapseCss };
