# izanami

A Windows theme editor for Discord. Try a new layout, see how your profile looks against a wallpaper, and apply the theme when you're ready.

**[Download for Windows x64](https://github.com/schryft/Izanami/releases/download/v1.1.0/izanami-1.1.0-Setup.exe)** · [Release notes](https://github.com/schryft/Izanami/releases/tag/v1.1.0) · [Português (Brasil)](#português-brasil)

[![Discord's Friends view with a monochrome wallpaper, red accents, collapsed sidebars and a matching profile card](https://github.com/schryft/Izanami/releases/download/v1.1.0/discord.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/discord.png)

*Discord with the default theme. The avatar and banner shown here are personal examples. Your profile stays unchanged until you choose your own images.*

## Get started

1. Download [izanami 1.1.0](https://github.com/schryft/Izanami/releases/tag/v1.1.0) and run the installer. The app interface is in Brazilian Portuguese. The labels below match the controls you'll see.
2. Start with the included wallpaper, white text and red accents. The server, member and friends lists start folded in live mode. Your conversations stay open. Choose **Fundo** to change the wallpaper.
3. Try the **Conversa**, **Amigos**, **Cartão** and **Perfil** views. You can switch channels and type sample messages without sending anything to Discord.
4. Under **Tema → Identificação**, give the theme a name and select **Salvar tema** to keep a copy. Select **Aplicar no Discord** to use it.

[![The editor with color controls on the left and an interactive chat preview on the right](https://github.com/schryft/Izanami/releases/download/v1.1.0/tema.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/tema.png)

## Make the theme your own

### Background and layout

| [![Wallpaper position and opacity controls](https://github.com/schryft/Izanami/releases/download/v1.1.0/fundo.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/fundo.png) | [![Layout preview with the server and member lists expanded](https://github.com/schryft/Izanami/releases/download/v1.1.0/layout.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/layout.png) |
|:---|:---|
| **Fundo** · Adjust the crop, blur and panel opacity. Lower the opacity to let more of the wallpaper show through. | **Layout** · Fold the server, conversation, member and friends lists independently. Click an arrow to bring a list back. |

The main background accepts a local file or a direct HTTPS link. Use a still image up to 25 MB, or a GIF, MP4 or WebM up to 96 MB. Videos loop silently and pause when the window is hidden.

### Profile and icons

| [![Avatar and banner controls next to a full profile preview](https://github.com/schryft/Izanami/releases/download/v1.1.0/perfil.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/perfil.png) | [![Custom icon controls and the compact profile card](https://github.com/schryft/Izanami/releases/download/v1.1.0/icones.png)](https://github.com/schryft/Izanami/releases/download/v1.1.0/icones.png) |
|:---|:---|
| **Perfil** · Check how the avatar overlaps the banner in the full profile. | **Ícones** · Swap individual icons or apply the full set. Switch to **Cartão** to inspect the compact profile. |

Use **Fontes** to set separate typefaces for messages, headings and code. For finer adjustments, **CSS** accepts custom rules. Review any CSS you import, as it can load external resources.

## Applying and removing themes

The editor can write CSS to compatible theme clients. **Video playback and sidebar arrows require live mode** in Discord. With CSS alone, the sidebars stay open.

> [!IMPORTANT]
> Live mode starts Discord with a local debugging port. Other programs on your computer can control that window while the port is open. To end the session, quit Discord completely, including the system tray, then reopen it normally.

To remove the theme, choose **Discord → Tirar o tema do Discord**. To restore the original wallpaper, palette and layout while keeping your profile, use **Tema → Restaurar padrão**.

## Sharing and backups

- **Share a palette** with **Compartilhar só o visual**. Full configuration files and generated CSS can contain your user ID, images or other personal details.
- **Back up your work** by copying the `dados` folder, including its media and saved themes. To update, install the new version in the same directory.
- **Use local media** to work offline. When you paste a link, the editor downloads a local copy from the host you specify.

<details>
<summary><strong>Verify the Windows installer</strong></summary>

The installer is unsigned. Download it from the [release page](https://github.com/schryft/Izanami/releases/tag/v1.1.0) and compare the result below with the installer entry in `SHA256SUMS.txt`.

```powershell
Get-FileHash .\izanami-1.1.0-Setup.exe -Algorithm SHA256
```

</details>

<details>
<summary><strong>Run from source or build a release</strong></summary>

Use Windows x64, Node.js 22.12 or later, and npm. Run these commands from the repository root.

```powershell
npm.cmd ci
npm.cmd start
```

The launcher uses the 64-bit .NET Framework 4 C# compiler. To build the installer, install NSIS 3 and either add `makensis.exe` to your PATH or set `MAKENSIS` to its full path.

```powershell
npm.cmd run dist
```

The build writes to `dist/<version>/`. To build the application folder without NSIS, run `npm.cmd run dist -- --pasta`.

</details>

---

izanami is an independent project, unaffiliated with Discord. Discord updates can change the interface and affect theme compatibility.

---

## Português (Brasil)

[Voltar ao início em inglês](#izanami) · [Baixar para Windows x64](https://github.com/schryft/Izanami/releases/download/v1.1.0/izanami-1.1.0-Setup.exe) · [Ver as capturas](#make-the-theme-your-own)

O **izanami** permite personalizar o Discord e testar as mudanças em uma prévia interativa. A instalação inclui o papel de parede ilustrado, o texto branco e os destaques vermelhos das capturas. O avatar e a capa são exemplos pessoais e ficam a seu critério.

### Instalação e primeiros passos

1. Baixe o instalador e o arquivo [SHA256SUMS.txt](https://github.com/schryft/Izanami/releases/download/v1.1.0/SHA256SUMS.txt). O instalador não tem assinatura digital. Confira a origem e compare o resultado de `Get-FileHash .\izanami-1.1.0-Setup.exe -Algorithm SHA256` com o valor publicado antes de executar.
2. Em **Tema**, edite a paleta inicial ou escolha **Vidro**. Em **Fundo**, ajuste a opacidade e o enquadramento. O fundo geral aceita imagens de até 25 MB e GIF, MP4 ou WebM de até 96 MB, por arquivo ou link HTTPS direto.
3. Em **Layout**, controle as quatro barras separadamente. No modo ao vivo, servidores, usuários online e amigos começam recolhidos. A barra de conversas fica aberta. Clique nas setas para alternar.
4. Em **Fontes**, **Ícones** e **Perfil**, personalize os detalhes e confira o resultado nas prévias de conversa, amigos, cartão e perfil. As mensagens de teste permanecem na simulação.
5. Em **Tema → Identificação**, dê um nome à combinação e escolha **Salvar tema**. Clique em **Aplicar no Discord** quando quiser usá-la.

### Modo ao vivo e privacidade

Vídeos e setas interativas exigem o modo ao vivo. O vídeo toca sem som e em repetição. Com apenas CSS, as barras permanecem abertas.

> [!IMPORTANT]
> O modo ao vivo abre uma porta local de depuração do Discord. Outros programas no computador podem controlar a janela durante a sessão. Para encerrá-la, saia completamente do Discord, inclusive pela bandeja, e abra-o normalmente.

Para compartilhar, prefira **Compartilhar só o visual**. O CSS gerado e a configuração completa podem conter ID, imagens e dados pessoais. Revise qualquer CSS externo. Um link de mídia faz o editor baixar o arquivo do servidor indicado.

### Atualizar ou remover

- Para atualizar, instale na mesma pasta. Copie a pasta `dados` para guardar uma cópia dos temas e das mídias.
- **Tema → Restaurar padrão** recupera o fundo, a paleta e as barras sem substituir seu perfil.
- Use **Discord → Tirar o tema do Discord** antes de executar `Desinstalar.exe`.

<details>
<summary><strong>Executar e compilar pelo código-fonte</strong></summary>

No Windows x64, use Node.js 22.12 ou posterior e npm. Na raiz do projeto, execute `npm.cmd ci` e depois `npm.cmd start`.

A compilação usa o compilador C# do .NET Framework 4 x64. Instale o NSIS 3 e disponibilize `makensis.exe` no PATH ou indique o caminho na variável `MAKENSIS`. Execute `npm.cmd run dist` para gerar o instalador em `dist/<versão>/`. Para gerar apenas a pasta executável sem NSIS, use `npm.cmd run dist -- --pasta`.

</details>

O izanami é um projeto independente, sem vínculo com o Discord. Atualizações do cliente podem afetar a compatibilidade dos temas.
