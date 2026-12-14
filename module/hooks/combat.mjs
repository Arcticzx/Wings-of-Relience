import { renderChatCard } from "../chat.mjs";

/**
 * Registra los hooks de rondas y turnos de combate (recarga de PA y reinicio de combos).
 */
export function registerCombatHooks() {
  Hooks.on("updateCombat", async (combat, updateData) => {
    if (!game.user.isGM) return;

    // Al iniciar una nueva ronda, todos los combatientes recargan PA (Confianza persiste siempre).
    if ("round" in updateData && combat.combatants) {
      for (const c of combat.combatants) {
        if (!c?.actor) continue;
        await c.actor.update({
          "system.resources.pa.value": c.actor.system.resources.pa.max,
          "system.combat.inCombo": false,
          "system.combat.comboHits": 0,
          "system.combat.cancelNextFinisher": false,
          "system.combat.lastComboActionKey": "",
          "system.combat.sprintBonus": 0,
          "system.combat.parriesThisRound": 0
        });
      }

      if (typeof ChatMessage?.create === "function") {
        const roundLabel = combat.round ?? updateData.round ?? "";
        await ChatMessage.create({
          content: renderChatCard({
            title: `Ronda ${roundLabel}`,
            subtitle: "Recarga de PA",
            tone: "round",
            bodyHtml: "<p>PA recargados al máximo para todos los combatientes y contadores de combo reiniciados. Determinen el orden de acción de su bando.</p>"
          })
        });
      }
      return;
    }

    if ("turn" in updateData && combat.combatant?.actor) {
      const actor = combat.combatant.actor;
      await actor.update({
        "system.combat.inCombo": false,
        "system.combat.comboHits": 0,
        "system.combat.cancelNextFinisher": false,
        "system.combat.lastComboActionKey": "",
        "system.combat.sprintBonus": 0
      });
    }
  });
}
