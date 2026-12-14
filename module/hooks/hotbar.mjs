/**
 * Ejecuta un Movimiento Especial del actor controlado/seleccionado por su nombre desde macro.
 */
export async function rollSpecialMoveMacro(itemName) {
  const speaker = ChatMessage?.getSpeaker?.({}) ?? {};
  let actor;
  if (speaker.actor) actor = game.actors?.get?.(speaker.actor);
  if (!actor) actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user?.character;
  if (!actor) {
    return ui?.notifications?.warn?.("Selecciona un token o asigna un personaje para ejecutar la macro.");
  }

  const item = [...(actor.items?.values?.() || [])].find(
    (i) => i.type === "specialMove" && i.name === itemName
  );
  if (!item) {
    return ui?.notifications?.warn?.(`${actor.name} no posee el Movimiento Especial '${itemName}'.`);
  }
  return actor.useSpecialMove(item.id);
}

/**
 * Ejecuta una Acción Universal del actor controlado/seleccionado desde macro.
 */
export async function useUniversalActionMacro(actionKey) {
  const speaker = ChatMessage?.getSpeaker?.({}) ?? {};
  let actor;
  if (speaker.actor) actor = game.actors?.get?.(speaker.actor);
  if (!actor) actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user?.character;
  if (!actor) {
    return ui?.notifications?.warn?.("Selecciona un token o asigna un personaje para ejecutar la acción.");
  }
  return actor.useUniversalAction(actionKey);
}

/**
 * Registra arrastrar y soltar de Movimientos Especiales hacia la barra de macros (Hotbar).
 */
export function registerHotbarHooks() {
  Hooks.on("hotbarDrop", (bar, data, slot) => {
    if (data?.type !== "Item" || !data?.uuid) return;
    const syncDoc = typeof fromUuidSync === "function" ? fromUuidSync(data.uuid) : null;
    if (syncDoc && syncDoc.type !== "specialMove") return;

    (async () => {
      const item = typeof fromUuid === "function" ? await fromUuid(data.uuid) : null;
      if (!item || item.type !== "specialMove") return;

      const command = `game.wings.macros.rollSpecialMove(${JSON.stringify(item.name)});`;
      let macro = game.macros?.find?.((m) => m.name === item.name && m.command === command);
      if (!macro && typeof Macro?.create === "function") {
        macro = await Macro.create({
          name: item.name,
          type: "script",
          img: item.img,
          command,
          flags: { "wings-of-relience.specialMoveMacro": true }
        });
      }
      if (macro && typeof game.user?.assignHotbarMacro === "function") {
        await game.user.assignHotbarMacro(macro, slot);
      }
    })();

    return false;
  });
}
