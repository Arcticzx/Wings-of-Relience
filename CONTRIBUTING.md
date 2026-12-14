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

4. **Versionado (`0.X.Y` oficial / `1.X.Y` en manifiesto Foundry)**:
   - Oficialmente el sistema usa `0.X.Y`: el primer dígito permanece en `0` mientras esté en desarrollo previo a `1.0.0`, el segundo (`0.X.0`) representa versiones mayores (por ejemplo `0.4.0`, `0.10.0`), y el tercero (`0.X.Y`) correcciones o extras menores (por ejemplo `0.4.1`, `0.9.2` -> `0.9.3`).
   - Técnicamente `system.json` y `package.json` mantienen el equivalente `1.X.Y` (`1.4.0` para la oficial `0.4.0`) para permitir actualizaciones en instalaciones de Foundry ya desplegadas.
   - No incrementar la versión por cada commit intermedio que forme parte de la misma actualización.

## Verificación antes de hacer PR / Push

Ejecuta la suite de pruebas en Node.js:

```bash
node tests/wings.test.mjs
```

Asegúrate de que todos los tests pasen sin errores y actualiza `CHANGELOG.md` y la versión en `system.json` + `package.json` cuando corresponda.
