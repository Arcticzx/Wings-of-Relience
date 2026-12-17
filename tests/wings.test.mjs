import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sysRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

class MockField {
  constructor(opts = {}) { this.options = opts; }
}
class MockSchemaField extends MockField {
  constructor(fields, opts = {}) { super(opts); this.fields = fields; }
}
class MockArrayField extends MockField {
  constructor(element, opts = {}) { super(opts); this.element = element; }
}

const initCallbacks = [];
const readyCallbacks = [];
const combatCallbacks = [];
const chatRenderCallbacks = [];
const registeredSheets = [];
const warnings = [];
const chatLog = [];
const actorRegistry = new Map();
let forcedRollValue = null;

const deletedPackIds = [];

globalThis.foundry = {
  utils: {
    getProperty: (obj, prop) => prop.split(".").reduce((acc, k) => acc?.[k], obj)
  },
  abstract: {
    TypeDataModel: class TypeDataModel {
      constructor(data = {}) { Object.assign(this, data); }
    }
  },
  data: {
    fields: {
      NumberField: MockField,
      SchemaField: MockSchemaField,
      StringField: MockField,
      BooleanField: MockField,
      ArrayField: MockArrayField
    }
  },
  applications: {
    sheets: {
      ActorSheetV2: class ActorSheetV2 {},
      ItemSheetV2: class ItemSheetV2 {}
    },
    api: {
      ApplicationV2: class ApplicationV2 {},
      HandlebarsApplicationMixin: (Base) => class extends Base {},
      DialogV2: {
        async wait() {
          return globalThis.__mockDialogResult ?? null;
        }
      }
    },
    apps: {
      DocumentSheetConfig: {
        registerSheet: (...args) => { registeredSheets.push(args); }
      },
      FilePicker: {
        implementation: class MockFilePicker {
          constructor(cfg) { this.cfg = cfg; }
          async browse() {
            await this.cfg.callback("custom/updated-portrait.png");
          }
        }
      }
    }
  }
};

const hotbarCallbacks = [];
const actorDirCallbacks = [];
const settingsStore = new Map();
const settingsMeta = new Map();

globalThis.CONFIG = { Actor: {}, Item: {}, Combat: {}, statusEffects: [] };
globalThis.Hooks = {
  once(ev, cb) {
    if (ev === "init") initCallbacks.push(cb);
    if (ev === "ready") readyCallbacks.push(cb);
  },
  on(ev, cb) {
    if (ev === "updateCombat") combatCallbacks.push(cb);
    if (ev === "renderChatMessageHTML") chatRenderCallbacks.push(cb);
    if (ev === "hotbarDrop") hotbarCallbacks.push(cb);
    if (ev === "renderActorDirectory") actorDirCallbacks.push(cb);
  }
};
globalThis.ui = { notifications: { warn: (msg) => warnings.push(msg) } };

class MockChatMessage {
  constructor(data) {
    Object.assign(this, data);
    this.flags = data.flags || {};
    this.isOwner = true;
  }
  getFlag(scope, key) {
    return this.flags?.[scope]?.[key];
  }
  async setFlag(scope, key, val) {
    this.flags[scope] = this.flags[scope] || {};
    this.flags[scope][key] = val;
  }
}

globalThis.ChatMessage = {
  getSpeaker: ({ actor } = {}) => ({ alias: actor?.name || "" }),
  create: async (data) => {
    const msg = new MockChatMessage({ type: "create", ...data });
    chatLog.push(msg);
    return msg;
  }
};

const mockPackFolders = [];
const mockPackItems = [];
const mockPerksPack = {
  collection: "wings-of-relience.perks",
  locked: true,
  folders: mockPackFolders,
  async configure({ locked }) { this.locked = locked; },
  async getIndex() { return mockPackItems; },
  async getDocuments() { return mockPackItems; }
};

globalThis.game = {
  system: { id: "wings-of-relience", version: "1.4.2" },
  user: { id: "gm1", isGM: true, targets: new Set() },
  actors: actorRegistry,
  scenes: [],
  packs: new Map([["wings-of-relience.perks", mockPerksPack]]),
  settings: {
    settings: settingsMeta,
    register(ns, key, cfg) {
      const fullKey = `${ns}.${key}`;
      settingsMeta.set(fullKey, cfg);
      if (!settingsStore.has(fullKey)) settingsStore.set(fullKey, cfg.default);
    },
    get(ns, key) {
      return settingsStore.get(`${ns}.${key}`);
    },
    async set(ns, key, val) {
      settingsStore.set(`${ns}.${key}`, val);
    }
  }
};
globalThis.canvas = { tokens: { controlled: [] } };
globalThis.fromUuid = async (uuid) => actorRegistry.get(uuid) || null;

function evalSimpleDice(expr) {
  let total = 0;
  const dice = [];
  const clean = expr.replace(/\s+/g, "");
  const tokens = clean.match(/[+-]?[^+-]+/g) || [];
  for (const tok of tokens) {
    const m = tok.match(/^([+-]?)(\d+)d(\d+)$/i);
    if (m) {
      const sign = m[1] === "-" ? -1 : 1;
      const count = Number(m[2]);
      const faces = Number(m[3]);
      const results = [];
      for (let i = 0; i < count; i += 1) {
        const val = forcedRollValue !== null ? Math.min(faces, forcedRollValue) : Math.ceil(faces / 2);
        results.push({ result: val });
        total += sign * val;
      }
      dice.push({ faces, results });
    } else {
      total += Number(tok);
    }
  }
  return { total, dice };
}

globalThis.Roll = class Roll {
  constructor(formula, data = {}) {
    let resolved = formula;
    for (const [k, v] of Object.entries(data)) {
      resolved = resolved.replaceAll(`@${k}`, String(v));
    }
    this.formula = resolved;
  }
  async evaluate() {
    const res = evalSimpleDice(this.formula);
    this.total = res.total;
    this.dice = res.dice;
    return this;
  }
  async toMessage(opts = {}) {
    const msg = new MockChatMessage({
      type: "roll",
      formula: this.formula,
      total: this.total,
      ...opts
    });
    chatLog.push(msg);
    return msg;
  }
};

function applyDotUpdate(obj, flat) {
  for (const [k, v] of Object.entries(flat)) {
    const parts = k.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i += 1) {
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = v;
  }
}

globalThis.Folder = {
  async createDocuments(docs) {
    return docs.map((d, idx) => {
      const f = { id: `folder_${mockPackFolders.length + idx}`, ...d };
      mockPackFolders.push(f);
      return f;
    });
  }
};
globalThis.Item = class Item {
  static async createDocuments(docs) {
    return docs.map((d, idx) => {
      const created = { id: `pack_item_${mockPackItems.length + idx}`, uuid: `Compendium.wings-of-relience.perks.Item.${idx}`, ...d };
      mockPackItems.push(created);
      return created;
    });
  }
  static async deleteDocuments(ids) {
    for (const id of ids) {
      deletedPackIds.push(id);
      const idx = mockPackItems.findIndex((i) => i.id === id);
      if (idx >= 0) mockPackItems.splice(idx, 1);
    }
  }
};
globalThis.Combat = class Combat {
  constructor(data = {}) {
    Object.assign(this, data);
    this.updatedCombatants = [];
  }
  async rollInitiative() { return this; }
  async updateEmbeddedDocuments(type, updates) {
    this.updatedCombatants.push({ type, updates });
  }
};
globalThis.Actor = class Actor {
  constructor(data) {
    Object.assign(this, data);
    this.items = new Map();
    this.statuses = new Set();
    this.isOwner = true;
    this.uuid = `Actor.${data.name}`;
    if (this.system) this.system.parent = this;
    actorRegistry.set(this.uuid, this);
  }
  async update(flat) {
    applyDotUpdate(this, flat);
    if (this.system.prepareDerivedData) this.system.prepareDerivedData();
  }
  async createEmbeddedDocuments(_type, docs) {
    const created = [];
    for (const d of docs) {
      const id = `emb_${this.items.size + 1}`;
      const sysData = d.type === "perk" ? new globalThis.CONFIG.Item.dataModels.perk(d.system) : d.system;
      if (sysData?.prepareDerivedData) sysData.prepareDerivedData();
      const itemObj = { id, ...d, system: sysData, parent: this };
      this.items.set(id, itemObj);
      created.push(itemObj);
    }
    if (this.system.prepareDerivedData) this.system.prepareDerivedData();
    return created;
  }
  async deleteEmbeddedDocuments(_type, ids) {
    for (const id of ids) this.items.delete(id);
    if (this.system.prepareDerivedData) this.system.prepareDerivedData();
  }
  async toggleStatusEffect(id, { active } = {}) {
    if (active) this.statuses.add(id);
    else this.statuses.delete(id);
    return active ?? this.statuses.has(id);
  }
};

const mod = await import(new URL("../wings.mjs", import.meta.url).href);
const { WINGS_CONFIG } = mod;

for (const cb of initCallbacks) cb();

assert.equal(registeredSheets.length, 3);
assert.equal(chatRenderCallbacks.length, 1);
assert.equal(Object.keys(WINGS_CONFIG.archetypes).length, 7);
assert.equal(Object.keys(WINGS_CONFIG.skills).length, 22);
assert.equal(Object.keys(WINGS_CONFIG.perks.general).length, 5);
assert.equal(Object.keys(WINGS_CONFIG.perks.propertyUnlocks).length, 9);

// 1. Verificar que los 7 arquetipos tengan exactamente 12 perks (4 por tier x 3 tiers)
for (const [archKey, perkSet] of Object.entries(WINGS_CONFIG.perks.archetype)) {
  const list = Object.values(perkSet);
  assert.equal(list.length, 12, `${archKey} debe tener 12 perks`);
  assert.equal(list.filter((p) => p.tier === 1).length, 4);
  assert.equal(list.filter((p) => p.tier === 2).length, 4);
  assert.equal(list.filter((p) => p.tier === 3).length, 4);
}

// 2. Verificar dados actualizados de arquetipos y acciones universales
assert.equal(WINGS_CONFIG.archetypes.rushdown.dice.ligero, 8);
assert.equal(WINGS_CONFIG.archetypes.grappler.dice.medio, 6);
assert.equal(WINGS_CONFIG.archetypes.footsies.dice.medio, 8);
assert.equal(WINGS_CONFIG.universalActions.contraataque, undefined, "Contraataque no debe existir en acciones universales");

const ActorModel = globalThis.CONFIG.Actor.dataModels.character;
const SpecialModel = globalThis.CONFIG.Item.dataModels.specialMove;
const WingsActorClass = globalThis.CONFIG.Actor.documentClass;

function makeActor(name, archetype = "", attrOverrides = {}, extras = {}) {
  const skillProfs = {};
  for (const k of Object.keys(WINGS_CONFIG.skills)) {
    skillProfs[k] = Boolean(extras.skillProficiencies?.[k]);
  }
  const sys = new ActorModel({
    archetype,
    attributes: {
      might: { value: attrOverrides.might ?? 2, label: "Poder" },
      agility: { value: attrOverrides.agility ?? 2, label: "Agilidad" },
      technique: { value: attrOverrides.technique ?? 2, label: "Técnica" },
      will: { value: attrOverrides.will ?? 2, label: "Voluntad" },
      wits: { value: attrOverrides.wits ?? 2, label: "Intelecto" },
      presence: { value: attrOverrides.presence ?? 0, label: "Presencia" }
    },
    skillProficiencies: skillProfs,
    resources: {
      hp: { value: 100 + ((attrOverrides.will ?? 2) * 10), max: 100 + ((attrOverrides.will ?? 2) * 10) },
      pa: { value: archetype === "shoto" ? 9 : 8, max: archetype === "shoto" ? 9 : 8 },
      confidence: { value: extras.confidence ?? 0, max: 10 }
    },
    progression: { progress: extras.progress ?? 0, wings: extras.wings ?? 0 },
    gimmicks: extras.gimmicks ?? [],
    perks: extras.perks ?? [],
    ruptureMoves: extras.ruptureMoves ?? [],
    biography: {
      height: "1.80m", weight: "75kg", age: "25", gender: "Él",
      nationality: "Firenthyz", origin: "Distrito Platino", affiliation: "",
      appearance: "", backstory: "Historia...", personality: "", notes: ""
    },
    combat: {
      inCombo: false,
      comboHits: 0,
      cancelNextFinisher: false,
      sprintBonus: 0,
      parriesThisRound: 0,
      attackStat: "technique",
      lastRollFormula: "",
      lastRollLabel: ""
    }
  });
  sys.prepareDerivedData();
  const actorInst = new WingsActorClass({ name, system: sys });
  sys.prepareDerivedData();
  return actorInst;
}

// 3. Proficiencias en habilidades
const hero = makeActor("Hero", "shoto", { agility: 4, wits: 4, technique: 4 }, {
  skillProficiencies: { acrobacias: true }
});
assert.equal(hero.system.derived.maxSkills, 6);
assert.equal(hero.system.derived.maxSpecialMoves, 5);
chatLog.length = 0;
await hero.rollSkill("acrobacias");
assert.equal(chatLog.at(-1).formula, "2d6 + 4");
await hero.rollSkill("sigilo");
assert.equal(chatLog.at(-1).formula, "2d6");

// 4. Efectos automáticos de Perks
const perkHero = makeActor("PerkHero", "grappler", { will: 4, agility: 1, might: 3 }, {
  perks: ["robusto", "pasoLigero", "espirituDeLucha", "construidoDiferente", "escudero", "reflejos", "elHeroeDeLosNinos", "aprendizaje", "audaz", "polifacetico"]
});
assert.equal(perkHero.system.resources.hp.max, 165);
assert.equal(perkHero.system.resources.pa.max, 9);
assert.equal(perkHero.system.derived.vm, 5);
assert.equal(perkHero.system.derived.mt, 6);
assert.equal(perkHero.system.derived.parryDie, "1d6");
assert.equal(perkHero.system.derived.parryBonus, 1);
assert.equal(perkHero.system.derived.maxSpecialMoves, 5);
assert.equal(perkHero.system.derived.maxRuptureMoves, 3);
await perkHero.useBurla();
assert.equal(perkHero.system.resources.confidence.value, 2);

// 5. Guardia automática + Parada manual + pasiva Counter/Reversal
const attacker = makeActor("Attacker", "rushdown", { agility: 2, technique: 2, might: 3 });
const counterDef = makeActor("CounterDef", "counter", { technique: 2, will: 2 });
globalThis.game.user.targets = new Set([{ actor: counterDef }]);

const atk1 = await attacker.useUniversalAction("ligero");
assert.ok(atk1.flavor.includes("Guardia automática"));
assert.ok(atk1.flavor.includes("Parada (+1d4 | 1 PA)"));
const parry1 = await WingsActorClass.rollManualParryFromMessage(atk1);
assert.ok(parry1.flavor.includes("PARADA EXITOSA"));
assert.equal(counterDef.system.resources.confidence.value, 0);
await WingsActorClass.rollManualParryFromMessage(atk1);
assert.equal(counterDef.system.resources.confidence.value, 1);

// 6. +2 Confianza al bajar rival a 0 HP
await WingsActorClass.applyDamageToTargets({
  damage: 200,
  ignoreMT: true,
  sourceName: "Finisher",
  attackerUuid: attacker.uuid
});
assert.equal(counterDef.system.resources.hp.value, 0);
assert.equal(attacker.system.resources.confidence.value, 2);

// 7. Categorías de Movimientos Especiales
const smLibre = new SpecialModel({ moveType: "libre", category: "contacto", properties: [] });
smLibre.prepareDerivedData();
assert.equal(smLibre.paCost, 0);
assert.equal(smLibre.damageBase, 9);
assert.equal(smLibre.balance.attribute, "Agilidad o Poder");

const smGrab = new SpecialModel({ moveType: "inmediato", category: "agarre", properties: ["derribador"] });
smGrab.prepareDerivedData();
assert.equal(smGrab.paCost, 3);
const grappler = makeActor("Grappler", "grappler", { might: 4 });
grappler.items.set("g1", { id: "g1", name: "Suplex Platino", img: "custom/suplex.png", type: "specialMove", system: smGrab });
const grabMsg = await grappler.useSpecialMove("g1");
assert.ok(grabMsg.flavor.includes("custom/suplex.png"));
assert.ok(!grabMsg.flavor.includes("manualParry"));
assert.equal(grabMsg.getFlag("wings-of-relience", "attackPayload").dmgFormula, "1d12 + 24");

const smCounter = new SpecialModel({ moveType: "reactivo", category: "contraataque", properties: ["contragolpe"] });
smCounter.prepareDerivedData();
grappler.items.set("c1", { id: "c1", name: "Contra", img: "icons/svg/item-bag.svg", type: "specialMove", system: smCounter });
const paBefore = grappler.system.resources.pa.value;
forcedRollValue = 2;
const counterFailMsg = await grappler.useSpecialMove("c1");
forcedRollValue = null;
assert.equal(grappler.system.resources.pa.value, paBefore);
assert.ok(counterFailMsg.flavor.includes("no se activa"));

const smBadProj = new SpecialModel({ moveType: "inmediato", category: "proyectil", properties: ["combeable"] });
smBadProj.prepareDerivedData();
assert.ok(smBadProj.validationWarnings.some((w) => w.includes("Rango")));
assert.ok(smBadProj.validationWarnings.some((w) => w.includes("Encadenable")));

const smNewProps = new SpecialModel({ moveType: "inmediato", category: "contacto", properties: ["multiple", "disruptor", "reflector"] });
smNewProps.prepareDerivedData();
assert.equal(smNewProps.paCost, 2);
assert.equal(smNewProps.isMultiple, true);
assert.equal(smNewProps.perHitDamageBase, 9);

// 8. Movimientos de Ruptura y recarga por ronda
const rupHero = makeActor("RupHero", "shoto", {}, {
  confidence: 4,
  ruptureMoves: [{ name: "Alas del Alba", confidenceCost: 3, trigger: "", description: "Ataque definitivo" }]
});
await rupHero.useRuptureMove(0);
assert.equal(rupHero.system.resources.confidence.value, 1);

await combatCallbacks[0]({ round: 2, combatants: [{ actor: attacker }, { actor: counterDef }] }, { round: 2 });
assert.equal(attacker.system.resources.pa.value, 8);
assert.equal(counterDef.system.resources.pa.value, 8);
assert.equal(counterDef.system.combat.parriesThisRound, 0);
assert.equal(attacker.system.resources.confidence.value, 2);
assert.ok(counterDef.statuses.has("inconsciente"), "Reducir a 0 HP debe activar estado inconsciente");
assert.ok(chatLog.at(-1).content.includes("Ronda 2"), "Cambio de ronda debe anunciar en el chat");
assert.ok(chatLog.at(-1).content.includes("wor-chat-card--round"));

// 9. Arquitectura inspirada en dnd5e (globalThis.wings, settings, WingsCombat, statusEffects, hotbar, cards)
assert.ok(globalThis.wings?.config === WINGS_CONFIG);
assert.ok(globalThis.game.wings === globalThis.wings);
assert.ok(globalThis.CONFIG.WINGS === WINGS_CONFIG);
assert.ok(mod.WINGS_CONFIG === WINGS_CONFIG);
assert.equal(hotbarCallbacks.length, 1);

for (const settingKey of ["autoGuard", "defeatConfidenceReward", "sideBasedCombat"]) {
  assert.ok(settingsMeta.has(`wings-of-relience.${settingKey}`), `Falta setting ${settingKey}`);
}
for (const statusId of ["derribado", "enCombo", "aturdido", "inconsciente"]) {
  assert.ok(globalThis.CONFIG.statusEffects.some((s) => s.id === statusId), `Falta statusEffect ${statusId}`);
}

const mockCombat = new globalThis.CONFIG.Combat.documentClass({
  combatants: new Map([
    ["c1", { id: "c1", actor: { type: "character" } }],
    ["c2", { id: "c2", actor: { type: "npc" } }]
  ])
});
await mockCombat.rollAll();
assert.deepEqual(mockCombat.updatedCombatants[0].updates, [
  { _id: "c1", initiative: 2 },
  { _id: "c2", initiative: 1 }
]);

// Verificar setting autoGuard = false desactiva tirada automática de guardia
await globalThis.game.settings.set("wings-of-relience", "autoGuard", false);
const atkNoAutoGuard = await attacker.useUniversalAction("ligero");
assert.ok(atkNoAutoGuard.flavor.includes("Guardia automática desactivada"));
assert.ok(atkNoAutoGuard.flavor.includes("wor-chat-card--attack"));
await globalThis.game.settings.set("wings-of-relience", "autoGuard", true);

// 10. Reglas jugables activas v0.4.0 (Parada followup, Derribado, Command Grab enfrentado, Condicional, Perks numéricos, Rushdown, Vitalidad)
// 10a. Parada exitosa -> contra-reacción (Lanzamiento / Ataque en Carrera) por 1 PA
assert.ok(parry1.flavor.includes("parryFollowup"));
assert.ok(parry1.getFlag("wings-of-relience", "parryPayload")?.defenderUuid === counterDef.uuid);
const defPaBeforeFollowup = counterDef.system.resources.pa.value;
const followupMsg = await WingsActorClass.useParryFollowupFromMessage(parry1, "carrera");
assert.equal(counterDef.system.resources.pa.value, defPaBeforeFollowup - 1, "Contra-reacción de Parada debe costar 1 PA");
assert.ok(followupMsg.flavor.includes("Contra-reacción de Parada"));

// 10b. Estado derribado: Lanzamiento lo aplica, bloquea repetirlo en objetivo ya derribado, Patear el suelo lo exige
const proneTarget = makeActor("ProneTarget", "shoto", { technique: 1, will: 2 });
const proneAttacker = makeActor("ProneAttacker", "grappler", { might: 4, technique: 3 });
globalThis.game.user.targets = new Set([{ actor: proneTarget }]);
const throwMsg = await proneAttacker.useUniversalAction("lanzamiento");
const throwDmg = await WingsActorClass.rollDamageFromMessage(throwMsg);
await WingsActorClass.applyDamageToTargets(throwDmg.getFlag("wings-of-relience", "damagePayload"));
assert.ok(proneTarget.statuses.has("derribado"), "Lanzamiento debe aplicar estado derribado");

warnings.length = 0;
const blockedThrow = await proneAttacker.useUniversalAction("lanzamiento");
assert.equal(blockedThrow, undefined, "Lanzamiento debe bloquearse contra objetivo ya derribado");
assert.ok(warnings.some((w) => w.includes("Derribado")));

const smStomp = new SpecialModel({ moveType: "inmediato", category: "contacto", properties: ["patearSuelo"] });
smStomp.prepareDerivedData();
proneAttacker.items.set("stomp", { id: "stomp", name: "Pisotón", img: "", type: "specialMove", system: smStomp });
const stompOk = await proneAttacker.useSpecialMove("stomp");
assert.ok(stompOk, "Patear el suelo debe permitirse contra objetivo derribado");
await proneTarget.toggleStatusEffect("derribado", { active: false });
warnings.length = 0;
const stompBlocked = await proneAttacker.useSpecialMove("stomp");
assert.equal(stompBlocked, undefined, "Patear el suelo debe bloquearse si objetivo no está derribado");
assert.ok(warnings.some((w) => w.includes("Derribado")));

// 10c. Tirada enfrentada Command Grab (Agarre)
assert.ok(grabMsg.flavor.includes("resistGrab"));
globalThis.canvas.tokens.controlled = [{ actor: proneTarget }];
const grabDefRoll = await WingsActorClass.rollGrabDefenseFromMessage(grabMsg, "agility");
assert.ok(grabDefRoll.flavor.includes("Tirada Enfrentada"));
assert.ok(grabDefRoll.flavor.includes("AGARRE"));
globalThis.canvas.tokens.controlled = [];

// 10d. Subcategoría Condicional + notas de Tabla 2/3
const smCond = new SpecialModel({
  moveType: "inmediato",
  category: "agarre",
  isConditional: true,
  properties: ["inofensivo", "encadenable"]
});
smCond.prepareDerivedData();
assert.ok(smCond.computedTags.includes("Condicional"));
assert.ok(smCond.conditionalNotes.some((n) => n.includes("Inofensivo (Command Grab)")));
assert.ok(smCond.conditionalNotes.some((n) => n.includes("Encadenable (Command Grab)")));

// 10e. Perks numéricos activos y Rushdown (+2 tras combo)
const activePerkHero = makeActor("ActivePerkHero", "zooner", { agility: 3, technique: 3 }, {
  perks: ["zooner_potencia", "zooner_trayectoria"]
});
const smProjPerk = new SpecialModel({ moveType: "inmediato", category: "proyectil", properties: ["rango5"] });
smProjPerk.prepareDerivedData(); // +1 -> Fuerte (24)
activePerkHero.items.set("p1", { id: "p1", name: "Disparo Platino", img: "", type: "specialMove", system: smProjPerk });
const projPerkMsg = await activePerkHero.useSpecialMove("p1");
assert.equal(projPerkMsg.getFlag("wings-of-relience", "attackPayload").dmgFormula, "29", "Potencia añade +5 a Proyectiles");
assert.ok(projPerkMsg.flavor.includes("Trayectoria impredecible"), "Trayectoria impredecible suprime Parada");

const counterPerkHero = makeActor("CounterPerkHero", "counter", { technique: 3 }, {
  perks: ["cnt_contraofensiva", "cnt_tortuga"]
});
const smCntPerk = new SpecialModel({ moveType: "reactivo", category: "contraataque", properties: ["contragolpe"] });
smCntPerk.prepareDerivedData(); // +2 -> Fuerte (24)
counterPerkHero.items.set("c2", { id: "c2", name: "Contra Letal", img: "", type: "specialMove", system: smCntPerk });
forcedRollValue = 1;
const cntPerkMsg = await counterPerkHero.useSpecialMove("c2");
forcedRollValue = null;
assert.equal(counterPerkHero.system.resources.confidence.value, 1, "La Tortuga otorga +1 Confianza al activar Contraataque");
assert.equal(cntPerkMsg.getFlag("wings-of-relience", "attackPayload").dmgFormula, "29", "Contraofensiva añade +5 a Contraataques");

const heavyHero = makeActor("HeavyHero", "heavyHitter", { might: 5, technique: 5 }, {
  perks: ["heavy_demoledores"]
});
const weakTarget = makeActor("WeakTarget", "shoto", { technique: 0, will: 2 });
globalThis.game.user.targets = new Set([{ actor: weakTarget }]);
const heavyHitMsg = await heavyHero.useUniversalAction("medio"); // 2d6+5 (12) vs Guard 2d6+0 (7) -> diff 5 >= 4!
assert.equal(heavyHitMsg.getFlag("wings-of-relience", "attackPayload").demoledoresBonus, 4);
const heavyDmgMsg = await WingsActorClass.rollDamageFromMessage(heavyHitMsg);
assert.ok(heavyDmgMsg.flavor.includes("Golpes Demoledores"), "Golpes Demoledores suma +4 daño cuando supera por 4+");

const rushHero = makeActor("RushHero", "rushdown", { agility: 4, technique: 3, might: 2 }, {
  perks: ["rush_expertoCombos"]
});
await rushHero.update({ "system.combat.inCombo": true, "system.combat.comboHits": 3 });
const finComboMsg = await rushHero.useUniversalAction("pesado"); // hit 4 finisher -> +6 base + 6 experto = +12!
assert.ok(finComboMsg.content.includes("Experto en combos"));
assert.equal(rushHero.system.combat.rushdownBonusReady, true, "Rushdown prepara +2 tras cerrar combo");
const rushNextAtk = await rushHero.useUniversalAction("medio");
assert.ok(rushNextAtk.flavor.includes("Pasiva Rushdown (+2"), "Rushdown aplica +2 al siguiente ataque");
assert.equal(rushHero.system.combat.rushdownBonusReady, false);

// 10f. Vitalidad interactiva (Vigor + Desgastante)
const vitHero = makeActor("VitHero", "shoto", { technique: 3, will: 2 });
await vitHero.update({ "system.resources.hp.value": 80 });
const smVit = new SpecialModel({ moveType: "inmediato", category: "contacto", properties: ["inofensivo", "vigor", "desgastante"] });
smVit.prepareDerivedData(); // -3 + 1 - 2 = -4 -> clamp -3 Veloz (8)
vitHero.items.set("v1", { id: "v1", name: "Aliento Vital", img: "", type: "specialMove", system: smVit });
const vitMsg = await vitHero.useSpecialMove("v1");
assert.ok(vitMsg.content.includes("applyHealing"));
assert.ok(vitMsg.content.includes("applySelfCost"));
await WingsActorClass.applySelfCostFromMessage(vitMsg); // -4 HP => 76
assert.equal(vitHero.system.resources.hp.value, 76);
await WingsActorClass.applyHealingFromMessage(vitMsg); // +8 HP => 84
assert.equal(vitHero.system.resources.hp.value, 84);

// 11. Compendio, Propiedad unificada, Retratos (editImage) y Sincronización Token <-> Hoja (v0.4.1)
assert.ok(globalThis.wings.compendium);
assert.ok(globalThis.wings.tokens?.syncCharacterTokens);
assert.ok(globalThis.wings.dataModels.WingsPerkDataModel);
assert.ok(globalThis.wings.sheets.WingsPerkSheet);
assert.ok(globalThis.wings.sheets.WingsPerkBrowser);

const canonicalPerks = globalThis.wings.compendium.buildCanonicalPerkItems();
assert.equal(canonicalPerks.length, 89, "Deben existir exactamente 89 perks canónicos en el compendio (5 Generales + 84 Arquetipos)");
assert.ok(canonicalPerks.every((p) => p.type === "perk" && p.system.perkKey && p.system.description));

const propertyUnlocks = globalThis.wings.compendium.buildPropertyUnlockItems();
assert.equal(propertyUnlocks.length, 9, "Deben existir 9 propiedades desbloqueables bajo el perk Propiedad");

// Simular un item obsoleto suelto en compendio previo para verificar limpieza automática
mockPackItems.push({ id: "old_prop_1", name: "Rompeguardias (Propiedad)", type: "perk", system: { perkKey: "rompeguardiasPerk" } });

// Poblamiento automático del compendio en ready + limpieza de obsoletos + idempotencia
assert.equal(readyCallbacks.length, 1);
const firstSync = await globalThis.wings.compendium.syncPerksCompendium();
assert.equal(firstSync.created, 89);
assert.equal(firstSync.deleted, 1, "Debe limpiar entradas obsoletas *(Propiedad) del compendio");
assert.ok(deletedPackIds.includes("old_prop_1"));
assert.equal(mockPerksPack.locked, true, "El compendio vuelve a quedar bloqueado tras poblarse");
assert.equal(mockPackFolders.length, 8, "1 carpeta Generales + 7 carpetas de Arquetipo");
const secondSync = await globalThis.wings.compendium.syncPerksCompendium();
assert.equal(secondSync.created, 0, "Sincronización debe ser idempotente");

const availablePerks = await globalThis.wings.compendium.getAvailablePerks();
assert.equal(availablePerks.length, 89);

// Compra directa con Alas, bloqueo sin Alas, bloqueo de duplicados y selector de Propiedad
const storeHero = makeActor("StoreHero", "grappler", { will: 2 }, { wings: 2 });
const robustoData = availablePerks.find((p) => p.system.perkKey === "robusto");
const boughtRobusto = await storeHero.addPerkFromData(robustoData, { spendWing: true });
assert.ok(boughtRobusto);
assert.equal(storeHero.system.progression.wings, 1, "Comprar Robusto debe descontar 1 Ala");
assert.equal(storeHero.system.resources.hp.max, 145, "Perk embebido Robusto aplica +25 HP automáticamente");

// Selector de Propiedad mediante promptPropertyPerkSelection
globalThis.__mockDialogResult = "rompeguardiasPerk";
const boughtProp = await globalThis.wings.compendium.promptPropertyPerkSelection(storeHero, { spendWing: true });
assert.ok(boughtProp);
assert.equal(boughtProp.system.perkKey, "rompeguardiasPerk");
assert.equal(storeHero.system.progression.wings, 0, "Comprar Propiedad debe descontar 1 Ala");

// Cancelar diálogo de Propiedad no gasta Alas
await storeHero.update({ "system.progression.wings": 1 });
globalThis.__mockDialogResult = "cancel";
const cancelledProp = await globalThis.wings.compendium.promptPropertyPerkSelection(storeHero, { spendWing: true });
assert.equal(cancelledProp, null);
assert.equal(storeHero.system.progression.wings, 1, "Cancelar selector no debe gastar Alas");
await storeHero.update({ "system.progression.wings": 0 });
globalThis.__mockDialogResult = null;

warnings.length = 0;
const dupBlocked = await storeHero.addPerkFromData(robustoData, { spendWing: false });
assert.equal(dupBlocked, null, "No se permite duplicar perk no repetible");
assert.ok(warnings.some((w) => w.includes("Ya posees")));

const pasoData = availablePerks.find((p) => p.system.perkKey === "pasoLigero");
warnings.length = 0;
const noWingBlocked = await storeHero.addPerkFromData(pasoData, { spendWing: true });
assert.equal(noWingBlocked, null, "No se permite comprar sin Alas suficientes");
assert.ok(warnings.some((w) => w.includes("Alas suficientes")));

// 11b. editImage registrado en las 3 hojas V2 y FilePicker funcionando
for (const SheetCls of [
  globalThis.wings.sheets.WingsActorSheet,
  globalThis.wings.sheets.WingsSpecialMoveSheet,
  globalThis.wings.sheets.WingsPerkSheet
]) {
  assert.equal(typeof SheetCls.DEFAULT_OPTIONS?.actions?.editImage, "function", `${SheetCls.name} debe registrar action editImage`);
}
const { openSheetImagePicker } = await import(new URL("../module/sheets/image-picker.mjs", import.meta.url).href);
const mockUpdatedDocs = [];
await openSheetImagePicker(
  {
    document: {
      img: "icons/svg/mystery-man.svg",
      async update(patch) { mockUpdatedDocs.push(patch); }
    },
    position: { top: 50, left: 50 }
  },
  { dataset: { field: "img" } }
);
assert.deepEqual(mockUpdatedDocs[0], { img: "custom/updated-portrait.png" });

// 11c. Sincronización de Token <-> Hoja (_preUpdate y syncCharacterTokens)
const syncHero = makeActor("SyncHero", "shoto", { will: 2 });
syncHero.type = "character";
syncHero.img = "icons/svg/mystery-man.svg";
syncHero.prototypeToken = { actorLink: false, disposition: 0, texture: { src: "icons/svg/mystery-man.svg" }, bar1: {}, bar2: {} };
const preUpdateChanged = { img: "custom/hero-portrait.png", name: "SyncHero V2" };
await syncHero._preUpdate(preUpdateChanged, {}, "gm1");
assert.equal(preUpdateChanged.prototypeToken.texture.src, "custom/hero-portrait.png", "_preUpdate sincroniza textura del prototipo");
assert.equal(preUpdateChanged.prototypeToken.name, "SyncHero V2", "_preUpdate sincroniza nombre del prototipo");

syncHero.img = "custom/hero-portrait.png";
const placedSceneToken = {
  actor: syncHero,
  actorLink: false,
  texture: { src: "icons/svg/mystery-man.svg" },
  bar1: {},
  bar2: {},
  async update(patch) { applyDotUpdate(this, patch); }
};
globalThis.game.scenes = [{ tokens: [placedSceneToken] }];
actorRegistry.set("sync_hero_id", syncHero);
const tokSyncRes = await globalThis.wings.tokens.syncCharacterTokens();
assert.ok(tokSyncRes.actorsUpdated >= 1);
assert.equal(tokSyncRes.tokensUpdated, 1);
assert.equal(syncHero.prototypeToken.actorLink, true, "syncCharacterTokens vincula actorLink en personajes");
assert.equal(placedSceneToken.actorLink, true, "syncCharacterTokens vincula tokens en escena");
assert.equal(placedSceneToken.texture.src, "custom/hero-portrait.png", "syncCharacterTokens sincroniza retrato del actor al token en escena");
assert.equal(placedSceneToken.bar1.attribute, "resources.hp");
assert.equal(placedSceneToken.bar2.attribute, "resources.pa");
globalThis.game.scenes = [];

// 11d. Bloqueo de Rango por categoría (Contacto solo Rango 2; Agarre sin Rango), tags sin duplicar y rendimiento (v0.4.2)
const { isPropertyAllowedForCategory } = globalThis.wings.helpers;
assert.equal(isPropertyAllowedForCategory("rango2", "contacto"), true);
assert.equal(isPropertyAllowedForCategory("rango5", "contacto"), false);
assert.equal(isPropertyAllowedForCategory("rango10", "contacto"), false);
assert.equal(isPropertyAllowedForCategory("rangoGlobal", "contacto"), false);
assert.equal(isPropertyAllowedForCategory("rango2", "agarre"), false);
assert.equal(isPropertyAllowedForCategory("rango5", "agarre"), false);
assert.equal(isPropertyAllowedForCategory("rango10", "proyectil"), true);
assert.equal(isPropertyAllowedForCategory("rango5", "contraataque"), true);

const smContactBadRange = new SpecialModel({ moveType: "inmediato", category: "contacto", properties: ["rango5"] });
smContactBadRange.prepareDerivedData();
assert.ok(smContactBadRange.validationWarnings.some((w) => w.includes("Rango (2 casillas)")));

const smUniqueTags = new SpecialModel({ moveType: "inmediato", category: "proyectil", properties: ["rango5"] });
smUniqueTags.prepareDerivedData();
assert.equal(smUniqueTags.computedTags.length, new Set(smUniqueTags.computedTags).size, "computedTags no debe tener duplicados");

assert.equal(actorDirCallbacks.length, 1, "Debe registrarse el hook de optimización renderActorDirectory");

// 12. Estructura de repositorio v0.4.2 (Manifiesto Foundry 1.4.2): manifiesto, idioma, estilos, plantillas sin <style> y 0 emojis
const sysJson = JSON.parse(fs.readFileSync(path.join(sysRoot, "system.json"), "utf8"));
const pkgJson = JSON.parse(fs.readFileSync(path.join(sysRoot, "package.json"), "utf8"));
const langJson = JSON.parse(fs.readFileSync(path.join(sysRoot, "lang/es.json"), "utf8"));

assert.equal(sysJson.version, "1.4.2");
assert.equal(pkgJson.version, "1.4.2");
assert.equal(sysJson.initiative, "0");
assert.ok(sysJson.documentTypes?.Item?.perk, "system.json debe registrar Item.perk");
assert.ok(Array.isArray(sysJson.packs) && sysJson.packs.some((p) => p.name === "perks" && p.path === "packs/perks"));
assert.ok(Array.isArray(sysJson.packFolders) && sysJson.packFolders.length >= 1);
assert.ok(Array.isArray(sysJson.styles) && sysJson.styles.includes("styles/wings.css"));
assert.ok(Array.isArray(sysJson.languages) && sysJson.languages.some((l) => l.path === "lang/es.json"));
assert.ok(langJson?.TYPES?.Actor?.character);
assert.ok(langJson?.TYPES?.Item?.specialMove);
assert.ok(langJson?.TYPES?.Item?.perk);
assert.ok(langJson?.WINGS?.Status?.Derribado);
assert.ok(langJson?.WINGS?.Settings?.AutoGuard?.Name);

assert.ok(!fs.existsSync(path.join(sysRoot, "templates/actor-sheet.hbs")), "Legacy actor-sheet.hbs debe haberse movido");
assert.ok(!fs.existsSync(path.join(sysRoot, "templates/special-move-sheet.hbs")), "Legacy special-move-sheet.hbs debe haberse movido");
assert.ok(fs.existsSync(path.join(sysRoot, "packs/perks/.gitkeep")));

const actorTpl = fs.readFileSync(path.join(sysRoot, "templates/actor/actor-sheet.hbs"), "utf8");
assert.ok(!actorTpl.includes("{{categoryLabel}}"), "actor-sheet.hbs no debe duplicar la etiqueta de categoría");
for (const expected of ['data-tab="character"', 'data-tab="actions"', 'data-tab="specials"', 'data-tab="skills"', 'data-tab="perks"', 'data-tab="biography"', "openPerkBrowser", "openPerkCompendium", "system.biography.height", "system.biography.nationality", "system.biography.backstory", "editSpecialImage", "Parada", 'loading="lazy" decoding="async"']) {
  assert.ok(actorTpl.includes(expected), `templates/actor/actor-sheet.hbs falta ${expected}`);
}

const smTpl = fs.readFileSync(path.join(sysRoot, "templates/item/special-move-sheet.hbs"), "utf8");
for (const expected of ['data-action="editImage"', 'data-field="img"', "system.category", "system.isConditional", "system.conditionalNotes", "{{attribute}}"]) {
  assert.ok(smTpl.includes(expected), `templates/item/special-move-sheet.hbs falta ${expected}`);
}

const perkTpl = fs.readFileSync(path.join(sysRoot, "templates/item/perk-sheet.hbs"), "utf8");
for (const expected of ['data-action="editImage"', "system.category", "system.wingCost", "system.effectSummary", "system.description"]) {
  assert.ok(perkTpl.includes(expected), `templates/item/perk-sheet.hbs falta ${expected}`);
}

const browserTpl = fs.readFileSync(path.join(sysRoot, "templates/apps/perk-browser.hbs"), "utf8");
for (const expected of ["data-perk-search", "buyPerk", "addPerkFree", "openCompendium"]) {
  assert.ok(browserTpl.includes(expected), `templates/apps/perk-browser.hbs falta ${expected}`);
}

const cssContent = fs.readFileSync(path.join(sysRoot, "styles/wings.css"), "utf8");
assert.ok(!cssContent.includes("@import url("), "styles/wings.css no debe incluir @import externo bloqueante");
assert.ok(!cssContent.includes(".wor-sheet *"), "styles/wings.css no debe usar selector universal .wor-sheet *");
assert.ok(!cssContent.includes(".wor-item-sheet *"), "styles/wings.css no debe usar selector universal .wor-item-sheet *");
assert.ok(!cssContent.includes(".wor-perk-browser *"), "styles/wings.css no debe usar selector universal .wor-perk-browser *");
for (const expected of [".application.wings.sheet .window-content", ".directory-item.actor", ".wor-sheet", ".wor-item-sheet", ".wor-perk-browser", ".wor-prop-dialog", ".wor-prop-dialog .wor-prop-picker", "color: #171d27;", ".wor-chat-card", ".wor-cond-note", ".wor-chat-btn--followup", "#eab308", "#7e22ce"]) {
  assert.ok(cssContent.includes(expected), `styles/wings.css falta ${expected}`);
}

function collectFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const filesToAudit = [
  path.join(sysRoot, "system.json"),
  path.join(sysRoot, "package.json"),
  path.join(sysRoot, "wings.mjs"),
  path.join(sysRoot, "README.md"),
  path.join(sysRoot, "CHANGELOG.md"),
  path.join(sysRoot, "CONTRIBUTING.md"),
  path.join(sysRoot, "lang/es.json"),
  path.join(sysRoot, "styles/wings.css"),
  ...collectFiles(path.join(sysRoot, "module"), [".mjs"]),
  path.join(sysRoot, "templates/actor/actor-sheet.hbs"),
  path.join(sysRoot, "templates/item/special-move-sheet.hbs"),
  path.join(sysRoot, "templates/item/perk-sheet.hbs"),
  path.join(sysRoot, "templates/apps/perk-browser.hbs")
];

for (const filePath of filesToAudit) {
  const content = fs.readFileSync(filePath, "utf8");
  const emojis = content.match(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]/gu);
  assert.equal(emojis, null, `${path.relative(sysRoot, filePath)} no debe contener emojis`);
  if (filePath.endsWith(".hbs")) {
    assert.ok(!content.includes("selectOptions"), `${filePath} no debe usar selectOptions`);
    assert.ok(!/<form[\s>]/i.test(content), `${filePath} no debe tener <form> anidado`);
    assert.ok(!/<style[\s>]/i.test(content), `${filePath} no debe contener <style> inline`);
  }
}

console.log("ALL WINGS OF RELIENCE v0.4.2 (MANIFEST 1.4.2) CHECKS PASSED!");
