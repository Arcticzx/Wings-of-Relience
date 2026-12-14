import { WINGS_CONFIG } from "../config.mjs";
import { evaluateSpecialMoveBalance } from "../helpers.mjs";

const { TypeDataModel } = foundry.abstract;
const { ArrayField, BooleanField, NumberField, StringField } = foundry.data.fields;

/**
 * Modelo de datos V14 para Movimientos Especiales (`specialMove` / `item`).
 */
export class WingsSpecialMoveDataModel extends TypeDataModel {
  static defineSchema() {
    return {
      moveType: new StringField({
        required: true,
        initial: "inmediato",
        choices: Object.keys(WINGS_CONFIG.specialMoveTypes)
      }),
      category: new StringField({
        required: true,
        initial: "contacto",
        choices: Object.keys(WINGS_CONFIG.specialMoveCategories)
      }),
      trigger: new StringField({ initial: "" }),
      isConditional: new BooleanField({ initial: false }),
      isProjectile: new BooleanField({ initial: false }),
      properties: new ArrayField(new StringField({ blank: false }), { initial: [] }),
      paCost: new NumberField({ required: true, integer: true, min: 0, initial: 2 }),
      damageBase: new NumberField({ required: true, integer: true, min: 0, initial: 18 }),
      tags: new StringField({ initial: "Inmediato · Contacto" }),
      description: new StringField({ initial: "" })
    };
  }

  prepareDerivedData() {
    const evalResult = evaluateSpecialMoveBalance(
      this.moveType,
      this.category,
      this.properties,
      this.isProjectile,
      this.isConditional
    );
    this.effectiveCategory = evalResult.effectiveCategory;
    this.paCost = evalResult.paCost;
    this.damageBase = evalResult.damageBase;
    this.supportBase = evalResult.supportBase;
    this.perHitDamageBase = evalResult.perHitDamageBase;
    this.hitCount = evalResult.hitCount;
    this.isMultiple = evalResult.isMultiple;
    this.isInofensivo = evalResult.isInofensivo;
    this.computedTags = evalResult.computedTags;
    this.tags = evalResult.computedTags.join(" · ");
    this.validationWarnings = evalResult.warnings;
    this.conditionalNotes = evalResult.conditionalNotes;
    this.balance = {
      ...evalResult.tier,
      rawPoints: evalResult.rawPoints,
      clampedPoints: evalResult.clampedPoints,
      isClamped: evalResult.isClamped
    };
  }
}
