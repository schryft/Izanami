"use strict";

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const layer = $(".profileLayer");
const card = layer.querySelector("section");
const input = $(".placeholder");
const messages = $(".messagesWrapper_izn");
let lastSettings;
let lastView = "chat";

function navigate(view) {
    parent.postMessage({ type: "izanami:navigate", view }, location.origin);
}

function renderView(view) {
    const full = view === "profile";
    layer.hidden = !full && view !== "card";
    if (layer.hidden) lastView = view;
    $(".chat_izn").hidden = lastView !== "chat";
    $(".friends").hidden = lastView !== "friends";
    layer.className = "profileLayer " + (full ? "editingPanelEnabled_izn" : "accountPopout_izn");
    card.className = full ? "user-profile-modal-v2" : "user-profile-popout";
    $(".primary_izn").textContent = full ? "Voltar ao cartão" : "Editar perfil";
}

window.addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent) return;
    if (data?.type === "izanami:view") return renderView(data.view);
    if (data?.type !== "izanami:preview") return;
    document.documentElement.className = "theme-" + data.theme;
    $("#izanami-theme").textContent = data.css;
    const settings = JSON.stringify([data.layout, data.video]);
    if (settings !== lastSettings) {
        window.__izanamiTheme?.dispose();
        mountTheme({ foldable: barsOf(data.layout).length > 0, video: data.video });
        lastSettings = settings;
    }
    for (const img of all("#preview-avatar,.portrait"))
        img.src = "/avatars/" + (data.userId || "0") + "/preview.svg";
});

function interactive(selector, handler) {
    all(selector).forEach((el, index) => {
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.onclick = () => handler(el, index);
        el.onkeydown = (event) => {
            if (["Enter", " "].includes(event.key)) {
                event.preventDefault();
                el.click();
            }
        };
    });
}

function line(name, text, mention = false) {
    const div = document.createElement("div");
    div.className = "messageContent_izn";
    const author = document.createElement("strong");
    author.textContent = name;
    div.append(author, document.createElement("br"));
    if (mention) {
        const tag = document.createElement("span");
        tag.textContent = "@yasuo";
        div.append(tag, " ");
    }
    div.append(text);
    messages.append(div);
    if (messages.children.length > 40) messages.firstElementChild.remove();
    messages.scrollTop = messages.scrollHeight;
}

function send() {
    if (!input.value.trim()) return input.focus();
    line("yasuo", input.value.trim());
    input.value = "";
}

input.onkeydown = (event) => {
    if (event.key === "Enter") send();
};
$('[aria-label="Enviar mensagem"]').onclick = send;
$('[aria-label="Selecionar emoji"]').onclick = () => {
    input.value = (input.value + " :)").slice(0, 320);
    input.focus();
};
interactive(".channel_izn", (el) => {
    navigate("chat");
    all(".channel_izn").forEach((node) => node.classList.toggle("selected", node === el));
    const name = el.querySelector(".cname").textContent;
    $(".title_izn strong").textContent = name;
    input.placeholder = "Conversar em #" + name;
    messages.replaceChildren();
    line("talon", "Você está em #" + name + ".", true);
});
interactive(".guild", (el, index) => {
    if (!index) return navigate("friends");
    all(".guild").forEach((node) => node.classList.toggle("active", node === el));
    $(".server-header span").textContent = ["", "izanami", "Yume", "Zen", "Tori", "Novo servidor"][index];
    $(".channel_izn").click();
});
interactive(".panels_izn .avatar_izn,.user-meta", () => navigate("card"));
interactive(".member_izn", (el) => {
    input.value = "@" + el.querySelector(".mname").textContent + " ";
    input.focus();
});
$(".primary_izn").onclick = () => navigate(card.matches(".user-profile-popout") ? "profile" : "card");
$(".closeCard").onclick = () => navigate(lastView);
layer.onclick = (event) => {
    if (event.target === layer) navigate(lastView);
};
window.onkeydown = (event) => {
    if (event.key === "Escape") navigate(lastView);
};
$(".addFriend_izn").onclick = () => {
    $(".friendList").hidden = true;
    $("form").hidden = false;
    $("form input").focus();
    all(".filter").forEach((b) => b.classList.remove("active"));
};
$("form").onsubmit = (event) => {
    event.preventDefault();
    $("form [role=status]").textContent = "Convite simulado. Nenhum dado enviado.";
};
all(".filter").forEach(
    (button, index) =>
        (button.onclick = () => {
            all(".filter").forEach((b) => b.classList.toggle("active", b === button));
            $(".friendList").hidden = false;
            $("form").hidden = true;
            $(".friendList button:last-child").hidden = !index;
        })
);
all(".friendList button,.nowPlayingColumn_izn button").forEach(
    (button) =>
        (button.onclick = () => {
            navigate("chat");
            $(".title_izn strong").textContent = button.textContent.split(" ")[0];
            input.placeholder = "Mensagem local para " + $(".title_izn strong").textContent;
            messages.replaceChildren();
        })
);
all("button[aria-label]").forEach((button) => {
    button.tabIndex = 0;
    if (button.onclick) return;
    const label = button.getAttribute("aria-label");
    button.onclick = () => {
        if (label === "Mostrar lista de membros") $(".membersWrap_izn").toggleAttribute("hidden");
        else if (label === "Configurações do usuário") navigate("profile");
        else if (["Ensurdecer", "Silenciar"].includes(label)) button.classList.toggle("muted-control");
        else line("Prévia", label + " · demonstração local");
    };
});
line("zed", "Tudo pronto para testar o tema?", true);
parent.postMessage({ type: "izanami:ready" }, location.origin);
