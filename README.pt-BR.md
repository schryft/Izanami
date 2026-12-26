<h1 align="center">izanami</h1>

<p align="center"><strong>Um editor de temas do Discord para Windows, com prévia de cada mudança.</strong></p>

<p align="center"><a href="README.md">English</a> · Português</p>

<p align="center"><a href="https://github.com/schryft/Izanami/releases/latest">Baixar</a></p>

![Janela do izanami, com as abas à esquerda, as cores no centro e a prévia do Discord à direita](docs/editor.webp)

## Como funciona

1. **Edite.** Cada aba muda uma parte do Discord, e a prévia acompanha. Nela dá para trocar de canal, escrever mensagens e abrir o perfil sem mexer no seu Discord.
2. **Aplique.** O botão **Aplicar no Discord** abre o Discord com o tema na janela, ou o reinicia se já estiver aberto. Os arquivos do Discord não são alterados e só você vê o resultado.
3. **Mantenha.** O tema vale até o Discord ser fechado. Para que volte depois de reiniciar o computador, ligue **Manter o tema após reiniciar o computador** na aba Discord. O izanami passa a iniciar com o Windows, como um ícone ao lado do relógio. Quando você abre o Discord, ele é reaberto uma vez com o último tema aplicado.

Enquanto o tema está ativo, o Discord mantém uma porta local aberta, e outros programas do mesmo computador podem usá-la para controlar a janela dele.

Com o Vencord ou o BetterDiscord instalado, o tema também é salvo neles em CSS e deixa de depender do izanami. As exceções são o vídeo de fundo e as barras ocultas, que só funcionam quando o izanami abre o Discord.

## Requisitos

- Windows 10 ou 11 de 64 bits
- Discord para computador (Stable, PTB ou Canary)
- 330 MB livres em disco

## Personalização

### Tema

Cores de fundos, textos, destaques, menções e estados, pelo seletor ou pelo código hexadecimal, além de arredondamento, bordas e vidro fosco. Comece pelo visual padrão ou pelo tema **Vidro** e salve os seus para usar depois.

![Aba Tema com o tema Vidro, em tons de azul e painéis desfocados](docs/tema.webp)

### Fundo

Uma imagem, GIF ou vídeo atrás de todo o Discord, por arquivo ou link direto. Você controla a presença, o desfoque, o enquadramento e o tamanho, e a opacidade dos painéis sobre ela. A coluna de servidores, a barra de canais, a conversa e o cabeçalho também podem ter imagem própria. Imagens podem ter até 25 MB; GIF, MP4 e WebM, até 96 MB.

![Aba Fundo com a imagem em presença total e painéis mais claros](docs/fundo.webp)

### Fontes

Uma fonte para textos, outra para títulos e outra para código. Digite o nome de uma fonte instalada no Windows ou escolha um arquivo `.ttf`, `.otf`, `.woff` ou `.woff2`. Também dá para ajustar peso, tamanho das mensagens, altura da linha e espaçamento entre letras.

![Aba Fontes com textos e títulos em Georgia](docs/fontes.webp)

### Ícones

Troca 20 ícones do Discord, um por um ou todos de uma vez, pelo pacote do izanami, por um arquivo seu em `.svg`, `.png` ou `.webp` ou por um código SVG colado. Tamanho e cor são ajustáveis.

![Aba Ícones com a lista de ícones e o pacote izanami em uso](docs/icones.webp)

### Perfil

Avatar e capa à sua escolha, visíveis só para você. A conta continua com as imagens originais. Com seu ID de usuário preenchido, eles aparecem em todo o Discord, e não apenas no seu painel.

![Aba Perfil com avatar e capa próprios na prévia do perfil completo](docs/perfil.webp)

### Interface

Oculta as barras que você escolher: servidores, conversas e amigos à esquerda, **Ativo agora** e lista de membros à direita. Dê dois cliques em qualquer lugar para mostrar todas e dois cliques de novo para ocultar. A aba também pode aplicar o tema à barra de rolagem e retirar os botões de Nitro e presentes.

Ocultas:

![Aba Interface com todas as barras marcadas e a prévia mostrando só o fundo](docs/interface-recolhida.webp)

Abertas:

![A mesma prévia com servidores, canais, amigos e Ativo agora visíveis](docs/interface-aberta.webp)

### CSS

Suas próprias regras sobre o tema, para o que as outras abas não cobrem. Também mostra o CSS gerado pelo izanami.

![Aba CSS com uma regra que dá às mensagens uma caixa escura e uma linha vermelha](docs/css.webp)

### Discord

Mostra se o tema está ativo e permite mantê-lo após reiniciar o computador ou retirá-lo. Também salva o tema em `.css`, exporta e importa a configuração e compartilha só o visual, sem suas imagens nem dados pessoais.

![Aba Discord com o estado do tema e a opção de mantê-lo ligada](docs/discord.webp)
