# The Wings of Relience (Foundry VTT v14)

**Versión oficial: `0.4.2`** *(Manifiesto Foundry: `1.4.2` para compatibilidad de actualización)*.

Sistema de rol táctico estilo **Beat'em up / Fighting Games** ambientado en el setting post-cyberpunk de Firenthyz, construido con APIs nativas de **Foundry VTT v14** (`TypeDataModel`, `ActorSheetV2`, `ItemSheetV2`, `HandlebarsApplicationMixin`) sin pasos de compilación ni bundlers.

## Instalación en Foundry VTT

### Desde Manifest URL (recomendado)
1. En Foundry VTT ve a **Game Systems -> Install System**.
2. Pega la siguiente URL en **Manifest URL**:
   ```text
   https://raw.githubusercontent.com/Arcticzx/Wings-of-Relience/main/system.json
   ```
3. Pulsa **Install**.

### Desde consola en servidor (Oracle Cloud / Linux)
```bash
cd /ruta/a/FoundryVTT/Data/systems
git clone https://github.com/Arcticzx/Wings-of-Relience.git wings-of-relience
```
Para actualizar tras nuevos cambios:
```bash
cd /ruta/a/FoundryVTT/Data/systems/wings-of-relience
git pull
```

## Estructura del Repositorio

```text
Wings-of-Relience/
├── .github/workflows/      # CI de validación automática y generación de Releases
├── lang/                   # Localización (es.json)
├── module/
│   ├── config.mjs          # WINGS_CONFIG y estados tácticos
│   ├── compendium.mjs      # Siembra automática y lectura del Compendio de Perks
│   ├── helpers.mjs         # Utilidades compartidas (balanceo, dados de arquetipo, perks)
│   ├── chat.mjs            # Constructores de tarjetas de chat tácticas (.wor-chat-card)
│   ├── settings.mjs        # Ajustes globales de mundo en Foundry VTT
│   ├── data/               # TypeDataModel de Actores, Movimientos Especiales y Perks (_module.mjs)
│   ├── documents/          # WingsActor y WingsCombat (_module.mjs)
│   ├── sheets/             # Hojas ApplicationV2 y Tienda de Perks (_module.mjs)
│   └── hooks/              # Hooks de combate, chat HTML y macros Hotbar (_module.mjs)
├── packs/                  # Definición del compendio `perks` (auto-poblado al iniciar el mundo)
├── styles/                 # Hoja de estilos global (wings.css)
├── templates/              # Plantillas Handlebars separadas por tipo de documento
├── tests/                  # Suite de pruebas unitarias en Node.js
├── CONTRIBUTING.md         # Guía técnica de contribución
├── system.json             # Manifiesto oficial para Foundry VTT v14
└── wings.mjs               # Punto de entrada ES Module y namespace globalThis.wings
```

## Desarrollo y Pruebas

Requiere Node.js 20+ únicamente para ejecutar las pruebas automatizadas (Foundry carga los módulos `.mjs` y `styles/wings.css` directamente sin compilación):

```bash
npm test
```

En Windows con restricción de scripts PowerShell también puedes ejecutar directamente:

```bash
node tests/wings.test.mjs
```

## Licencia

Distribuido bajo licencia [MIT](./LICENSE).
