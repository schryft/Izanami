import {
    $,
    h,
    call,
    ask,
    toast,
    formatBytes,
    pickFile,
    field,
    rangeField,
    toggleField,
    textField,
    select,
    selectField,
    colorField,
} from "./ui.js";

const S = {};
let activeTab = "tema";
let selectedTheme = "";
let view = "chat";

function showView(next) {
    const tabs = [...document.querySelectorAll("[data-view]")];
    if (!tabs.some((t) => t.dataset.view === next)) return;
    view = next;
    tabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.view === view)));
    $("#preview").contentWindow.postMessage({ type: "izanami:view", view }, location.origin);
}
let currentCss = "";

const SAVE_DELAY = 320;
let dirty = false;
let saveTimer;
let saveQueue = Promise.resolve();
let saving = false;
let closing = false;

window.addEventListener("beforeunload", (event) => {
    if (!dirty && !saving) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    save().then((ok) => {
        closing = false;
        if (ok && !dirty) window.close();
        else if (!ok && window.confirm("Falha ao salvar. Fechar e descartar as alterações pendentes?")) {
            dirty = false;
            window.close();
        }
    });
});

function touch() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, SAVE_DELAY);
}

function save() {
    clearTimeout(saveTimer);
    saveQueue = saveQueue.then(sendConfig);
    return saveQueue;
}

async function sendConfig() {
    if (!dirty) return true;
    saving = true;
    dirty = false;
    try {
        const { warnings } = await call("salvar", { config: S.config });
        warnings.forEach(log);
        await refreshPreview();
        return true;
    } catch (err) {
        dirty = true;
        toast(`Não foi possível salvar: ${err.message}`, "bad");
        return false;
    } finally {
        saving = false;
    }
}

const set = (obj, key) => (value) => {
    obj[key] = value;
    touch();
};

function touchAndRender() {
    touch();
    renderPanel();
}

const action = (run) => async () => {
    try {
        if (await save()) await run();
    } catch (err) {
        log(err.message);
        toast(err.message, "bad");
    }
};

async function replaceConfig({ config, warnings }) {
    S.config = config;
    warnings.forEach(log);
    renderPanel();
    await refreshPreview();
}

const PREVIEW_WIDTH = 1160;

function postPreview() {
    const theme = S.config.scope === "light" ? "light" : "dark";
    $("#preview").contentWindow.postMessage(
        {
            type: "izanami:preview",
            css: currentCss,
            theme,
            layout: S.config.layout,
            video: isVideo(S.config.covers.app.src) ? imageUrl(S.config.covers.app.src) : "",
            userId: S.config.profile.userId,
        },
        location.origin
    );
}

async function refreshPreview() {
    currentCss = await call("previa");
    postPreview();
}

function fitPreview() {
    const { clientWidth, clientHeight } = $("#viewport");
    const scale = clientWidth / PREVIEW_WIDTH;
    Object.assign($("#preview").style, {
        width: `${PREVIEW_WIDTH}px`,
        height: `${Math.ceil(clientHeight / scale)}px`,
        transform: `scale(${scale})`,
    });
}

const isVideo = (src) => /\.(mp4|webm)$/i.test(src);
async function uploadAsset(kind, accept, allowVideo = false) {
    const file = await pickFile(accept);
    if (!file) return null;
    if (kind === "covers" && !allowVideo && isVideo(file.name))
        throw new Error("Use vídeos apenas no fundo geral.");
    const limit = { covers: /\.(gif|webm|mp4)$/i.test(file.name) ? 96 : 25, icons: 2, fonts: 20 }[kind];
    if (file.size > limit * 1048576) throw new Error(`O limite é de ${limit} MB.`);
    const saved = await call("enviarArquivo", {
        kind,
        name: file.name,
        data: new Uint8Array(await file.arrayBuffer()),
    });
    toast(`Arquivo guardado (${formatBytes(saved.size)}).`);
    return saved.path;
}

const imageUrl = (src) => (src.startsWith("assets/") ? src.replace("assets/", "/media/") : src);

const COLOR_GROUPS = [
    [
        "Fundos",
        {
            frame: "Moldura",
            sidebar: "Lista de canais",
            chat: "Conversa",
            surface: "Cartões e botões",
            floating: "Menus",
            input: "Caixa de mensagem",
            codeBg: "Blocos de código",
        },
    ],
    [
        "Textos",
        {
            text: "Texto",
            textStrong: "Títulos",
            textMuted: "Texto suave",
            textSubtle: "Texto discreto",
            link: "Links",
        },
    ],
    [
        "Destaques e menções",
        {
            accent: "Destaque",
            accentText: "Texto sobre o destaque",
            mentionBg: "Fundo de menção",
            mentionText: "Texto de menção",
            scrollbar: "Barra de rolagem",
        },
    ],
    ["Estados e bordas", { success: "Online e sucesso", danger: "Erro", warning: "Aviso", border: "Bordas" }],
];

const saveTheme = (replace) =>
    action(async () => {
        const id = replace ? selectedTheme : "";
        if (!S.config.meta.name.trim()) throw new Error("Dê um nome ao seu tema.");
        const existing = S.presets.find(
            (p) =>
                p.personal && p.id !== id && p.name.toLowerCase() === S.config.meta.name.trim().toLowerCase()
        );
        if (existing || S.config.meta.name.trim().toLowerCase() === "vidro")
            throw new Error("Escolha outro nome ou atualize o tema existente.");
        const result = await call("guardarTema", { id });
        S.presets = result.presets;
        selectedTheme = result.id;
        renderPanel();
        $("#panel").scrollTop = 0;
        toast(replace ? "Tema atualizado." : "Tema salvo.");
    });

const deleteTheme = action(async () => {
    const item = S.presets.find((p) => p.personal && p.id === selectedTheme);
    if (
        !item ||
        !(await ask(
            "Excluir tema?",
            item.name + " sairá da biblioteca. O rascunho atual será mantido.",
            "Excluir"
        ))
    )
        return;
    S.presets = await call("excluirTema", { id: item.id });
    selectedTheme = "";
    renderPanel();
    toast("Tema excluído.");
});

function presetCard(preset) {
    const { id, name, description, bg, bg2, accent } = preset;
    const active = selectedTheme === id;
    const usePreset = action(async () => {
        const result = await call("predefinicao", { id });
        selectedTheme = id;
        await replaceConfig(result);
    });
    return h(
        "button",
        { class: `preset${active ? " active" : ""}`, "aria-pressed": String(active), onclick: usePreset },
        h(
            "span",
            { class: "swatch" },
            [bg, bg2, accent].map((background) => h("i", { style: { background } }))
        ),
        h("span", { class: "meta" }, h("strong", null, name), h("small", null, description))
    );
}

function buildThemeTab() {
    const { meta, colors, surface, scope } = S.config;
    return [
        h("h2", null, "Tema"),
        h(
            "p",
            { class: "lead" },
            "Experimente na prévia. Para guardar uma versão, use Salvar tema em Identificação."
        ),
        h(
            "button",
            {
                class: "btn",
                onclick: action(async () => {
                    if (
                        !(await ask(
                            "Restaurar o tema padrão?",
                            "As alterações sem salvar serão substituídas. Seu perfil será mantido.",
                            "Restaurar"
                        ))
                    )
                        return;
                    const result = await call("padrao");
                    selectedTheme = "";
                    await replaceConfig(result);
                }),
            },
            "Restaurar padrão"
        ),
        h("div", { class: "presets" }, S.presets.map(presetCard)),

        COLOR_GROUPS.map(([title, labels]) => [
            h("h3", null, title),
            h(
                "div",
                { class: "group" },
                Object.entries(labels).map(([key, label]) => colorField(label, colors[key], set(colors, key)))
            ),
        ]),

        h("h3", null, "Forma"),
        h(
            "div",
            { class: "group" },
            rangeField("Arredondamento", surface.radius, set(surface, "radius"), { max: 40, unit: "px" }),
            toggleField("Bordas", surface.borders, set(surface, "borders")),
            toggleField("Vidro fosco", surface.glass, set(surface, "glass")),
            rangeField("Desfoque do vidro", surface.blur, set(surface, "blur"), { max: 60, unit: "px" })
        ),

        h("h3", null, "Identificação"),
        h(
            "div",
            { class: "group" },
            textField("Nome do tema", meta.name, set(meta, "name"), { maxlength: 60 }),
            textField("Descrição", meta.description, set(meta, "description"), {
                maxlength: 200,
                placeholder: "opcional",
            }),
            textField("Autor", meta.author, set(meta, "author"), { placeholder: "opcional", maxlength: 60 }),
            selectField(
                "Vale no Discord",
                scope,
                [
                    ["dark", "escuro"],
                    ["light", "claro"],
                    ["both", "escuro e claro"],
                ],
                set(S.config, "scope")
            )
        ),
        h(
            "div",
            { class: "actions" },
            h("button", { class: "btn solid", id: "save-theme", onclick: saveTheme(false) }, "Salvar tema"),
            S.presets.some((p) => p.personal && p.id === selectedTheme) && [
                h("button", { class: "btn", onclick: saveTheme(true) }, "Atualizar tema"),
                h("button", { class: "btn", onclick: deleteTheme }, "Excluir"),
            ]
        ),
    ];
}

const FONT_SUGGESTIONS = [
    "Segoe UI",
    "Inter",
    "Poppins",
    "Montserrat",
    "Roboto",
    "Bahnschrift",
    "Calibri",
    "Verdana",
    "Tahoma",
    "Trebuchet MS",
    "Georgia",
    "Arial",
    "Arial Narrow",
    "Impact",
    "Comic Sans MS",
    "Candara",
    "Corbel",
    "Cambria",
    "Constantia",
    "Sitka Text",
    "Palatino Linotype",
    "Segoe Print",
    "Segoe Script",
    "Franklin Gothic Medium",
    "Cascadia Code",
    "Cascadia Mono",
    "Consolas",
    "Fira Code",
    "JetBrains Mono",
    "Courier New",
    "Lucida Console",
];

function fontCard(slot) {
    const font = S.config.fonts[slot];
    const setFile = (path) => {
        font.file = path;
        touchAndRender();
    };
    const upload = action(async () => {
        const path = await uploadAsset("fonts", ".woff2,.woff,.ttf,.otf");
        if (path) setFile(path);
    });
    return h(
        "div",
        { class: "group" },
        rangeField("Peso", font.weight, set(font, "weight"), { min: 100, max: 900, step: 50 }),
        textField("Família", font.family, set(font, "family"), {
            placeholder: "nome da fonte",
            list: "font-suggestions",
            maxlength: 120,
        }),
        h(
            "div",
            { class: "field" },
            h("span", { class: "fname" }, "Arquivo"),
            h("span", { class: "file-name" }, font.file.split("/").pop() || "nenhum"),
            h("button", { class: "btn", onclick: upload }, font.file ? "Trocar" : "Escolher"),
            font.file && h("button", { class: "btn", onclick: () => setFile("") }, "Remover")
        )
    );
}

function buildFontsTab() {
    const { fonts } = S.config;
    return [
        h("h2", null, "Fontes"),
        h(
            "p",
            { class: "lead" },
            "Use uma fonte instalada no Windows, pelo nome, ou escolha um arquivo .ttf, .otf, .woff ou .woff2."
        ),
        h(
            "datalist",
            { id: "font-suggestions" },
            FONT_SUGGESTIONS.map((value) => h("option", { value }))
        ),
        h("h3", null, "Textos"),
        fontCard("ui"),
        h("h3", null, "Títulos"),
        fontCard("display"),
        h("h3", null, "Código"),
        fontCard("code"),
        h("h3", null, "Tamanho e espaçamento"),
        h(
            "div",
            { class: "group" },
            rangeField("Tamanho das mensagens", fonts.messageSize, set(fonts, "messageSize"), {
                min: 10,
                max: 28,
                unit: "px",
            }),
            rangeField("Altura da linha", fonts.lineHeight, set(fonts, "lineHeight"), {
                min: 1,
                max: 2.4,
                step: 0.05,
            }),
            rangeField("Espaçamento entre letras", fonts.letterSpacing, set(fonts, "letterSpacing"), {
                min: -1,
                max: 2,
                step: 0.05,
                unit: "px",
            })
        ),
    ];
}

function iconUrl(id, override) {
    if (override?.kind === "asset") return imageUrl(override.value);
    if (override?.kind === "paste") {
        return /^data:/i.test(override.value)
            ? override.value
            : `data:image/svg+xml,${encodeURIComponent(override.value)}`;
    }
    return `/builtin-icons/${override?.value || id}.svg`;
}

function iconRow({ id, label }) {
    const { overrides } = S.config.icons;
    const override = overrides[id];

    const choose = action(async () => {
        const kind = picker.value;
        picker.value = override?.kind || "none";
        if (kind === "paste") return openSvgDialog(id);
        if (kind === "none") delete overrides[id];
        else if (kind === "builtin") overrides[id] = { kind, value: id };
        else {
            const value = await uploadAsset("icons", ".svg,.png,.webp");
            if (!value) return;
            overrides[id] = { kind, value };
        }
        touchAndRender();
    });
    const picker = select(
        override?.kind || "none",
        [
            ["none", "Original"],
            ["builtin", "Pacote izanami"],
            ["asset", "Escolher arquivo…"],
            ["paste", "Colar SVG…"],
        ],
        choose,
        { "aria-label": `Ícone: ${label}` }
    );

    const mask = `url("${iconUrl(id, override)}") center / contain no-repeat`;
    return h(
        "div",
        { class: `icon-row${override ? "" : " original"}` },
        h("i", { style: { webkitMask: mask, mask } }),
        h("span", null, label),
        picker
    );
}

function openSvgDialog(id) {
    const { overrides } = S.config.icons;
    const dialog = $("#svg-dialog");
    const input = $("#svg-input");
    input.value = overrides[id]?.kind === "paste" ? overrides[id].value : "";
    dialog.returnValue = "";
    dialog.onclose = () => {
        if (dialog.returnValue !== "ok") return;
        const value = input.value.trim();
        if (!/<svg[\s>]/i.test(value))
            return toast("Isto não é um SVG. Cole o código que começa com <svg.", "bad");
        overrides[id] = { kind: "paste", value };
        touchAndRender();
    };
    dialog.showModal();
}

function buildIconsTab() {
    const { icons, colors } = S.config;
    const useAllBuiltin = () => {
        for (const { id } of S.meta.iconTargets) icons.overrides[id] = { kind: "builtin", value: id };
        touchAndRender();
    };
    return [
        h("h2", null, "Ícones"),
        h(
            "p",
            { class: "lead" },
            "Troque os ícones do Discord pelos do izanami ou pelos seus, em SVG ou PNG."
        ),
        h(
            "div",
            { class: "group" },
            rangeField("Tamanho do ícone", icons.size, set(icons, "size"), { min: 12, max: 40, unit: "px" }),
            toggleField("Seguir a cor do tema", !icons.color, (follow) => {
                icons.color = follow ? "" : colors.text;
                touchAndRender();
            }),
            icons.color && colorField("Cor dos ícones", icons.color, set(icons, "color")),
            h(
                "div",
                { class: "actions" },
                h("button", { class: "btn", onclick: useAllBuiltin }, "Usar o pacote izanami em todos"),
                h(
                    "button",
                    {
                        class: "btn",
                        onclick: () => {
                            icons.overrides = {};
                            touchAndRender();
                        },
                    },
                    "Voltar aos originais"
                )
            )
        ),
        h("h3", null, "Cada ícone"),
        h("div", { class: "group" }, S.meta.iconTargets.map(iconRow)),
    ];
}

function imageCard(label, obj, key, options) {
    const { shape = "", controls = [] } = options;
    const src = obj[key];
    const allowVideo = obj === S.config.covers.app;
    const change = (value) => {
        set(obj, key)(value);
        card.replaceWith(imageCard(label, obj, key, options));
    };
    const upload = action(async () => {
        const path = await uploadAsset(
            "covers",
            allowVideo ? "image/*,video/mp4,video/webm" : "image/*",
            allowVideo
        );
        if (path) change(path);
    });
    const link = h("input", {
        type: "text",
        placeholder: "https://",
        onchange: action(async () => {
            const value = link.value.trim();
            if (!value) return;
            if (/^data:image\//i.test(value)) return change(value);
            change((await call("baixarImagem", { url: value, allowVideo })).path);
        }),
    });
    const card = h(
        "section",
        { class: "image" },
        h(
            "div",
            { class: "image-head" },
            h("span", null, label),
            src && h("button", { class: "btn", onclick: () => change("") }, "Remover"),
            h(
                "button",
                { class: "btn", onclick: upload },
                src ? "Trocar" : allowVideo ? "Escolher mídia" : "Escolher imagem"
            )
        ),
        h(
            "div",
            { class: `thumb ${shape}` },
            src
                ? isVideo(src)
                    ? h("video", {
                          src: imageUrl(src),
                          preload: "metadata",
                          onerror: () => toast("Vídeo incompatível. Tente WebM com VP9 ou MP4 com H.264."),
                      })
                    : h("img", { src: imageUrl(src), alt: "" })
                : "sem imagem"
        ),
        field("Ou baixar de um link", link),
        controls
    );
    return card;
}

const POSITIONS = [
    ["center", "Centro"],
    ["top", "Topo"],
    ["bottom", "Base"],
    ["left", "Esquerda"],
    ["right", "Direita"],
];
const SIZES = [
    ["cover", "Preencher"],
    ["contain", "Caber inteira"],
    ["auto", "Tamanho original"],
];

function buildBackgroundTab() {
    const { covers, surface } = S.config;
    const presence = (cover) =>
        rangeField("Presença da imagem", cover.opacity, set(cover, "opacity"), { max: 1, step: 0.05 });
    const position = (cover) =>
        selectField("Enquadramento", cover.position, POSITIONS, set(cover, "position"));
    const { app } = covers;
    return [
        h("h2", null, "Fundo"),
        h(
            "p",
            { class: "lead" },
            "Escolha um arquivo ou cole um link direto. Imagens até 25 MB. GIF, MP4 e WebM até 96 MB. O vídeo toca sem som no modo ao vivo."
        ),
        imageCard("Discord inteiro", app, "src", {
            shape: "wide",
            controls: [
                presence(app),
                rangeField("Opacidade dos painéis", surface.opacity, set(surface, "opacity"), {
                    min: 0.05,
                    max: 1,
                    step: 0.05,
                }),
                rangeField("Desfoque", app.blur, set(app, "blur"), { max: 30, unit: "px" }),
                position(app),
                selectField("Tamanho", app.size, SIZES, set(app, "size")),
                h("p", { class: "hint" }, "Quanto menor a opacidade dos painéis, mais a imagem aparece."),
            ],
        }),
        S.meta.coverKeys
            .filter(({ id }) => id !== "app")
            .map(({ id, label }) =>
                imageCard(label, covers[id], "src", {
                    controls: [presence(covers[id]), position(covers[id])],
                })
            ),
    ];
}

function buildProfileTab() {
    const { profile } = S.config;
    const hint = (text) => h("p", { class: "hint" }, text);
    return [
        h("h2", null, "Perfil"),
        h(
            "p",
            { class: "lead" },
            "Troque seu avatar e sua capa no Discord. Só você vê; a conta continua com as imagens originais."
        ),
        h(
            "div",
            { class: "group" },
            textField("Seu ID de usuário", profile.userId, set(profile, "userId"), {
                onlyDigits: true,
                maxlength: 25,
                inputmode: "numeric",
                placeholder: "só números",
            }),
            hint(
                "No Discord, ligue Configurações, Avançado, Modo desenvolvedor. Depois clique com o botão direito no seu nome e escolha Copiar ID."
            )
        ),
        imageCard("Avatar", profile, "avatar", {
            shape: "round",
            controls: hint(
                "Sem o ID, vale só no seu painel, no canto de baixo. Com ele, vale em todo o Discord."
            ),
        }),
        imageCard("Capa do perfil", profile, "banner", {
            shape: "wide",
            controls: hint(
                "O ID identifica sua capa mesmo quando o Discord mostra só uma faixa de cor. Confira em Cartão e Perfil."
            ),
        }),
    ];
}

function buildInterfaceTab() {
    const { layout } = S.config;
    return [
        h("h2", null, "Interface"),
        h("p", { class: "lead" }, "Pequenos ajustes no Discord."),
        h(
            "div",
            { class: "group" },
            toggleField("Barra de rolagem do tema", layout.customScrollbar, set(layout, "customScrollbar")),
            toggleField("Esconder Nitro e presentes", layout.hideNitro, set(layout, "hideNitro"))
        ),
        h("h3", null, "Barras laterais"),
        h(
            "p",
            { class: "hint" },
            "As barras marcadas ficam ocultas. Dê dois cliques em qualquer lugar do Discord para mostrar todas e dois cliques de novo para ocultar. Funciona no modo ao vivo."
        ),
        h(
            "div",
            { class: "group" },
            [
                ["Servidores", "hideServers"],
                ["Conversas", "hideChats"],
                ["Amigos", "hideFriends"],
                ["Ativo agora e membros", "hideOnline"],
            ].map(([label, key]) =>
                toggleField(label, layout[key], (value) => {
                    set(layout, key)(value);
                    showView(["hideFriends", "hideOnline"].includes(key) ? "friends" : "chat");
                })
            )
        ),
    ];
}

function buildCssTab() {
    const area = h("textarea", {
        class: "code",
        rows: 16,
        spellcheck: "false",
        maxlength: 200000,
        "aria-label": "CSS adicional",
        value: S.config.extraCss,
        placeholder: '[class*="messageContent_"] { color: white; }',
        oninput: () => set(S.config, "extraCss")(area.value),
    });
    const showGenerated = action(async () => {
        $("#css-output").value = await call("css");
        $("#css-dialog").showModal();
    });
    return [
        h("h2", null, "CSS"),
        h(
            "p",
            { class: "lead" },
            "O CSS é aplicado no Discord e pode carregar conteúdo externo. Use apenas código revisado."
        ),
        area,
        h(
            "div",
            { class: "actions" },
            h("button", { class: "btn", onclick: showGenerated }, "Ver CSS gerado")
        ),
    ];
}

const LOG_LIMIT = 200;
const logLines = [];

function log(line) {
    logLines.push(`[${new Date().toLocaleTimeString("pt-BR")}] ${line}`);
    if (logLines.length > LOG_LIMIT) logLines.shift();
    paintLog();
}

function paintLog() {
    const el = $("#log");
    if (!el) return;
    el.textContent = logLines.join("\n");
    el.scrollTop = el.scrollHeight;
}

const connect = async (reiniciar) => {
    log(reiniciar ? "reiniciando o Discord…" : "abrindo o Discord…");
    const { live } = await call("conectar", { reiniciar });
    const message = live
        ? "Tema aplicado no Discord."
        : "O Discord abriu, mas a janela ainda não respondeu. O tema entra assim que ela responder.";
    log(message);
    toast(message);
};

const liveNotice =
    "O modo ao vivo abre a porta local de depuração do Discord. Enquanto ele estiver aberto, outros programas deste computador poderão controlar a janela.";
const keepNotice =
    "O izanami passa a iniciar com o Windows, sem janela, com um ícone ao lado do relógio. Quando você abrir o Discord, ele será fechado e reaberto uma vez, já com o último tema aplicado. " +
    liveNotice;
const QUESTIONS = {
    abrir: ["Abrir o Discord?", liveNotice, "Abrir o Discord"],
    reiniciar: [
        "Reiniciar o Discord?",
        "A reinicialização interrompe chamadas. " + liveNotice,
        "Reiniciar o Discord",
    ],
};

async function applyToDiscord() {
    if (
        S.state.wasLive &&
        !S.state.live &&
        !S.state.keep &&
        !(await ask(
            "Aplicar no Discord?",
            "Se a sessão de depuração anterior ainda estiver aberta, o editor voltará a usá-la. " +
                liveNotice,
            "Aplicar"
        ))
    )
        return;
    const { clients, live, written, enabled, warnings, notes, falta } = await call("aplicar");
    for (const w of written) log(`Tema salvo em ${w.client}.`);
    for (const e of enabled) log(`${e.client}: ${e.message}`);
    [...warnings, ...notes].forEach(log);
    if (falta === "instalar") throw new Error("Discord não encontrado neste computador.");
    if (falta) {
        if (await ask(...QUESTIONS[falta])) await connect(falta === "reiniciar");
        return;
    }
    if (live) log("tema colocado na janela do Discord");
    if (!clients && !live) return toast("Confira a ativação manual na aba Discord.", "bad");
    toast(
        warnings.length ? "Aplicado, com avisos. Veja o registro em Discord." : "Tema aplicado no Discord."
    );
    if (clients) S.state.applied = true;
}

const applyTheme = action(async () => {
    const button = $("#btn-apply");
    button.disabled = true;
    button.textContent = "Aplicando…";
    try {
        await applyToDiscord();
    } finally {
        button.disabled = false;
        button.textContent = "Aplicar no Discord";
        await refreshStatus();
    }
});

const removeTheme = action(async () => {
    const { warnings } = await call("remover");
    warnings.forEach(log);
    const message = warnings.length
        ? "Remoção com avisos. Veja o registro."
        : "Tema removido. Reinicie o Discord normalmente para fechar a porta de depuração.";
    log(message);
    toast(message);
    await refreshStatus();
});

const switchKeep = action(async () => {
    const ativo = !S.state.keep;
    if (ativo && !(await ask("Manter o tema?", keepNotice, "Manter o tema"))) return;
    await call("manter", { ativo });
    toast(ativo ? "O tema será mantido." : "O tema deixa de voltar sozinho.");
});

const importConfig = action(async () => {
    const file = await pickFile(".json,application/json");
    if (!file) return;
    if (file.size > 32 * 1048576) throw new Error("A configuração ultrapassa 32 MB.");
    let config;
    try {
        config = JSON.parse(await file.text());
    } catch {
        throw new Error("O arquivo não é um JSON válido.");
    }
    const incluirCss =
        !!config?.extraCss &&
        (await ask(
            "Incluir o CSS adicional?",
            "O CSS pode carregar recursos externos no Discord e alterar a interface. Confirme somente se revisou o código. Cancelar importa apenas as outras configurações.",
            "Incluir CSS"
        ));
    const result = await call("importar", { config, incluirCss });
    selectedTheme = "";
    await replaceConfig(result);
    toast(
        result.warnings.length
            ? "Importado, com avisos. Veja o registro em Discord."
            : "Configuração importada."
    );
});

const saveFile = (name) =>
    action(async () => {
        if (
            name !== "compartilhar" &&
            !(await ask(
                "Salvar arquivo pessoal?",
                "O arquivo pode incluir ID, autoria, CSS, imagens ou referências aos seus arquivos. Para compartilhar, prefira a versão sem dados pessoais.",
                "Salvar arquivo"
            ))
        )
            return;
        if (await call(name)) toast("Arquivo salvo.");
    });

function describeStatus() {
    const { discord, live } = S.status;
    if (S.state.pending) return "Confira a ativação manual no cliente de temas.";
    if (S.state.applied || (S.state.live && live.reachable))
        return "Tema ativo. Clique em Aplicar para enviar as alterações.";
    if (!discord.found) return "Discord não encontrado.";
    if (S.state.keeping)
        return discord.open
            ? "O tema volta na próxima vez que você abrir o Discord."
            : "O tema volta quando você abrir o Discord.";
    if (S.state.live) return "O Discord está fechado ou foi aberto por fora do izanami.";
    return "Seu tema ainda não está no Discord.";
}

function facts() {
    const { discord, themeClients, live } = S.status;
    const installed = themeClients.filter((c) => c.installed).map((c) => c.label);
    const rows = [
        ["Tema", describeStatus()],
        ["Discord", discord.found ? `versão ${discord.version}` : "não encontrado"],
        ["Janela", live.reachable ? "ligada ao izanami" : "não ligada ao izanami"],
        ["Cliente de temas", installed.join("\n") || "nenhum"],
    ];
    return rows.map(([name, value]) => h("div", null, h("dt", null, name), h("dd", null, value)));
}

function buildDiscordTab() {
    const button = (label, onclick) => h("button", { class: "btn", onclick }, label);
    const restart = action(async () => {
        if (await ask(...QUESTIONS.reiniciar)) await connect(true);
        await refreshStatus();
    });
    queueMicrotask(paintLog);
    return [
        h("h2", null, "Discord"),
        h(
            "p",
            { class: "lead" },
            S.state.keep
                ? "O izanami recoloca o último tema aplicado sempre que o Discord abre."
                : "O modo ao vivo vale para esta sessão. Ao terminar, saia do Discord e abra-o normalmente para encerrar a depuração."
        ),
        h("dl", { id: "facts", class: "facts group" }, facts()),
        h(
            "div",
            { class: "group" },
            toggleField("Manter o tema após reiniciar o computador", S.state.keep, async () => {
                await switchKeep();
                await refreshStatus();
                renderPanel();
            })
        ),
        h(
            "div",
            { class: "actions" },
            button("Tirar o tema do Discord", removeTheme),
            button("Reiniciar o Discord", restart)
        ),
        h("h3", null, "Arquivos"),
        h(
            "div",
            { class: "actions group" },
            button("Salvar tema (.css)", saveFile("salvarCss")),
            button("Compartilhar só o visual (.json)", saveFile("compartilhar")),
            button("Exportar configuração", saveFile("exportar")),
            button("Importar configuração", importConfig)
        ),
        h("h3", null, "Registro"),
        h("pre", { id: "log", class: "log" }),
    ];
}

const TABS = [
    { id: "tema", label: "Tema", build: buildThemeTab },
    { id: "fundo", label: "Fundo", build: buildBackgroundTab },
    { id: "fontes", label: "Fontes", build: buildFontsTab },
    { id: "icones", label: "Ícones", build: buildIconsTab },
    { id: "perfil", label: "Perfil", build: buildProfileTab },
    { id: "interface", label: "Interface", build: buildInterfaceTab },
    { id: "css", label: "CSS", build: buildCssTab },
    { id: "discord", label: "Discord", build: buildDiscordTab },
];

function renderPanel() {
    $("#panel").replaceChildren(
        ...TABS.find((t) => t.id === activeTab)
            .build()
            .flat(Infinity)
    );
}

function switchTab(id) {
    activeTab = id;
    if (id === "perfil") showView("card");
    else if (["interface", "fundo", "icones", "fontes"].includes(id)) showView("chat");
    $("#tabs").replaceChildren(
        ...TABS.map((tab) =>
            h(
                "button",
                {
                    class: `tab${tab.id === id ? " active" : ""}`,
                    "aria-current": tab.id === id && "page",
                    onclick: () => switchTab(tab.id),
                },
                tab.label
            )
        )
    );
    renderPanel();
    $("#panel").scrollTop = 0;
}

function renderStatus() {
    $("#status").textContent = describeStatus();
    $("#facts")?.replaceChildren(...facts());
}

async function refreshStatus() {
    Object.assign(S, await call("situacao"));
    renderStatus();
}

async function init() {
    Object.assign(S, await call("estado"));
    renderStatus();
    switchTab(activeTab);

    $("#btn-apply").addEventListener("click", applyTheme);
    $("#css-copy").addEventListener("click", async () => {
        if (
            !(await ask(
                "Copiar CSS completo?",
                "O conteúdo pode incluir autoria, ID e imagens pessoais. A área de transferência pode ser sincronizada pelo Windows.",
                "Copiar"
            ))
        )
            return;
        await navigator.clipboard.writeText($("#css-output").value);
        toast("CSS copiado.");
    });
    document
        .querySelectorAll("[data-view]")
        .forEach((tab) => tab.addEventListener("click", () => showView(tab.dataset.view)));
    window.addEventListener("message", ({ origin, source, data }) => {
        if (source !== $("#preview").contentWindow || origin !== location.origin) return;
        if (data?.type === "izanami:navigate") showView(data.view);
        if (data?.type === "izanami:ready") {
            postPreview();
            showView(view);
        }
    });
    new ResizeObserver(fitPreview).observe($("#viewport"));
    setInterval(() => {
        if (!document.hidden) refreshStatus().catch(() => {});
    }, 6000);

    await refreshPreview();
}

init().catch((err) => {
    document.body.replaceChildren(
        h("pre", { class: "fatal" }, `Não foi possível abrir o izanami: ${err.message}`)
    );
});
