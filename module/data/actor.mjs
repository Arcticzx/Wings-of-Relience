import { WINGS_CONFIG } from "../config.mjs";
import { countPerk } from "../helpers.mjs";

const { TypeDataModel } = foundry.abstract;
const { ArrayField, BooleanField, NumberField, SchemaField, StringField } = foundry.data.fields;

function makeAttributeField(label) {
  const { minAttribute, maxAttribute } = WINGS_CONFIG.combatRules;
  return new SchemaField({
    value: new NumberField({ required: true, integer: true, min: minAttribute, max: maxAttribute, initial: 0 }),
    label: new StringField({ initial: label })
  });
}

function makeSkillProficiencySchema() {
  const fields = {};
  for (const key of Object.keys(WINGS_CONFIG.skills)) {
    fields[key] = new BooleanField({ initial: false });
  }
  return new SchemaField(fields);
}

/**
 * Modelo de datos V14 para Personajes y PNJs.
 */
export class WingsActorDataModel extends TypeDataModel {
  static defineSchema() {
    const { basePA, maxConfidence } = WINGS_CONFIG.combatRules;
    return {
      archetype: new StringField({ initial: "" }),
      attributes: new SchemaField({
        might: makeAttributeField(WINGS_CONFIG.attributes.might.label),
        agility: makeAttributeField(WINGS_CONFIG.attributes.agility.label),
        technique: makeAttributeField(WINGS_CONFIG.attributes.technique.label),
        will: makeAttributeField(WINGS_CONFIG.attributes.will.label),
        wits: makeAttributeField(WINGS_CONFIG.attributes.wits.label),
        presence: makeAttributeField(WINGS_CONFIG.attributes.presence.label)
      }),
      skillProficiencies: makeSkillProficiencySchema(),
      resources: new SchemaField({
        hp: new SchemaField({
          value: new NumberField({ required: true, integer: true, initial: 100 }),
          max: new NumberField({ required: true, integer: true, initial: 100 })
        }),
        pa: new SchemaField({
          value: new NumberField({ required: true, integer: true, min: 0, initial: basePA }),
          max: new NumberField({ required: true, integer: true, min: 0, initial: basePA })
        }),
        confidence: new SchemaField({
          value: new NumberField({ required: true, integer: true, min: 0, max: maxConfidence, initial: 0 }),
          max: new NumberField({ required: true, integer: true, min: 0, max: maxConfidence, initial: maxConfidence })
        })
      }),
      progression: new SchemaField({
        progress: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
        wings: new NumberField({ required: true, integer: true, min: 0, initial: 0 })
      }),
      gimmicks: new ArrayField(
        new SchemaField({
          name: new StringField({ initial: "" }),
          description: new StringField({ initial: "" })
        }),
        { initial: [] }
      ),
      perks: new ArrayField(new StringField({ blank: false }), { initial: [] }),
      ruptureMoves: new ArrayField(
        new SchemaField({
          name: new StringField({ initial: "Nuevo Movimiento de Ruptura" }),
          confidenceCost: new NumberField({ required: true, integer: true, min: 1, max: 10, initial: 3 }),
          trigger: new StringField({ initial: "" }),
          description: new StringField({ initial: "" })
        }),
        { initial: [] }
      ),
      biography: new SchemaField({
        height: new StringField({ initial: "" }),
        weight: new StringField({ initial: "" }),
        age: new StringField({ initial: "" }),
        gender: new StringField({ initial: "" }),
        nationality: new StringField({ initial: "" }),
        origin: new StringField({ initial: "" }),
        affiliation: new StringField({ initial: "" }),
        appearance: new StringField({ initial: "" }),
        backstory: new StringField({ initial: "" }),
        personality: new StringField({ initial: "" }),
        notes: new StringField({ initial: "" })
      }),
      combat: new SchemaField({
        inCombo: new BooleanField({ initial: false }),
        comboHits: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
        cancelNextFinisher: new BooleanField({ initial: false }),
        sprintBonus: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
        parriesThisRound: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
        rushdownBonusReady: new BooleanField({ initial: false }),
        lastComboActionKey: new StringField({ initial: "" }),
        attackStat: new StringField({ initial: "technique" }),
        lastRollFormula: new StringField({ initial: "" }),
        lastRollLabel: new StringField({ initial: "" })
      })
    };
  }

  prepareDerivedData() {
    for (const [key, meta] of Object.entries(WINGS_CONFIG.attributes)) {
      if (this.attributes[key]) {
        this.attributes[key].label = meta.label;
      }
    }

    const perks = [];
    const perkCounts = new Map();
    if (this.parent?.items) {
      const itemsIter = typeof this.parent.items.values === "function"
        ? this.parent.items.values()
        : this.parent.items;
      for (const item of itemsIter) {
        if (item?.type !== "perk") continue;
        const key = item.system?.perkKey;
        if (!key) continue;
        perks.push(key);
        perkCounts.set(key, (perkCounts.get(key) || 0) + 1);
      }
    }
    if (Array.isArray(this.perks)) {
      for (const key of this.perks) {
        if (!key) continue;
        perks.push(key);
        perkCounts.set(key, (perkCounts.get(key) || 0) + 1);
      }
    }
    this.activePerkKeys = perks;
    const hasRobusto = perkCounts.has("robusto");
    const hasPasoLigero = perkCounts.has("pasoLigero");
    const hasEspiritu = perkCounts.has("espirituDeLucha");
    const hasConstruido = perkCounts.has("construidoDiferente");
    const hasEscudero = perkCounts.has("escudero");
    const hasReflejos = perkCounts.has("reflejos");
    const polifaceticoCount = perkCounts.get("polifacetico") || 0;
    const aprendizajeCount = Math.min(3, perkCounts.get("aprendizaje") || 0);
    const audazCount = Math.min(3, perkCounts.get("audaz") || 0);

    this.resources.hp.max = WINGS_CONFIG.derivedStats.calcMaxHP(this.attributes, hasRobusto);
    this.resources.pa.max = WINGS_CONFIG.derivedStats.calcMaxPA(this.archetype, hasEspiritu);
    this.resources.confidence.max = WINGS_CONFIG.combatRules.maxConfidence;

    const baseVM = WINGS_CONFIG.derivedStats.calcVM(this.attributes, hasPasoLigero);
    const sprintBonus = this.combat.sprintBonus || 0;
    const extraMitigation = this.combat.inCombo
      ? Math.min(
          WINGS_CONFIG.combatRules.comboMitigationMax,
          Math.max(0, (this.combat.comboHits - 1) * WINGS_CONFIG.combatRules.comboMitigationPerHit)
        )
      : 0;

    const proficientSkillCount = Object.values(this.skillProficiencies || {}).filter(Boolean).length;
    const maxSkills = WINGS_CONFIG.combatRules.baseMaxSkills
      + Math.floor(Math.max(0, this.attributes.wits.value) / 2)
      + polifaceticoCount;
    const maxSpecialMoves = WINGS_CONFIG.combatRules.baseMaxSpecialMoves
      + Math.floor(Math.max(0, this.attributes.technique.value) / 2)
      + aprendizajeCount;
    const maxRuptureMoves = WINGS_CONFIG.combatRules.baseMaxRuptureMoves + audazCount;

    this.derived = {
      vm: baseVM,
      turnVM: baseVM + sprintBonus,
      mt: WINGS_CONFIG.derivedStats.calcMT(this.attributes, hasConstruido),
      guardMod: this.attributes.technique.value,
      parryDie: hasEscudero ? WINGS_CONFIG.combatRules.escuderoParryDie : WINGS_CONFIG.combatRules.parryBonusDie,
      parryBonus: hasReflejos ? 1 : 0,
      comboMitigation: extraMitigation,
      proficientSkillCount,
      maxSkills,
      maxSpecialMoves,
      maxRuptureMoves,
      progressPercent: Math.max(0, Math.min(100, Math.round((this.progression.progress / WINGS_CONFIG.combatRules.progressPerWing) * 100)))
    };
  }
}
