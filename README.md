<h1 align="center">izanami</h1>

<p align="center"><strong>A Discord theme editor for Windows, with a live preview of every change.</strong></p>

<p align="center">English · <a href="README.pt-BR.md">Português</a></p>

<p align="center"><a href="https://github.com/schryft/Izanami/releases/latest">Download</a></p>

![The izanami window, with tabs on the left, color controls in the middle and the Discord preview on the right](docs/editor.webp)

## How it works

1. **Edit.** Each tab changes one part of Discord, and the preview follows along. You can switch channels, type messages and open the profile in it without touching your real Discord.
2. **Apply.** The **Aplicar no Discord** button opens Discord with the theme in its window, or restarts it if it is already open. Discord's files are not changed, and only you see the result.
3. **Keep.** The theme lasts until Discord is closed. To have it back after restarting the computer, turn on **Manter o tema após reiniciar o computador** in the Discord tab. izanami then starts with Windows, as an icon next to the clock. When you open Discord, izanami reopens it once with the last theme you applied.

While the theme is active, Discord keeps a local port open, and other programs on the same computer can use it to control Discord's window.

If you use Vencord or BetterDiscord, the theme is also saved there as CSS and no longer depends on izanami. The exceptions are video backgrounds and hidden sidebars, which only work when izanami opens Discord.

## Requirements

- Windows 10 or 11, 64-bit
- Discord for desktop (Stable, PTB or Canary)
- 330 MB of free disk space

The app is in Brazilian Portuguese. Each tool below is listed under the name it has there.

## Customization

### Tema (Theme)

Colors for backgrounds, text, highlights, mentions and status, chosen with a picker or by hex code, plus corner rounding, borders and frosted glass. Start from the default look or from the **Vidro** preset, and save your own themes to use again later.

![Theme tab with the Vidro preset, in shades of blue with blurred panels](docs/tema.webp)

### Fundo (Background)

An image, GIF or video behind the whole app, from a file or a direct link. You control its visibility, blur, framing and size, and the opacity of the panels over it. The server column, the channel list, the conversation and its header can each have their own image. Images can be up to 25 MB, and GIF, MP4 and WebM files up to 96 MB.

![Background tab with the image at full visibility and lighter panels](docs/fundo.webp)

### Fontes (Fonts)

One font for text, one for headings and one for code. Type the name of a font installed on Windows or choose a `.ttf`, `.otf`, `.woff` or `.woff2` file. Weight, message size, line height and letter spacing are adjustable.

![Fonts tab with text and headings set in Georgia](docs/fontes.webp)

### Ícones (Icons)

Replaces 20 Discord icons, one at a time or all at once, with the izanami set, your own `.svg`, `.png` or `.webp` file, or pasted SVG code. Size and color are adjustable.

![Icons tab with the list of icons and the izanami set in use](docs/icones.webp)

### Perfil (Profile)

Your choice of avatar and banner, visible only to you. Your account keeps its original pictures. With your user ID filled in, they appear across all of Discord instead of only in your own panel.

![Profile tab with a custom avatar and banner in the full profile preview](docs/perfil.webp)

### Interface

Hides the sidebars you choose: servers, conversations and friends on the left, **Ativo agora** (Active Now) and the member list on the right. Double-click anywhere to show them all, and double-click again to hide them. This tab can also apply the theme to the scroll bar and remove Nitro and gift buttons.

Hidden:

![Interface tab with every sidebar turned on and the preview showing only the background](docs/interface-recolhida.webp)

Open:

![The same preview with servers, channels, friends and Active Now visible](docs/interface-aberta.webp)

### CSS

Your own rules on top of the theme, for anything the other tabs do not cover. You can also view the CSS that izanami generates.

![CSS tab with a rule that adds a dark box and a red line to messages](docs/css.webp)

### Discord

Shows whether the theme is active, and lets you keep it after a restart or remove it. You can also save the theme as `.css`, export and import your settings, or share only the look, without your images or personal data.

![Discord tab with the theme status and the option to keep the theme turned on](docs/discord.webp)
