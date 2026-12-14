# Changelog

Todos los cambios relevantes de **The Wings of Relience** se documentan en este archivo.

## [1.5.0] - 2026-12-14
### Compendio y Tienda de Perks (estilo PF2E Feats)
- **Perks como Ítems propios (`type: "perk"`)**: Añadido `WingsPerkDataModel` (`module/data/perk.mjs`) y hoja dedicada `WingsPerkSheet` (`templates/item/perk-sheet.hbs`).
- **Compendio automático `wings-of-relience.perks`**: `module/compendium.mjs` puebla automáticamente los 98 perks canónicos (14 Generales + 84 de Arquetipo en carpetas) al iniciar el mundo como DJ (`Hooks.once("ready")`), sin archivos binarios en el repo.
- **Tienda y Explorador de Perks (`WingsPerkBrowser`)**: Botón directo "Explorar y Comprar Perks" en la pestaña Perks del personaje con búsqueda en vivo, filtros por Arquetipo y Tier, resumen del efecto automático/táctico y compra en 1 clic (`Comprar (1 Ala)` o `Gratis`), además de soporte para arrastrar y soltar Perks desde el Compendio (`_onDropItem`).
- **Compatibilidad total**: Los personajes existentes conservan sus perks legados en `system.perks` junto a los nuevos perks embebidos como Ítems (`activePerkKeys`).

## [1.4.0] - 2026-12-14
### Reglas Jugables Activas (v0.4)
- **Parada con contra-reacción interactiva**: Al bloquear un ataque o usar Parada Manual, la tarjeta de chat ofrece botones directos para gastar 1 PA en `Lanzamiento` o `Ataque en Carrera`.
- **Estado `derribado` en tiempo real**: `Lanzamiento` y la propiedad `Derribador` aplican automáticamente el estado `derribado` al objetivo al aplicar daño; `Lanzamiento` se bloquea contra objetivos ya derribados y `Patear el suelo` exige que el objetivo esté derribado.
- **Tirada enfrentada interactiva de Command Grab (`Agarre`)**: Botones en el chat para resistir directamente con `Agilidad` o `Poder` frente a la tirada de ataque del agarrador, resolviendo éxito, fallo o empate.
- **Subcategoría `Condicional` y advertencias de Tabla 2/3**: Selector `Subcategoría Condicional` en la hoja de Movimiento Especial (activa campo de gatillo y etiqueta `Condicional`), más avisos específicos para `Inofensivo`, `Defensa absoluta`, `Encadenable` en Command Grab, `Destino seguro`, `Doble Golpe`/`Tri-ataque`, `Rompeguardias` y `Área`/`Rango`.
- **Perks numéricos activos y pasiva de combo**: Automatizados `+5` daño (`Potencia`, `Someter`, `Contraofensiva`), `+1` ataque (`Especialista en agarres`), `+1` Confianza al activar contraataque (`La Tortuga`), proyectiles imparables (`Trayectoria impredecible`), `+6` daño adicional en combos de 4+ golpes (`Experto en combos`), `+4` daño al superar Guardia por 4+ (`Golpes Demoledores`), `+2` al ataque tras completar combo en `Rushdown`, y aviso al repetir una acción con etiqueta `Combo`.
- **Vitalidad interactiva**: Botones en chat para aplicar curación (`Vigor` y `Sanador`) y pérdida de HP (`Desgastante`).

## [1.3.0] - 2026-12-14
### Arquitectura Oficial Foundry V14 (inspirada en `dnd5e`)
- Añadidos archivos índice (`_module.mjs`) en `module/data/`, `module/documents/`, `module/sheets/` y `module/hooks/`, exponiendo la API pública en `globalThis.wings`, `game.wings` y `CONFIG.WINGS`.
- Añadido `module/settings.mjs` con tres ajustes configurables de mundo: Guardia Automática (`autoGuard`), Confianza por Derrotar a 0 HP (`defeatConfidenceReward`) y Combate por Bandos (`sideBasedCombat`).
- Añadido `WingsCombat` (`module/documents/combat.mjs`) para combate por bandos sin tiradas de iniciativa (prioridad `2` Jugadores, `1` Enemigos) y anuncio en chat al iniciar nueva ronda.
- Añadidos `statusEffects` tácticos (`derribado`, `enCombo`, `aturdido`, `guardia`, `provocado`, `inconsciente`) con marcado automático de inconsciente al llegar a `0 HP`.
- Añadido `module/chat.mjs` y clases `.wor-chat-card` en `styles/wings.css` para tarjetas de chat tácticas unificadas.
- Añadido soporte de macros y arrastrar/soltar Movimientos Especiales a la Hotbar en `module/hooks/hotbar.mjs`.
- Añadido `prototypeToken` predeterminado (`actorLink: true`, barras HP/PA) en `_preCreate` para nuevos personajes.
- Añadido `CONTRIBUTING.md`.

## [1.2.0] - 2026-12-14
### Arquitectura y Repositorio
- Reestructuración modular del código en `module/` (`config.mjs`, `helpers.mjs`, `data/`, `documents/`, `sheets/`, `hooks/`) manteniendo carga nativa ES Modules en Foundry V14 sin bundlers.
- Extracción de estilos a `styles/wings.css` cargado globalmente mediante `system.json` (eliminando `<style>` embebido en plantillas `.hbs`).
- Organización de plantillas en `templates/actor/` y `templates/item/`.
- Añadidos `lang/es.json`, `LICENSE`, `package.json`, `tests/wings.test.mjs`, `.editorconfig`, `.gitattributes` y workflows de GitHub Actions (`ci.yml` y `release.yml`).
- Ajuste de `.application.wings.sheet .window-content` para que la barra lateral encaje de borde a borde en Foundry V14.

## [1.1.0] - 2026-12-13
### Reglas y Hojas
- Actualización completa al documento de reglas: combate por bandos sin iniciativa (`initiative: "0"`, recarga de PA al inicio de ronda), 7 arquetipos revisados, proficiencias en las 22 habilidades (`2d6` vs `2d6 + atributo`), Progresión `0-100` y Alas, Gimmicks, 14 Perks Generales + 84 Perks de Arquetipo, Movimientos de Ruptura y 4 categorías de Movimientos Especiales (`Contacto`, `Agarre`, `Proyectil`, `Contraataque`) con tipo `Libre` a `0 PA` y mitad de valor base.
- Añadida pestaña de Biografía completa.
- Rediseño de las hojas de Actor e Ítem con barra lateral fija, 6 pestañas y superficie clara legible.

## [1.0.2] - 2026-12-13
- Guardia automática al marcar Target y Parada/Parry manual desde el chat.
- Recompensa automática de `+2` Confianza al reducir un enemigo a `0 HP`.
- Colores de barras (PA amarillo, Confianza morado) y botones (Parada amarillo, Burla morado).
- Portadas editables para Movimientos Especiales.

## [1.0.1] - 2026-11-16
- Separación de tirada de ataque y tirada/aplicación de daño mediante botones en el chat (`renderChatMessageHTML`).

## [1.0.0] - 2026-11-14
- Lanzamiento inicial para Foundry VTT v14 con `TypeDataModel`, `ActorSheetV2`, `ItemSheetV2`, 7 arquetipos, combos, confianza, 22 habilidades y Medidor de Balanceo.
