export const $ = (selector, root = document) => root.querySelector(selector);

const PROPERTIES = new Set(["value", "checked", "disabled", "selected", "textContent", "readOnly"]);

export function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
        if (value === undefined || value === null || value === false) continue;
        if (key === "class") el.className = value;
        else if (key === "style") Object.assign(el.style, value);
        else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
        else if (PROPERTIES.has(key)) el[key] = value;
        else el.setAttribute(key, value === true ? "" : value);
    }
    el.append(...children.flat(Infinity).filter((c) => c !== undefined && c !== null && c !== false));
    return el;
}

export async function call(name, data) {
    const { ok, valor, erro } = await window.izanami.chamar(name, data);
    if (!ok) throw new Error(erro);
    return valor;
}

let toastTimer;
export function toast(message, kind = "") {
    const el = $("#toast");
    el.textContent = message;
    el.className = `toast ${kind}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
        () => {
            el.hidden = true;
        },
        kind === "bad" ? 6000 : 2600
    );
}

export function ask(title, text, yes) {
    const dialog = $("#ask-dialog");
    $("#ask-title").textContent = title;
    $("#ask-text").textContent = text;
    $("#ask-ok").textContent = yes;
    dialog.returnValue = "";
    dialog.showModal();
    return new Promise((resolve) => {
        dialog.onclose = () => resolve(dialog.returnValue === "ok");
    });
}

export function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1048576).toFixed(2)} MB`;
}

export function pickFile(accept) {
    return new Promise((resolve) => {
        const input = h("input", { type: "file", accept });
        input.onchange = () => resolve(input.files[0] || null);
        input.oncancel = () => resolve(null);
        input.click();
    });
}

export function field(label, ...controls) {
    return h("label", { class: "field" }, h("span", { class: "fname" }, label), ...controls);
}

export function rangeField(label, value, onChange, { min = 0, max, step = 1, unit = "" }) {
    const shown = h("span", { class: "fval" });
    const paint = (v) => {
        shown.textContent = v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + unit;
        input.style.setProperty("--p", `${((v - min) / (max - min)) * 100}%`);
    };
    const input = h("input", {
        type: "range",
        min,
        max,
        step,
        oninput: () => {
            paint(input.valueAsNumber);
            onChange(input.valueAsNumber);
        },
    });
    input.value = value;
    paint(value);
    return field(label, input, shown);
}

export function toggleField(label, checked, onChange) {
    const input = h("input", { type: "checkbox", checked, onchange: () => onChange(input.checked) });
    return field(label, h("span", { class: "switch" }, input, h("span")));
}

export function textField(label, value, onChange, { onlyDigits = false, ...attributes } = {}) {
    const input = h("input", {
        type: "text",
        value,
        ...attributes,
        oninput: () => {
            if (onlyDigits) input.value = input.value.replace(/\D/g, "");
            onChange(input.value);
        },
    });
    return field(label, input);
}

export function select(value, options, onChange, attributes) {
    const el = h(
        "select",
        { ...attributes, onchange: () => onChange(el.value) },
        options.map(([id, label]) => h("option", { value: id, selected: id === value }, label))
    );
    return el;
}

export const selectField = (label, value, options, onChange) =>
    field(label, select(value, options, onChange));

function toSixDigits(hex) {
    return hex.length < 7 ? `#${[...hex.slice(1, 4)].map((c) => c + c).join("")}` : hex.slice(0, 7);
}

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;

export function colorField(label, value, onChange) {
    let current = value;
    const change = (next) => {
        current = next;
        picker.value = toSixDigits(next);
        code.value = next;
        onChange(next);
    };
    const picker = h("input", {
        type: "color",
        value: toSixDigits(value),
        oninput: () => change(picker.value),
    });
    const code = h("input", {
        class: "hex",
        type: "text",
        value,
        maxlength: 9,
        spellcheck: "false",
        "aria-label": `${label}, código da cor`,
        onchange: () => {
            const typed = `#${code.value.trim().toLowerCase().replace(/^#/, "")}`;
            if (HEX.test(typed)) return change(typed);
            code.value = current;
            toast("Cor inválida. Use #rrggbb.", "bad");
        },
    });
    return field(label, picker, code);
}
