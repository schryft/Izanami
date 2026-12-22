"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("izanami", {
    chamar: (acao, dados) => ipcRenderer.invoke("izanami", acao, dados),
});
