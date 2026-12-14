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
          "system.combat.sprintBonus": 0,
          "system.combat.parriesThisRound": 0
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
        "system.combat.sprintBonus": 0
      });
    }
  });
}
