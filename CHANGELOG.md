# Changelog

Todos los cambios relevantes de **The Wings of Relience** se documentan en este archivo bajo el esquema pre-1.0 (`0.X.Y`).

## [0.4.2] - 2026-12-17 (Manifiesto Foundry: 1.4.2)
### Correcciones de Rendimiento, Diálogo y Reglas de Movimientos Especiales
- **Rendimiento del panel de Actores**: Eliminado `@import` externo bloqueante, añadidos `content-visibility: auto` en `.directory-item.actor` y `loading="lazy" decoding="async"` en miniaturas/portadas (incluyendo hook `renderActorDirectory`), reemplazados selectores `:has()` y `filter` costosos, optimizado `prepareDerivedData()` a un único recorrido y sincronizados los tokens al iniciar por lotes (`Actor.updateDocuments` / `scene.updateEmbeddedDocuments`).
- **Contraste del selector de `Propiedad`**: Forzado fondo claro `#f1f3f6`/`#ffffff` y texto oscuro `#171d27` en `.wor-prop-dialog` para evitar texto crema invisible sobre fondo blanco en tema oscuro.
- **Etiquetas únicas en Movimientos Especiales**: Eliminada la etiqueta duplicada de categoría en las tarjetas de la ficha y deduplicado `computedTags`.
- **Bloqueo de Rango en Contacto y Agarre**: `Agarre` bloquea todas las propiedades de Rango/Área, y `Contacto` solo permite `Rango (2 casillas)` (`rango2`), ocultando `Rango 5`, `Rango 10` y `Global` en los desplegables y validando al guardar.

## [0.4.1] - 2026-12-14 (Manifiesto Foundry: 1.4.1)
### Correcciones de Playtest
- **Retratos, portadas e iconos editables (`editImage`)**: Añadida la acción `editImage` (`openSheetImagePicker`) en `WingsActorSheet`, `WingsSpecialMoveSheet` y `WingsPerkSheet` para abrir el FilePicker de Foundry V14 al hacer clic en retratos, portadas o iconos.
- **Sincronización de Token <-> Hoja**: `WingsActor` sincroniza `prototypeToken.texture.src`, `prototypeToken.name` y los tokens vinculados en escena (`_preCreate`, `_preUpdate`, `_onUpdate`); además `syncCharacterTokens()` vincula personajes y tokens ya existentes (`actorLink: true`, barras HP/PA y retrato) al iniciar el mundo como DJ.
- **Perk `Propiedad` unificado**: Consolidadas las 9 propiedades desbloqueables bajo el único perk `Propiedad`, que abre un diálogo selector (`promptPropertyPerkSelection`) para elegir cuál propiedad desbloquear; eliminadas las entradas redundantes del compendio y las etiquetas repetidas `[General] [General]`.

## [0.4.0] - 2026-12-14 (Manifiesto Foundry: 1.4.0)
### Reglas v0.4, Hoja Multi-Pestaña, Compendio de Perks y Arquitectura Modular
- **Reglas del documento v0.4 y mecánicas jugables activas**: Combate por bandos sin iniciativa (`WingsCombat`, recarga de PA al inicio de ronda y anuncio en chat), 7 arquetipos revisados, proficiencias en las 22 habilidades (`2d6` vs `2d6 + atributo`), Progresión `0-100` y Alas, Gimmicks, Movimientos de Ruptura y 4 categorías de Movimientos Especiales (`Contacto`, `Agarre`, `Proyectil`, `Contraataque`) con tipo `Libre` a `0 PA` y subcategoría `Condicional` + validaciones de Tabla 2/3.
- **Combate interactivo completo**: Parada manual con contra-reacción directa (`Lanzamiento` / `Ataque en Carrera` por 1 PA), aplicación y validación automática de estado `derribado` (`Lanzamiento`, `Derribador`, `Patear el suelo`), tirada enfrentada de `Command Grab` desde el chat (`Agilidad` / `Poder`), pasiva `Rushdown` (`+2`), aviso por repetir acción `Combo`, perks numéricos activos y botones de vitalidad (`Vigor`, `Sanador`, `Desgastante`).
- **Compendio y Tienda de Perks (`type: "perk"`)**: Los 98 perks (14 Generales + 84 de Arquetipo) ahora son Ítems propios sembrados automáticamente en el compendio `wings-of-relience.perks` al iniciar el mundo como DJ, con buscador y compra directa (`WingsPerkBrowser`) desde la ficha de personaje y soporte de arrastrar/soltar.
- **Rediseño visual y biografía**: Barra lateral fija (barras de PA en amarillo, Confianza en morado), 6 pestañas (incluyendo Biografía completa) y portadas editables para Movimientos Especiales.
- **Arquitectura modular Foundry V14**: Separación en `module/` (`_module.mjs`, `config.mjs`, `compendium.mjs`, `helpers.mjs`, `chat.mjs`, `settings.mjs`, `data/`, `documents/`, `sheets/`, `hooks/`), `styles/wings.css`, `lang/es.json`, estados tácticos (`statusEffects`), macros Hotbar, CI de GitHub y suite de pruebas en Node.js.

## [0.3.0] - 2026-12-13
- Guardia automática al marcar Target y Parada manual desde el chat.
- Recompensa automática de `+2` Confianza al reducir un enemigo a `0 HP`.
- Colores de barras (PA amarillo, Confianza morado) y botones (Parada amarillo, Burla morado), más portadas editables en Movimientos Especiales.

## [0.2.0] - 2026-11-16
- Separación de tirada de ataque y tirada/aplicación de daño mediante botones en el chat (`renderChatMessageHTML`).

## [0.1.0] - 2026-11-14
- Prototipo inicial para Foundry VTT v14 con `TypeDataModel`, `ActorSheetV2`, `ItemSheetV2`, 7 arquetipos, combos, Confianza, 22 habilidades y Medidor de Balanceo.
