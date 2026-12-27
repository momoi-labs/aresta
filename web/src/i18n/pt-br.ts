import type { SiteCopy } from "./types";

export const ptBR: SiteCopy = {
  code: "pt-br",
  htmlLang: "pt-BR",
  shortLabel: "PT",
  nativeName: "Português (BR)",
  path: "/pt-br/",
  meta: {
    title: "Aresta: Um desktop bem acabado, com cantos arredondados",
    description:
      "Um visual de desktop para Omarchy 4.6+, inspirado no macOS. Barra de menu, dock, Control Center, Busca, Quake Console, transições e Aresta Settings."
  },
  skipToContent: "Ir para o conteúdo",
  nav: {
    primaryAria: "Navegação principal",
    mobileAria: "Menu móvel",
    modules: "Módulos",
    tour: "Detalhes",
    themes: "Temas",
    gallery: "Galeria",
    install: "Instalar",
    answers: "Dúvidas",
    menu: "Menu",
    light: "Claro",
    dark: "Escuro",
    languageLabel: "Idioma"
  },
  hero: {
    title: "Um desktop bem acabado, com cantos arredondados.",
    subtitle: "Um visual de desktop para Omarchy 4.6+, inspirado no macOS. Cada parte tem seu botão.",
    cta: "Instalar Aresta",
    previewAria: "Prévia interativa do Aresta",
    shortcutsAria: "Atalhos",
    shortcuts: {
      desktopKbd: "Desktop",
      desktopLabel: "Teste os controles",
      searchLabel: "Busca e contas",
      quakeLabel: "Quake Console",
      switcherLabel: "App Switcher",
      ccKbd: "Control Center",
      ccLabel: "Controles rápidos"
    },
    sim: {
      clock: "dom., 13 de dez., 03:27",
      search: "Busca",
      settingsSectionsAria: "Seções de configuração",
      appearance: "Aparência",
      wallpaper: "Papel de parede",
      menuBar: "Barra de menu",
      frostedDock: "Dock translúcido",
      titleBars: "Barras de título",
      windows: "Janelas",
      arestaDark: "Tema Aresta Dark",
      homeWifi: "Wi-Fi de casa",
      devicesConnected: "2 dispositivos",
      music: "Música",
      sampleArtist: "Artista de exemplo",
      focus: "Foco",
      focusOn: "Ativado",
      focusOff: "Desativado",
      nightLight: "Luz noturna",
      display: "Tela",
      sound: "Som",
      calculator: "Calculadora",
      open: "Abrir",
      writeBody: "Um desktop para o Omarchy.",
      writeOpened: "Welcome.md aberto",
      writeWords: "6 palavras"
    }
  },
  modulesSection: {
    heading: "Ligue só o que você quiser.",
    intro: "Cada parte tem seu botão. Desligando uma, o comportamento padrão do Omarchy volta na hora.",
    items: [
      {
        key: "menubar",
        label: "Barra de menu",
        heading: "Uma barra superior discreta",
        body: "Substitui a barra do Omarchy pelo botão de menu, nome do app ativo, relógio e seus widgets de status.",
        points: [
          "Desktops opcionais em números ou pontos",
          "Usa a cor de texto do tema e desfoca o fundo por padrão",
          "Usa SF Pro se disponível. Caso contrário, usa Inter ou Noto Sans"
        ],
        img: "/media/demos/menu-bar.gif",
        alt: "Ativando a barra de menu do Aresta no Aresta Settings"
      },
      {
        key: "dock",
        label: "Dock",
        heading: "Dock de vidro fosco",
        body: "Apps fixados, apps recentes, miniaturas de janelas minimizadas, Downloads e Lixeira na base da tela.",
        points: [
          "Mantém os apps já fixados no dock do Omarchy",
          "Ocultação automática, ampliação e pontos de apps abertos",
          "Afasta janelas flutuantes para não cobrir o dock"
        ],
        img: "/media/demos/dock.png",
        alt: "Dock do Aresta na parte inferior da tela"
      },
      {
        key: "cc",
        label: "Control Center",
        heading: "Control Center",
        body: "Controles flutuantes ao lado do relógio para Wi-Fi, Bluetooth, Foco, tema, luz noturna, brilho, som e mídia.",
        points: [
          "Clique na seta para abrir o painel nativo do Omarchy",
          "Esconde ícones duplicados na barra superior",
          "Escolha quais controles e ícones continuam visíveis"
        ],
        img: "/media/demos/control-center.gif",
        alt: "Abrindo o Control Center no canto superior direito"
      },
      {
        key: "search",
        label: "Busca",
        heading: "Um campo só para apps, menus e contas",
        body: "Super+Space abre uma busca única com apps primeiro, menus do Omarchy abaixo e calculadora direto no campo.",
        points: [
          "Digite 2^10 ou 1+1,22 e pressione Enter para copiar o resultado",
          "Com o campo vazio, Backspace volta ao menu anterior",
          "Arraste ou redimensione e a posição fica salva por tela"
        ],
        img: "/media/demos/search.gif",
        alt: "Busca do Aresta encontrando a Calculadora e calculando 1+1,22"
      },
      {
        key: "titlebars",
        label: "Barras de título",
        heading: "Barras de título e janelas arredondadas",
        body: "Botões de janela em workspaces flutuantes, cantos arredondados, contorno fino e sombras deslocadas.",
        points: [
          "Cantos retos sob a barra de título com aresta-windows",
          "Barras de título opcionais em janelas lado a lado",
          "Um botão devolve o estilo padrão de janelas do Omarchy"
        ],
        img: "/media/demos/title-bars.gif",
        alt: "Janelas flutuantes com barras de título do Aresta"
      },
      {
        key: "quake",
        label: "Quake Console",
        heading: "Quake Console direto da barra",
        body: "Use Super+Alt+` para expandir o app escolhido a partir da barra de menu, pintando a barra com a cor da janela.",
        points: [
          "Escolha qualquer app instalado ou executável como padrão",
          "Posição esquerda, centro, direita ou livre com ajuste nas bordas",
          "Animações Dynamic, Slide, Curtain, Fade ou nenhuma"
        ],
        img: "/media/demos/quake-console.gif",
        alt: "Expandindo o Quake Console a partir da barra de menu"
      },
      {
        key: "switcher",
        label: "App Switcher",
        heading: "Troca de apps no Super+Tab",
        body: "Uma faixa central com os apps abertos por ordem de uso recente, no estilo do Cmd+Tab.",
        points: [
          "Traz janelas minimizadas de volta ao selecionar",
          "Continua funcionando mesmo usando a barra padrão do Omarchy",
          "Super+Q fecha o app. Super+` alterna entre janelas do mesmo app"
        ],
        img: "/media/demos/switcher.png",
        alt: "Faixa central do App Switcher sobre três janelas"
      },
      {
        key: "auth",
        label: "Autorização",
        heading: "Pedidos de senha mais claros",
        body: "Mostra a conta e o comando exato antes de você digitar a senha, seguindo o visual do seu desktop.",
        points: [
          "Use Ctrl+E para pedir uma explicação opcional por IA",
          "Ignora IA em pedidos privados, encurtados ou de disco",
          "Volte para o diálogo do Omarchy sem reiniciar o shell"
        ],
        img: "/media/demos/authorization.gif",
        alt: "Diálogo de autorização do Aresta com explicação do comando"
      }
    ]
  },
  tourSection: {
    heading: "Como funciona.",
    intro: "Shaders Qt 6, um pequeno plugin do Hyprland e um app opcional de configurações em GTK 4.",
    canvasAria: "Prévia interativa da transição",
    styleAria: "Estilo de transição",
    chapters: [
      {
        key: "quake",
        title: "Quake Console saindo da barra.",
        body: "Expande direto da barra de menu e combina a cor da barra com a do app aberto. Escolha o app, a posição e a animação.",
        img: "/media/demos/quake-console.gif",
        alt: "Quake Console expandindo da barra de menu"
      },
      {
        key: "shaders",
        title: "Transições em uma passada de GPU.",
        body: "Congela um quadro da tela enquanto troca o tema ou papel de parede por baixo e revela o resultado com Crossfade, Omarchy wipe ou Katana.",
        interactive: true
      },
      {
        key: "windows",
        title: "Encaixe reto sob a barra de título.",
        body: "O plugin aresta-windows para Hyprland deixa retos os cantos superiores do app sob a barra de título e desenha sombras gaussianas deslocadas.",
        img: "/media/demos/title-bars.gif",
        alt: "Janelas com encaixe reto sob a barra de título e cantos inferiores arredondados"
      },
      {
        key: "settings",
        title: "Aresta Settings e Doctor.",
        body: "App opcional em GTK 4 com prévias em tempo real, diagnóstico e backup em TOML. Você também pode editar o settings.toml diretamente.",
        img: "/media/demos/settings.png",
        alt: "Tela Doctor no Aresta Settings com diagnóstico e backup"
      }
    ],
    shaderStyles: {
      crossfade: "Crossfade",
      wipe: "Omarchy wipe",
      katana: "Katana",
      preview: "Testar transição"
    }
  },
  themesSection: {
    heading: "Funciona com qualquer tema do Omarchy.",
    intro: "Inclui Aresta Light e Aresta Dark, cinco papéis de parede com versões clara e escura e troca automática de tema ao nascer e ao pôr do sol.",
    compareAria: "Comparar Aresta Light e Aresta Dark",
    wallpapersAria: "Papéis de parede",
    appearance: "Aparência",
    mode: "Modo",
    autoSunrise: "Auto (Nascer do sol)",
    autoSunset: "Auto (Pôr do sol)",
    blurPanels: "Desfoque atrás dos painéis",
    enabled: "Ativado",
    icons: "Ícones",
    wallpapers: [
      { file: "1-aurora.webp", name: "Aurora" },
      { file: "2-horizon.webp", name: "Horizon" },
      { file: "3-ribbon.webp", name: "Ribbon" },
      { file: "4-tiles.webp", name: "Tiles" },
      { file: "5-chamfer.webp", name: "Chamfer" }
    ]
  },
  gallerySection: {
    heading: "Veja rodando.",
    intro: "Capturas reais do Aresta no Omarchy.",
    prevAria: "Captura anterior",
    nextAria: "Próxima captura",
    slideLabel: "Captura",
    slides: [
      { img: "/media/demos/themes.png", alt: "Aresta Light à esquerda e Aresta Dark à direita", caption: "Aresta Light e Aresta Dark" },
      { img: "/media/demos/dock.png", alt: "Dock com apps fixados e janela minimizada", caption: "Dock com miniatura de janela minimizada" },
      { img: "/media/demos/control-center.gif", alt: "Abrindo controles do Control Center", caption: "Controles do Control Center" },
      { img: "/media/demos/search.gif", alt: "Busca do Aresta fazendo cálculos", caption: "Busca e calculadora integrada" },
      { img: "/media/demos/quake-console.gif", alt: "Quake Console expandindo da barra", caption: "Quake Console direto da barra" },
      { img: "/media/demos/switcher.png", alt: "App Switcher no centro da tela", caption: "App Switcher no Super+Tab" },
      { img: "/media/demos/settings.png", alt: "Doctor no Aresta Settings", caption: "Aresta Settings e Doctor" }
    ]
  },
  installSection: {
    heading: "Instale com um comando.",
    intro: "Requer Omarchy 4.6 ou mais recente e mise. Instala o aresta-update e hooks do Omarchy para manter o Aresta e o aresta-windows atualizados.",
    copy: "Copiar",
    copied: "Copiado",
    copyFailed: "Falha ao copiar",
    fullTitle: "Instalação completa",
    fullBody: "Os sete plugins, temas, plugin de janelas, aresta-update, temporizador de tema automático e Aresta Settings (binário pronto em x86_64).",
    minimalTitle: "Sem o app Settings",
    minimalBody: "Instala tudo, exceto o Aresta Settings e o temporizador de troca automática de tema.",
    updateTitle: "Atualizar",
    updateBody: "Baixa o último release do GitHub e recompila o aresta-windows se o Hyprland mudar. Roda automaticamente durante o omarchy update.",
    sourceTitle: "Compilar a partir do código-fonte",
    sourceBody: "Compila o Aresta Settings localmente com GTK 4. O mise instala o nsh para você.",
    uninstallTitle: "Desinstalar",
    uninstallBody: "Execute ~/.local/share/aresta/uninstall.sh ou ./uninstall.sh na pasta do clone. O arquivo settings.toml é mantido."
  },
  faqSection: {
    heading: "Perguntas rápidas.",
    items: [
      {
        question: "Posso desligar só uma parte?",
        answer: "Sim. Cada parte tem um botão no Aresta Settings. Desative-a para voltar ao comportamento padrão do Omarchy."
      },
      {
        question: "Mantém meus temas e apps fixados no Omarchy?",
        answer: "Sim. Todos os plugins seguem o tema ativo do Omarchy, e o dock usa os mesmos apps fixados que você já configurou."
      },
      {
        question: "O que acontece quando o Hyprland atualiza?",
        answer: "Os hooks post-update e post-boot do Aresta no Omarchy recompilam o aresta-windows automaticamente quando o Hyprland atualiza. Você também pode rodar aresta-update --windows-only manualmente."
      },
      {
        question: "O que preciso para instalar o Aresta?",
        answer: "O mise é obrigatório, mesmo sem o Aresta Settings. O app requer GTK 4. Em x86_64, o instalador baixa e verifica o pacote. Se essa etapa falhar ou a arquitetura for outra, o mise instala o nsh para compilar o app localmente."
      },
      {
        question: "As explicações com IA são obrigatórias?",
        answer: "Não. Aperte Ctrl+E só quando quiser pedir ao agente padrão do Omarchy para explicar um comando, ou desative o recurso no Aresta Settings ou em settings.toml."
      },
      {
        question: "Como faço para desinstalar?",
        answer: "Execute ~/.local/share/aresta/uninstall.sh. Se você clonou o repositório, execute ./uninstall.sh na pasta do clone. O arquivo settings.toml é mantido."
      }
    ]
  },
  footer: {
    credit: "Feito pela Momoi Labs para o Omarchy.",
    releases: "Versões",
    changelog: "Histórico de alterações",
    legal: "macOS é marca registrada da Apple Inc. O Aresta é software livre e não tem afiliação com a Apple.",
    origin: "Feito no Brasil 🇧🇷"
  }
};
