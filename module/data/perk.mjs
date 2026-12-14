import { WINGS_CONFIG } from "../config.mjs";

const { TypeDataModel } = foundry.abstract;
const { BooleanField, NumberField, StringField } = foundry.data.fields;

/**
 * Modelo de datos V14 para Ítems de Perk (`type: "perk"`).
 */
export class WingsPerkDataModel extends TypeDataModel {
  static defineSchema() {
    return {
      perkKey: new StringField({ initial: "" }),
      category: new StringField({
        required: true,
        initial: "general",
        choices: ["general", "archetype"]
      }),
      archetype: new StringField({ initial: "" }),
      tier: new NumberField({ required: true, integer: true, min: 0, max: 3, initial: 0 }),
      repeatable: new BooleanField({ initial: false }),
      maxStacks: new NumberField({ required: true, integer: true, min: 1, max: 99, initial: 1 }),
      wingCost: new NumberField({ required: true, integer: true, min: 0, initial: 1 }),
      effectSummary: new StringField({ initial: "" }),
      isAutomated: new BooleanField({ initial: false }),
      description: new StringField({ initial: "" })
    };
  }

  prepareDerivedData() {
    this.sourceLabel = this.category === "archetype"
      ? (WINGS_CONFIG.archetypes[this.archetype]?.label || this.archetype || "Arquetipo")
      : "General";
    this.tierLabel = this.tier > 0 ? `Tier ${this.tier}` : "General";
  }
}
