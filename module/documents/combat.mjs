import { getSetting } from "../settings.mjs";

/**
 * Documento Combat adaptado a Wings of Relience:
 * En combate por bandos (por defecto) asigna prioridad fija sin tirar iniciativa
 * (2 para Jugadores, 1 para PNJs/Enemigos) según la regla del sistema.
 */
export class WingsCombat extends Combat {
  async rollInitiative(ids, options = {}) {
    if (!getSetting("sideBasedCombat", true)) {
      return super.rollInitiative(ids, options);
    }

    const idList = typeof ids === "string" ? [ids] : [...(ids || [])];
    const updates = idList.map((id) => {
      const combatant = this.combatants?.get?.(id);
      const priority = combatant?.actor?.type === "character" ? 2 : 1;
      return { _id: id, initiative: priority };
    });

    if (updates.length && typeof this.updateEmbeddedDocuments === "function") {
      await this.updateEmbeddedDocuments("Combatant", updates);
    }
    return this;
  }

  async rollAll(options = {}) {
    const ids = [];
    const iterable = typeof this.combatants?.values === "function"
      ? this.combatants.values()
      : (this.combatants || []);
    for (const c of iterable) {
      if (c?.id) ids.push(c.id);
    }
    return this.rollInitiative(ids, options);
  }
}
