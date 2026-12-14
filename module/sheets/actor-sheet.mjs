import { AUTOMATED_PERK_EFFECTS, PERKS_PACK_ID, promptPropertyPerkSelection } from "../compendium.mjs";
import { WINGS_CONFIG } from "../config.mjs";
import {
  formatSignedTerm,
  getArchetypeAttackDie,
  lookupPerkMetadata,
  normalizePropertyKey
} from "../helpers.mjs";
import { openSheetImagePicker } from "./image-picker.mjs";
import { WingsPerkBrowser } from "./perk-browser.mjs";

const { ActorSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Hoja de Personaje V2 (Foundry V14) multi-pestaña con barra lateral persistente.
 */
export class WingsActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["wings", "sheet", "actor"],
    tag: "form",
    position: { width: 880, height: 740 },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      rollAttr: WingsActorSheet.#onRollAttr,
      rollSkill: WingsActorSheet.#onRollSkill,
      rollGuard: WingsActorSheet.#onRollGuard,
      rollParry: WingsActorSheet.#onRollParry,
      useAction: WingsActorSheet.#onUseAction,
      useBurla: WingsActorSheet.#onUseBurla,
      useQuiebre: WingsActorSheet.#onUseQuiebre,
      useReroll: WingsActorSheet.#onUseReroll,
      useCancel: WingsActorSheet.#onUseCancel,
      resetPA: WingsActorSheet.#onResetPA,
      createSpecial: WingsActorSheet.#onCreateSpecial,
      useSpecial: WingsActorSheet.#onUseSpecial,
      editImage: WingsActorSheet.#onEditImage,
      editItem: WingsActorSheet.#onEditItem,
      editSpecialImage: WingsActorSheet.#onEditSpecialImage,
      deleteItem: WingsActorSheet.#onDeleteItem,
      addGimmick: WingsActorSheet.#onAddGimmick,
      removeGimmick: WingsActorSheet.#onRemoveGimmick,
      openPerkBrowser: WingsActorSheet.#onOpenPerkBrowser,
      openPerkCompendium: WingsActorSheet.#onOpenPerkCompendium,
      editPerkItem: WingsActorSheet.#onEditPerkItem,
      removePerk: WingsActorSheet.#onRemovePerk,
      claimWing: WingsActorSheet.#onClaimWing,
      addRupture: WingsActorSheet.#onAddRupture,
      useRupture: WingsActorSheet.#onUseRupture,
      deleteRupture: WingsActorSheet.#onDeleteRupture
    }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "character", label: "Personaje" },
        { id: "actions", label: "Acciones" },
        { id: "specials", label: "Especiales" },
        { id: "skills", label: "Habilidades" },
        { id: "perks", label: "Perks" },
        { id: "biography", label: "Biografía" }
      ],
      initial: "character"
    }
  };

  static PARTS = {
    sheet: {
      template: "systems/wings-of-relience/templates/actor/actor-sheet.hbs",
      scrollable: [".wor-content"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.document.system;
    const attrs = sys.attributes;

    context.actor = this.document;
    context.system = sys;
    context.tabs = this._prepareTabs("primary");

    context.isAtkTechnique = sys.combat.attackStat === "technique";
    context.isAtkMight = sys.combat.attackStat === "might";
    context.isAtkAgility = sys.combat.attackStat === "agility";

    context.attributeList = Object.entries(WINGS_CONFIG.attributes).map(([key, meta]) => {
      const val = attrs[key]?.value ?? 0;
      return {
        key,
        label: meta.label,
        short: meta.short,
        description: meta.description,
        value: val,
        formatted: val >= 0 ? `+${val}` : `${val}`
      };
    });

    const selectedArch = sys.archetype || "";
    context.archetypeOptions = [
      { value: "", label: "— Seleccionar Arquetipo —", selected: selectedArch === "" },
      ...Object.entries(WINGS_CONFIG.archetypes).map(([key, arch]) => ({
        value: key,
        label: arch.label,
        selected: selectedArch === key
      }))
    ];

    const activeArch = WINGS_CONFIG.archetypes[selectedArch] || null;
    context.activeArchetype = activeArch
      ? {
          ...activeArch,
          diceDisplay: {
            ligero: getArchetypeAttackDie(selectedArch, "ligero"),
            medio: getArchetypeAttackDie(selectedArch, "medio"),
            pesado: getArchetypeAttackDie(selectedArch, "pesado"),
            lanzamiento: getArchetypeAttackDie(selectedArch, "lanzamiento")
          }
        }
      : null;

    const activePerks = sys.activePerkKeys || sys.perks || [];
    const hasPunosVeloces = activePerks.includes("punosVeloces");
    context.universalActions = Object.entries(WINGS_CONFIG.universalActions).map(([key, action]) => {
      const hasComboDiscount = sys.combat.inCombo && action.tags.includes("Combo");
      const effectiveCost = hasComboDiscount
        ? Math.max(WINGS_CONFIG.combatRules.minPACost, action.paCost - WINGS_CONFIG.combatRules.comboPACostReduction)
        : action.paCost;
      const archDie = action.archetypeDieKey ? getArchetypeAttackDie(selectedArch, action.archetypeDieKey) : null;
      const extraPunos = key === "ligero" && hasPunosVeloces ? 2 : 0;
      const dmgPreview = action.isAttack
        ? `${archDie ? `${archDie} + ` : ""}${action.dmgFlat(attrs) + extraPunos}${sys.combat.inCombo && action.tags.includes("Remate") ? ` + ${WINGS_CONFIG.combatRules.finisherBonusDamage}` : ""}`
        : null;

      return {
        key,
        name: action.name,
        paCost: effectiveCost,
        baseCost: action.paCost,
        discounted: effectiveCost < action.paCost,
        isAttack: action.isAttack,
        tags: action.tags,
        dmgPreview,
        effectText: typeof action.effectText === "function" ? action.effectText(attrs) : action.effectText
      };
    });

    context.hpPercent = Math.max(0, Math.min(100, Math.round((sys.resources.hp.value / Math.max(1, sys.resources.hp.max)) * 100)));
    context.paSegments = Array.from({ length: Math.max(1, sys.resources.pa.max) }, (_, i) => ({
      active: i < sys.resources.pa.value
    }));
    context.confidenceSegments = Array.from({ length: WINGS_CONFIG.combatRules.maxConfidence }, (_, i) => ({
      active: i < sys.resources.confidence.value
    }));

    context.skillsList = Object.entries(WINGS_CONFIG.skills).map(([key, skill]) => {
      const proficient = Boolean(sys.skillProficiencies?.[key]);
      const attrVal = attrs[skill.attr]?.value ?? 0;
      return {
        key,
        name: skill.name,
        proficient,
        attrShort: WINGS_CONFIG.attributes[skill.attr]?.short || skill.attr,
        rollPreview: proficient ? `2d6 ${formatSignedTerm(attrVal)}` : "2d6",
        description: skill.description
      };
    });

    context.specialMoves = this.document.items
      .filter((i) => i.type === "specialMove")
      .map((item) => {
        const cat = item.system.effectiveCategory || item.system.category || "contacto";
        const isZoonerCombo = selectedArch === "zooner" && cat === "proyectil";
        const props = (item.system.properties || []).map(normalizePropertyKey);
        const isComboMove = props.includes("encadenable") || isZoonerCombo;
        const baseCost = item.system.moveType === "libre" ? 0 : item.system.paCost;
        const effectiveCost = baseCost === 0
          ? 0
          : (sys.combat.inCombo && isComboMove
            ? Math.max(WINGS_CONFIG.combatRules.minPACost, baseCost - WINGS_CONFIG.combatRules.comboPACostReduction)
            : baseCost);
        return {
          id: item.id,
          name: item.name,
          img: item.img,
          categoryLabel: WINGS_CONFIG.specialMoveCategories[cat]?.label || cat,
          system: item.system,
          effectiveCost,
          discounted: effectiveCost < baseCost
        };
      });

    const embeddedPerks = this.document.items
      .filter((i) => i.type === "perk")
      .map((item) => {
        const pSys = item.system;
        const autoSummary = pSys.effectSummary || AUTOMATED_PERK_EFFECTS[pSys.perkKey]?.effectSummary || "";
        const source = pSys.sourceLabel || (pSys.category === "archetype" ? (WINGS_CONFIG.archetypes[pSys.archetype]?.label || pSys.archetype) : "General");
        const tierLabel = pSys.tierLabel || (pSys.tier ? `Tier ${pSys.tier}` : "General");
        return {
          itemId: item.id,
          img: item.img || "icons/svg/upgrade.svg",
          label: item.name,
          source,
          tierLabel,
          showTierTag: Boolean(tierLabel && tierLabel !== source),
          effectSummary: autoSummary,
          isAutomated: Boolean(pSys.isAutomated || AUTOMATED_PERK_EFFECTS[pSys.perkKey]),
          description: pSys.description || ""
        };
      });

    const legacyPerks = (sys.perks || []).map((key, index) => {
      const meta = lookupPerkMetadata(key);
      const autoSummary = AUTOMATED_PERK_EFFECTS[key]?.effectSummary || "";
      const source = meta?.source || "General";
      const tierLabel = meta?.tier ? `Tier ${meta.tier}` : "General";
      return {
        legacyIndex: index,
        img: "icons/svg/upgrade.svg",
        label: meta?.label || key,
        source,
        tierLabel,
        showTierTag: Boolean(tierLabel && tierLabel !== source),
        effectSummary: autoSummary,
        isAutomated: Boolean(autoSummary),
        description: meta?.description || ""
      };
    });

    context.ownedPerks = [...embeddedPerks, ...legacyPerks];

    context.canClaimWing = sys.progression.progress >= WINGS_CONFIG.combatRules.progressPerWing;
    context.burlaGain = activePerks.includes("elHeroeDeLosNinos")
      ? WINGS_CONFIG.combatRules.burlaHeroeConfidenceGain
      : WINGS_CONFIG.combatRules.burlaConfidenceGain;
    context.combatRules = WINGS_CONFIG.combatRules;
    return context;
  }

  _prepareSubmitData(event, form, formData, updateData = {}) {
    const data = super._prepareSubmitData(event, form, formData, updateData);

    if (data.system?.combat && "inCombo" in data.system.combat && !data.system.combat.inCombo) {
      data.system.combat.comboHits = 0;
      data.system.combat.cancelNextFinisher = false;
      data.system.combat.lastComboActionKey = "";
    }

    if (data.system?.archetype !== undefined && data.system.archetype !== this.document.system.archetype) {
      const curPA = this.document.system.resources.pa;
      if (curPA.value === curPA.max) {
        const hasEspiritu = (this.document.system.activePerkKeys || this.document.system.perks || []).includes("espirituDeLucha");
        data.system.resources = data.system.resources || {};
        data.system.resources.pa = data.system.resources.pa || {};
        data.system.resources.pa.value = WINGS_CONFIG.derivedStats.calcMaxPA(data.system.archetype, hasEspiritu);
      }
    }

    // Convertir objetos indexados (0, 1, 2) a arrays limpios para ArrayField
    if (data.system?.gimmicks && !Array.isArray(data.system.gimmicks)) {
      data.system.gimmicks = Object.keys(data.system.gimmicks)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => data.system.gimmicks[k]);
    }
    if (data.system?.ruptureMoves && !Array.isArray(data.system.ruptureMoves)) {
      data.system.ruptureMoves = Object.keys(data.system.ruptureMoves)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => data.system.ruptureMoves[k]);
    }

    // Auto-rollover de Progreso (100 -> +1 Ala)
    if (data.system?.progression && typeof data.system.progression.progress === "number") {
      const step = WINGS_CONFIG.combatRules.progressPerWing;
      if (data.system.progression.progress >= step) {
        const gained = Math.floor(data.system.progression.progress / step);
        const curWings = typeof data.system.progression.wings === "number"
          ? data.system.progression.wings
          : this.document.system.progression.wings;
        data.system.progression.wings = curWings + gained;
        data.system.progression.progress = data.system.progression.progress % step;
      }
    }

    return data;
  }

  static async #onRollAttr(event, target) {
    await this.document.rollAttribute(target.dataset.attr);
  }

  static async #onRollSkill(event, target) {
    await this.document.rollSkill(target.dataset.skill);
  }

  static async #onRollGuard() {
    await this.document.rollDefense(false);
  }

  static async #onRollParry() {
    await this.document.rollDefense(true);
  }

  static async #onUseAction(event, target) {
    await this.document.useUniversalAction(target.dataset.actionKey);
  }

  static async #onUseBurla() {
    await this.document.useBurla();
  }

  static async #onUseQuiebre() {
    await this.document.useQuiebre();
  }

  static async #onUseReroll() {
    await this.document.useReroll();
  }

  static async #onUseCancel() {
    await this.document.useCancel();
  }

  static async #onResetPA() {
    await this.document.update({
      "system.resources.pa.value": this.document.system.resources.pa.max,
      "system.combat.inCombo": false,
      "system.combat.comboHits": 0,
      "system.combat.cancelNextFinisher": false,
      "system.combat.lastComboActionKey": "",
      "system.combat.sprintBonus": 0,
      "system.combat.parriesThisRound": 0
    });
  }

  static async #onCreateSpecial() {
    const created = await this.document.createEmbeddedDocuments("Item", [{
      name: "Nuevo Movimiento Especial",
      type: "specialMove",
      system: {
        moveType: "inmediato",
        category: "contacto",
        trigger: "",
        isProjectile: false,
        properties: [],
        description: ""
      }
    }]);
    if (created?.[0]?.sheet) {
      created[0].sheet.render(true);
    }
  }

  static async #onUseSpecial(event, target) {
    await this.document.useSpecialMove(target.dataset.itemId);
  }

  static async #onEditItem(event, target) {
    const item = this.document.items.get(target.dataset.itemId);
    if (item?.sheet) item.sheet.render(true);
  }

  static async #onEditSpecialImage(event, target) {
    const item = this.document.items.get(target.dataset.itemId);
    if (!item) return;
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
    new FP({
      type: "image",
      current: item.img,
      callback: async (path) => {
        await item.update({ img: path });
      }
    }).render(true);
  }

  static async #onDeleteItem(event, target) {
    const item = this.document.items.get(target.dataset.itemId);
    if (item) await item.delete();
  }

  static async #onAddGimmick() {
    const current = [...(this.document.system.gimmicks || [])];
    current.push({ name: "Nuevo Gimmick", description: "" });
    await this.document.update({ "system.gimmicks": current });
  }

  static async #onRemoveGimmick(event, target) {
    const idx = Number(target.dataset.index);
    const current = [...(this.document.system.gimmicks || [])];
    if (Number.isNaN(idx) || idx < 0 || idx >= current.length) return;
    current.splice(idx, 1);
    await this.document.update({ "system.gimmicks": current });
  }

  static async #onEditImage(event, target) {
    await openSheetImagePicker(this, target);
  }

  async _onDropItem(event, data) {
    const item = typeof Item?.implementation?.fromDropData === "function"
      ? await Item.implementation.fromDropData(data)
      : (data?.uuid && typeof fromUuid === "function" ? await fromUuid(data.uuid) : null);
    if (item?.type === "perk") {
      if (item.parent?.uuid === this.document.uuid) return false;
      if (item.system?.perkKey === "propiedad") {
        return promptPropertyPerkSelection(this.document, { spendWing: false });
      }
      return this.document.addPerkFromData(item, { spendWing: false });
    }
    return super._onDropItem?.(event, data);
  }

  static async #onOpenPerkBrowser() {
    new WingsPerkBrowser({ actor: this.document }).render(true);
  }

  static async #onOpenPerkCompendium() {
    const pack = game?.packs?.get?.(PERKS_PACK_ID);
    if (pack?.render) pack.render(true);
  }

  static async #onEditPerkItem(event, target) {
    const item = this.document.items.get(target.dataset.itemId);
    if (item?.sheet) item.sheet.render(true);
  }

  static async #onRemovePerk(event, target) {
    if (target.dataset.itemId) {
      const item = this.document.items.get(target.dataset.itemId);
      if (item) await item.delete();
      return;
    }
    const idx = Number(target.dataset.legacyIndex ?? target.dataset.index);
    const current = [...(this.document.system.perks || [])];
    if (Number.isNaN(idx) || idx < 0 || idx >= current.length) return;
    current.splice(idx, 1);
    await this.document.update({ "system.perks": current });
  }

  static async #onClaimWing() {
    const prog = this.document.system.progression;
    const step = WINGS_CONFIG.combatRules.progressPerWing;
    if (prog.progress < step) {
      return ui.notifications.warn(`Necesitas al menos ${step} de Progreso para ganar un Ala.`);
    }
    const gained = Math.floor(prog.progress / step);
    await this.document.update({
      "system.progression.progress": prog.progress % step,
      "system.progression.wings": prog.wings + gained
    });
  }

  static async #onAddRupture() {
    const current = [...(this.document.system.ruptureMoves || [])];
    current.push({
      name: "Nuevo Movimiento de Ruptura",
      confidenceCost: 3,
      trigger: "",
      description: ""
    });
    await this.document.update({ "system.ruptureMoves": current });
  }

  static async #onUseRupture(event, target) {
    const idx = Number(target.dataset.index);
    if (Number.isNaN(idx)) return;
    await this.document.useRuptureMove(idx);
  }

  static async #onDeleteRupture(event, target) {
    const idx = Number(target.dataset.index);
    const current = [...(this.document.system.ruptureMoves || [])];
    if (Number.isNaN(idx) || idx < 0 || idx >= current.length) return;
    current.splice(idx, 1);
    await this.document.update({ "system.ruptureMoves": current });
  }
}
