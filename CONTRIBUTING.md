# Guía de Contribución

Gracias por contribuir a **The Wings of Relience** para **Foundry VTT v14**.

## Reglas Técnicas del Proyecto

1. **APIs nativas de Foundry VTT v14**:
   - Usar `TypeDataModel` en `module/data/` (no `template.json`).
   - Usar `ActorSheetV2`, `ItemSheetV2` y `HandlebarsApplicationMixin` con `tag: "form"` (sin `ActorSheet` v1 ni jQuery).
   - Evitar `{{selectOptions}}` en plantillas `.hbs` (usar `<option>` estándar con `{{#if selected}}selected{{/if}}`).
   - Todas las importaciones relativas ES Modules deben incluir la extensión `.mjs`.
   - Mantener carga directa sin bundler ni pasos de compilación para que el Manifest URL y `git pull` en servidores Linux funcionen al instante.

2. **Reglas y Números en `WINGS_CONFIG`**:
   - Todas las fórmulas, costos de PA, dados de arquetipo, atributos, perks y propiedades de Movimientos Especiales viven centralizados en `module/config.mjs`.

3. **Sin Emojis ni Estilos Inline en Plantillas**:
   - Las hojas HTML en `templates/` no deben incluir bloques `<style>`, `<form>` anidados ni emojis. Todos los estilos van en `styles/wings.css`.

## Verificación antes de hacer PR / Push

Ejecuta la suite de pruebas en Node.js:

```bash
node tests/wings.test.mjs
```

Asegúrate de que todos los tests pasen sin errores y actualiza `CHANGELOG.md` y la versión en `system.json` + `package.json` cuando corresponda.
