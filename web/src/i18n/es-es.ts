import type { SiteCopy } from "./types";

export const esES: SiteCopy = {
  code: "es-es",
  htmlLang: "es-ES",
  shortLabel: "ES",
  nativeName: "Español (ES)",
  path: "/es-es/",
  meta: {
    title: "Aresta: Un escritorio bien cuidado, con bordes redondeados",
    description:
      "Un aspecto de escritorio para Omarchy 4.6+, inspirado en macOS. Barra de menús, dock, Control Center, Búsqueda, Quake Console, transiciones y Aresta Settings."
  },
  skipToContent: "Saltar al contenido",
  nav: {
    primaryAria: "Navegación principal",
    mobileAria: "Menú móvil",
    modules: "Módulos",
    tour: "Detalles",
    themes: "Temas",
    gallery: "Galería",
    install: "Instalar",
    answers: "Dudas",
    menu: "Menú",
    light: "Claro",
    dark: "Oscuro",
    languageLabel: "Idioma"
  },
  hero: {
    title: "Un escritorio bien cuidado, con bordes redondeados.",
    subtitle: "Un aspecto de escritorio para Omarchy 4.6+, inspirado en macOS. Cada parte tiene su interruptor.",
    cta: "Instalar Aresta",
    previewAria: "Vista previa interactiva de Aresta",
    shortcutsAria: "Atajos",
    shortcuts: {
      desktopKbd: "Escritorio",
      desktopLabel: "Prueba los controles",
      searchLabel: "Búsqueda y cálculo",
      quakeLabel: "Quake Console",
      switcherLabel: "App Switcher",
      ccKbd: "Control Center",
      ccLabel: "Controles rápidos"
    },
    sim: {
      clock: "dom., 13 dic., 03:27",
      search: "Búsqueda",
      settingsSectionsAria: "Secciones de ajustes",
      appearance: "Apariencia",
      wallpaper: "Fondo de pantalla",
      menuBar: "Barra de menús",
      frostedDock: "Dock translúcido",
      titleBars: "Barras de título",
      windows: "Ventanas",
      arestaDark: "Tema Aresta Dark",
      homeWifi: "Wi-Fi de casa",
      devicesConnected: "2 dispositivos",
      music: "Música",
      sampleArtist: "Artista de ejemplo",
      focus: "Concentración",
      focusOn: "Activado",
      focusOff: "Desactivado",
      nightLight: "Luz nocturna",
      display: "Pantalla",
      sound: "Sonido",
      calculator: "Calculadora",
      open: "Abrir",
      writeBody: "Un escritorio para Omarchy.",
      writeOpened: "Welcome.md abierto",
      writeWords: "5 palabras"
    }
  },
  modulesSection: {
    heading: "Activa solo lo que quieras.",
    intro: "Cada parte tiene su interruptor. Al desactivar una, vuelve el comportamiento original de Omarchy.",
    items: [
      {
        key: "menubar",
        label: "Barra de menús",
        heading: "Una barra superior discreta",
        body: "Sustituye la barra de Omarchy por el botón de menú, el nombre de la app activa, el reloj y tus widgets de estado.",
        points: [
          "Escritorios opcionales en números o puntos",
          "Usa el color de texto del tema y desenfoca el fondo de forma predeterminada",
          "Usa SF Pro si está disponible. En su defecto, usa Inter o Noto Sans"
        ],
        img: "/media/demos/menu-bar.gif",
        alt: "Activando la barra de menús de Aresta en Aresta Settings"
      },
      {
        key: "dock",
        label: "Dock",
        heading: "Dock de cristal esmerilado",
        body: "Apps fijadas, recientes, miniaturas de ventanas minimizadas, Descargas y Papelera en el borde inferior.",
        points: [
          "Conserva las apps fijadas del dock de Omarchy",
          "Ocultación automática, ampliación y puntos de apps abiertas",
          "Aparta las ventanas flotantes para no tapar el dock"
        ],
        img: "/media/demos/dock.png",
        alt: "Dock de Aresta en la parte inferior de la pantalla"
      },
      {
        key: "cc",
        label: "Control Center",
        heading: "Control Center",
        body: "Controles flotantes junto al reloj para Wi-Fi, Bluetooth, Concentración, tema, luz nocturna, brillo, sonido y multimedia.",
        points: [
          "Pulsa la flecha para abrir el panel propio de Omarchy",
          "Oculta los iconos duplicados en la barra superior",
          "Elige qué controles e iconos permanecen visibles"
        ],
        img: "/media/demos/control-center.gif",
        alt: "Abriendo el Control Center en la esquina superior derecha"
      },
      {
        key: "search",
        label: "Búsqueda",
        heading: "Un único campo para apps, menús y cálculo",
        body: "Super+Space abre una búsqueda con apps primero, menús de Omarchy debajo y calculadora integrada.",
        points: [
          "Escribe 2^10 o 1+1,22 y pulsa Intro para copiar el resultado",
          "Con el campo vacío, Retroceso vuelve al menú anterior",
          "Arrastra o redimensiona y guarda la posición por monitor"
        ],
        img: "/media/demos/search.gif",
        alt: "Búsqueda de Aresta calculando 1+1,22"
      },
      {
        key: "titlebars",
        label: "Barras de título",
        heading: "Barras de título y ventanas redondeadas",
        body: "Botones semáforo en escritorios flotantes, esquinas redondeadas, borde fino y sombras desplazadas.",
        points: [
          "Esquinas rectas bajo la barra de título con aresta-windows",
          "Barras de título opcionales en ventanas en mosaico",
          "Un interruptor devuelve el aspecto estándar de Omarchy"
        ],
        img: "/media/demos/title-bars.gif",
        alt: "Ventanas flotantes con barras de título de Aresta"
      },
      {
        key: "quake",
        label: "Quake Console",
        heading: "Quake Console desde la barra",
        body: "Pulsa Super+Alt+` para desplegar la app elegida desde la barra de menús, adaptando el color de la barra a la ventana.",
        points: [
          "Elige cualquier app instalada o ejecutable por defecto",
          "Posición izquierda, centro, derecha o libre con ajuste en bordes",
          "Animaciones Dynamic, Slide, Curtain, Fade o sin animación"
        ],
        img: "/media/demos/quake-console.gif",
        alt: "Desplegando Quake Console desde la barra de menús"
      },
      {
        key: "switcher",
        label: "App Switcher",
        heading: "Cambio de apps con Super+Tab",
        body: "Una barra centrada con las apps abiertas por orden de uso reciente, al estilo de Cmd+Tab.",
        points: [
          "Recupera ventanas minimizadas al seleccionarlas",
          "Funciona incluso si mantienes la barra estándar de Omarchy",
          "Super+Q cierra la aplicación. Super+` alterna entre sus ventanas"
        ],
        img: "/media/demos/switcher.png",
        alt: "Barra del App Switcher centrada sobre tres ventanas"
      },
      {
        key: "auth",
        label: "Autorización",
        heading: "Diálogos de contraseña claros",
        body: "Muestra la cuenta y el comando exacto antes de escribir tu contraseña, con el estilo de tu escritorio.",
        points: [
          "Pulsa Ctrl+E para pedir una explicación opcional con IA",
          "Omite la IA en solicitudes privadas, acortadas o de disco",
          "Vuelve al diálogo de Omarchy al instante desde Settings"
        ],
        img: "/media/demos/authorization.gif",
        alt: "Diálogo de autorización de Aresta con explicación de comando"
      }
    ]
  },
  tourSection: {
    heading: "Cómo funciona.",
    intro: "Shaders Qt 6, un pequeño plugin para Hyprland y una aplicación opcional de ajustes en GTK 4.",
    canvasAria: "Vista previa interactiva de la transición",
    styleAria: "Estilo de transición",
    chapters: [
      {
        key: "quake",
        title: "Quake Console desde la barra.",
        body: "Se despliega desde la barra de menús y adapta su color al de la app abierta. Elige app, posición y estilo de animación.",
        img: "/media/demos/quake-console.gif",
        alt: "Quake Console desplegándose desde la barra de menús"
      },
      {
        key: "shaders",
        title: "Transiciones en una pasada de GPU.",
        body: "Congela la pantalla mientras aplica el cambio de tema o fondo y revela el resultado con Crossfade, Omarchy wipe o Katana.",
        interactive: true
      },
      {
        key: "windows",
        title: "Unión recta bajo cada barra de título.",
        body: "El plugin aresta-windows para Hyprland mantiene rectas las esquinas superiores bajo la barra de título y dibuja sombras gaussianas desplazadas.",
        img: "/media/demos/title-bars.gif",
        alt: "Ventanas con esquinas rectas bajo la barra de título y bordes inferiores redondeados"
      },
      {
        key: "settings",
        title: "Aresta Settings y Doctor.",
        body: "Aplicación opcional en GTK 4 con vistas previas, comprobaciones de estado y copia de seguridad en TOML. Puedes omitirla si prefieres editar settings.toml.",
        img: "/media/demos/settings.png",
        alt: "Página Doctor en Aresta Settings"
      }
    ],
    shaderStyles: {
      crossfade: "Crossfade",
      wipe: "Omarchy wipe",
      katana: "Katana",
      preview: "Probar transición"
    }
  },
  themesSection: {
    heading: "Funciona con todos los temas de Omarchy.",
    intro: "Incluye Aresta Light y Aresta Dark, cinco fondos con versiones clara y oscura y cambio automático de tema al amanecer y al atardecer.",
    compareAria: "Comparar Aresta Light y Aresta Dark",
    wallpapersAria: "Fondos de pantalla",
    appearance: "Apariencia",
    mode: "Modo",
    autoSunrise: "Auto (Amanecer)",
    autoSunset: "Auto (Atardecer)",
    blurPanels: "Desenfoque detrás de los paneles",
    enabled: "Activado",
    icons: "Iconos",
    wallpapers: [
      { file: "1-aurora.webp", name: "Aurora" },
      { file: "2-horizon.webp", name: "Horizon" },
      { file: "3-ribbon.webp", name: "Ribbon" },
      { file: "4-tiles.webp", name: "Tiles" },
      { file: "5-chamfer.webp", name: "Chamfer" }
    ]
  },
  gallerySection: {
    heading: "Míralo en acción.",
    intro: "Capturas reales de Aresta en Omarchy.",
    prevAria: "Captura anterior",
    nextAria: "Siguiente captura",
    slideLabel: "Captura",
    slides: [
      { img: "/media/demos/themes.png", alt: "Aresta Light a la izquierda y Aresta Dark a la derecha", caption: "Aresta Light y Aresta Dark" },
      { img: "/media/demos/dock.png", alt: "Dock con apps fijadas y ventana minimizada", caption: "Dock con vista previa minimizada" },
      { img: "/media/demos/control-center.gif", alt: "Abriendo el Control Center", caption: "Controles del Control Center" },
      { img: "/media/demos/search.gif", alt: "Búsqueda de Aresta haciendo cálculos", caption: "Búsqueda y cálculo integrado" },
      { img: "/media/demos/quake-console.gif", alt: "Quake Console desde la barra", caption: "Quake Console desde la barra" },
      { img: "/media/demos/switcher.png", alt: "App Switcher centrado", caption: "App Switcher con Super+Tab" },
      { img: "/media/demos/settings.png", alt: "Doctor en Aresta Settings", caption: "Aresta Settings y Doctor" }
    ]
  },
  installSection: {
    heading: "Instala con un comando.",
    intro: "Requiere Omarchy 4.6 o superior y mise. Instala aresta-update y hooks de Omarchy para mantener Aresta y aresta-windows actualizados.",
    copy: "Copiar",
    copied: "Copiado",
    copyFailed: "Error al copiar",
    fullTitle: "Instalación completa",
    fullBody: "Los siete plugins, temas, el plugin de ventanas, aresta-update, temporizador de tema automático y Aresta Settings (binario listo en x86_64).",
    minimalTitle: "Sin Settings",
    minimalBody: "Instala todo excepto Aresta Settings y el temporizador de cambio automático de tema.",
    updateTitle: "Actualizar",
    updateBody: "Descarga el último release de GitHub y recompila aresta-windows si cambió Hyprland. Se ejecuta automáticamente durante omarchy update.",
    sourceTitle: "Compilar desde el código fuente",
    sourceBody: "Compila Aresta Settings en tu equipo con GTK 4. mise instala nsh por ti.",
    uninstallTitle: "Desinstalar",
    uninstallBody: "Ejecuta ~/.local/share/aresta/uninstall.sh o ./uninstall.sh desde un clon manual. Se conserva settings.toml."
  },
  faqSection: {
    heading: "Respuestas rápidas.",
    items: [
      {
        question: "¿Puedo desactivar solo una parte?",
        answer: "Sí. Cada parte tiene un interruptor en Aresta Settings. Desactívala para recuperar el comportamiento predeterminado de Omarchy."
      },
      {
        question: "¿Conserva mis temas y apps fijadas de Omarchy?",
        answer: "Sí. Todos los plugins siguen tu tema activo de Omarchy y el dock comparte las apps fijadas que ya tenías."
      },
      {
        question: "¿Qué pasa cuando se actualiza Hyprland?",
        answer: "Los hooks post-update y post-boot de Aresta en Omarchy recompilan aresta-windows automáticamente cuando se actualiza Hyprland. También puedes ejecutar aresta-update --windows-only manualmente."
      },
      {
        question: "¿Qué necesito para instalar Aresta?",
        answer: "Todas las instalaciones requieren mise, incluso si omites Aresta Settings. La aplicación necesita GTK 4. En x86_64, el instalador descarga y verifica el paquete. Si falla ese paso o usas otra arquitectura, mise instala nsh para compilar la aplicación en tu equipo."
      },
      {
        question: "¿Las explicaciones con IA son obligatorias?",
        answer: "No. Pulsa Ctrl+E solo cuando quieras que el agente por defecto de Omarchy explique un comando, o desactívalo en Aresta Settings o settings.toml."
      },
      {
        question: "¿Cómo desinstalo Aresta?",
        answer: "Ejecuta ~/.local/share/aresta/uninstall.sh. Si clonaste el repositorio, ejecuta ./uninstall.sh desde esa carpeta. Se conserva el archivo settings.toml."
      }
    ]
  },
  footer: {
    credit: "Hecho por Momoi Labs para Omarchy.",
    releases: "Lanzamientos",
    changelog: "Cambios",
    legal: "macOS es una marca registrada de Apple Inc. Aresta es software de código abierto y no está afiliado con Apple.",
    origin: "Hecho en Brasil 🇧🇷"
  }
};
