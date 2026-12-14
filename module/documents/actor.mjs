import { WINGS_CONFIG } from "../config.mjs";
import { renderChatCard, renderTagsHtml } from "../chat.mjs";
import {
  countPerk,
  formatPoints,
  formatSignedTerm,
  getArchetypeAttackDie,
  getArchetypeTierDie,
  normalizePropertyKey
} from "../helpers.mjs";
import { getSetting } from "../settings.mjs";

/**
 * Documento Actor principal para The Wings of Relience.
 * Centraliza tiradas, combos, Guardia automática, Parada manual, Confianza, Perks y vitalidad.
 */
export class WingsActor extends Actor {
  async _preCreate(data, options, user) {
    await super._preCreate?.(data, options, user);
    if (this.type === "character" && typeof this.updateSource === "function") {
      const updates = {
        "prototypeToken.actorLink": true,
        "prototypeToken.disposition": 1,
        "prototypeToken.bar1.attribute": "resources.hp",
        "prototypeToken.bar2.attribute": "resources.pa"
      };
      if (data?.img && data.img !== "icons/svg/mystery-man.svg") {
        updates["prototypeToken.texture.src"] = data.img;
      }
      this.updateSource(updates);
    }
  }

  async _preUpdate(changed, options, user) {
    await super._preUpdate?.(changed, options, user);
    options.wingsPrevImg = this.img;
    options.wingsPrevName = this.name;

    if (changed.img && !changed.prototypeToken?.texture?.src) {
      const currentTokSrc = this.prototypeToken?.texture?.src;
      if (!currentTokSrc || currentTokSrc === "icons/svg/mystery-man.svg" || currentTokSrc === this.img) {
        changed.prototypeToken = {
          ...(changed.prototypeToken || {}),
          texture: { ...(changed.prototypeToken?.texture || {}), src: changed.img }
        };
      }
    }

    if (changed.name && !changed.prototypeToken?.name) {
      const currentTokName = this.prototypeToken?.name;
      if (!currentTokName || currentTokName === this.name) {
        changed.prototypeToken = {
          ...(changed.prototypeToken || {}),
          name: changed.name
        };
      }
    }
  }

  _onUpdate(changed, options, userId) {
    super._onUpdate?.(changed, options, userId);
    if ((game?.user?.id && game.user.id !== userId) || this.isToken) return;
    if (!changed.img && !changed.name) return;

    const activeTokens = typeof this.getActiveTokens === "function"
      ? this.getActiveTokens(true, true)
      : [];

    for (const tokenDoc of activeTokens || []) {
      if (!tokenDoc?.actorLink) continue;
      const patch = {};
      if (changed.img) {
        const tokSrc = tokenDoc.texture?.src;
        if (!tokSrc || tokSrc === "icons/svg/mystery-man.svg" || tokSrc === options?.wingsPrevImg) {
          patch["texture.src"] = changed.img;
        }
      }
      if (changed.name) {
        if (!tokenDoc.name || tokenDoc.name === options?.wingsPrevName) {
          patch.name = changed.name;
        }
      }
      if (Object.keys(patch).length && typeof tokenDoc.update === "function") {
        tokenDoc.update(patch);
      }
    }
  }

  async rollAttribute(attrKey) {
    const attr = this.system.attributes[attrKey];
    if (!attr) return;
    const formula = `2d6 ${formatSignedTerm(attr.value)}`;
    const label = `Prueba de Valor: ${attr.label}`;
    const roll = await new Roll("2d6 + @mod", { mod: attr.value }).evaluate();
    await this.#recordLastRoll(formula, label);
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: renderChatCard({
        title: label,
        subtitle: formula,
        tone: "default"
      })
    });
  }

  async rollSkill(skillKey) {
    const skill = WINGS_CONFIG.skills[skillKey];
    if (!skill) return;
    const attr = this.system.attributes[skill.attr];
    const isProficient = Boolean(this.system.skillProficiencies?.[skillKey]);
    const mod = isProficient ? (attr?.value ?? 0) : 0;
    const formula = isProficient ? `2d6 ${formatSignedTerm(mod)}` : "2d6";
    const profTag = isProficient ? `Con proficiencia (${attr?.label || skill.attr} ${formatPoints(mod)})` : "Sin proficiencia (solo 2d6)";
    const label = `Habilidad: ${skill.name}`;
    const roll = isProficient
      ? await new Roll("2d6 + @mod", { mod }).evaluate()
      : await new Roll("2d6").evaluate();
    await this.#recordLastRoll(formula, label);
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: renderChatCard({
        title: label,
        subtitle: profTag,
        tone: "default",
        bodyHtml: `<p class="wor-chat-note wor-chat-note--muted">${skill.description}</p>`
      })
    });
  }

  async rollDefense(isParry = false) {
    const sys = this.system;
    const tech = sys.attributes.technique.value;
    const parryCost = WINGS_CONFIG.combatRules.parryPACost;
    const parryDie = sys.derived?.parryDie || WINGS_CONFIG.combatRules.parryBonusDie;
    const parryBonus = sys.derived?.parryBonus || 0;

    let counterBonusNote = "";

    if (isParry) {
      if (sys.resources.pa.value < parryCost) {
        return ui.notifications.warn(`No tienes suficientes PA para realizar una Parada (${parryCost} PA).`);
      }
      const nextParries = (sys.combat.parriesThisRound || 0) + 1;
      const updateData = {
        "system.resources.pa.value": sys.resources.pa.value - parryCost,
        "system.combat.parriesThisRound": nextParries
      };
      if (sys.archetype === "counter" && nextParries > 1) {
        const nextConf = Math.min(
          WINGS_CONFIG.combatRules.maxConfidence,
          sys.resources.confidence.value + WINGS_CONFIG.combatRules.counterMultiParryConfidence
        );
        updateData["system.resources.confidence.value"] = nextConf;
        counterBonusNote = `<p class="wor-chat-note wor-chat-note--conf">Pasiva Counter/Reversal (+${WINGS_CONFIG.combatRules.counterMultiParryConfidence} Confianza por múltiples Paradas — Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
      }
      await this.update(updateData);
    }

    const bonusPart = isParry && parryBonus > 0 ? ` + ${parryBonus}` : "";
    const formula = isParry
      ? `2d6 ${formatSignedTerm(tech)} + ${parryDie}${bonusPart}`
      : `2d6 ${formatSignedTerm(tech)}`;
    const title = isParry ? `Parada Manual (Reacción - ${parryCost} PA)` : "Guardia Manual";
    const roll = await new Roll(formula).evaluate();
    await this.#recordLastRoll(formula, title);

    const extra = isParry
      ? `<p class="wor-chat-note wor-chat-note--muted"><em>Si bloqueas con éxito en rango de toque, puedes gastar 1 PA extra para Lanzamiento o Ataque en Carrera.</em></p>${counterBonusNote}`
      : "";
    const buttonsHtml = isParry ? this.#buildParryFollowupButtons() : "";
    const flags = isParry ? { "wings-of-relience": { parryPayload: { defenderUuid: this.uuid } } } : undefined;

    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flags,
      flavor: renderChatCard({
        title,
        subtitle: formula,
        tone: isParry ? "parry" : "default",
        bodyHtml: extra,
        buttonsHtml
      })
    });
  }

  async useParryFollowup(actionKey) {
    if (!["lanzamiento", "carrera"].includes(actionKey)) return;
    return this.useUniversalAction(actionKey, {
      paCostOverride: 1,
      titleSuffix: " (Contra-reacción de Parada)"
    });
  }

  static async useParryFollowupFromMessage(message, actionKey) {
    const payload = message?.getFlag("wings-of-relience", "parryPayload");
    if (!payload?.defenderUuid) return;
    const defender = await fromUuid(payload.defenderUuid);
    if (!defender) return ui.notifications.warn("No se encontró el defensor para ejecutar la contra-reacción.");
    if (!defender.isOwner) return ui.notifications.warn("No tienes permiso para actuar con este personaje.");
    return defender.useParryFollowup(actionKey);
  }

  async useUniversalAction(actionKey, { paCostOverride = null, titleSuffix = "" } = {}) {
    const action = WINGS_CONFIG.universalActions[actionKey];
    if (!action) return;

    if (actionKey === "lanzamiento" && game.user.targets?.size) {
      for (const token of game.user.targets) {
        if (token.actor?.statuses?.has?.("derribado")) {
          ui.notifications.warn("No puedes usar Lanzamiento contra un objetivo que ya está Derribado.");
          return;
        }
      }
    }

    const sys = this.system;
    const attrs = sys.attributes;
    const inCombo = sys.combat.inCombo;

    const isIniciador = action.tags.includes("Iniciador");
    const isCombo = action.tags.includes("Combo");
    const isRemate = action.tags.includes("Remate");
    const baseCost = paCostOverride ?? action.paCost;
    const finalCost = this.#getEffectivePACost(baseCost, inCombo && isCombo);

    if (sys.resources.pa.value < finalCost) {
      return ui.notifications.warn(`No tienes suficientes PA. Necesitas ${finalCost} PA.`);
    }

    const effectDesc = typeof action.effectText === "function" ? action.effectText(attrs) : action.effectText;
    const tagsHtml = renderTagsHtml(action.tags);
    const displayTitle = `${action.name}${titleSuffix}`;

    if (!action.isAttack) {
      const updateData = {
        "system.resources.pa.value": sys.resources.pa.value - finalCost,
        "system.combat.inCombo": false,
        "system.combat.comboHits": 0,
        "system.combat.cancelNextFinisher": false,
        "system.combat.lastComboActionKey": ""
      };
      if (actionKey === "esprintar") {
        const sprintGain = Math.max(0, attrs.agility.value);
        updateData["system.combat.sprintBonus"] = (sys.combat.sprintBonus || 0) + sprintGain;
      }
      await this.update(updateData);

      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: renderChatCard({
          title: displayTitle,
          subtitle: `${finalCost} PA`,
          tone: "default",
          tags: tagsHtml,
          bodyHtml: `<p>${effectDesc}</p>`
        })
      });
    }

    const archDie = action.archetypeDieKey ? getArchetypeAttackDie(sys.archetype, action.archetypeDieKey) : null;
    const punosBonus = actionKey === "ligero" && (sys.activePerkKeys || sys.perks || []).includes("punosVeloces") ? 2 : 0;
    const baseFlatDmg = action.dmgFlat(attrs) + punosBonus;
    const atkStatKey = sys.combat.attackStat || "technique";
    const baseAtkMod = attrs[atkStatKey]?.value ?? 0;
    const actionAtkBonus = action.atkBonus(attrs);
    const effectHtml = `<p class="wor-chat-note wor-chat-note--muted">${effectDesc}</p>`;

    return this.#dispatchAttackSequence({
      title: displayTitle,
      actionId: `univ:${actionKey}`,
      paCost: finalCost,
      tagsHtml,
      baseAtkMod,
      extraAtkBonus: actionAtkBonus,
      archDiceTerms: archDie ? [archDie] : [],
      flatDmg: baseFlatDmg,
      hitCount: 1,
      isAutoHit: false,
      isIniciador,
      isCombo,
      isRemate,
      isThrow: actionKey === "lanzamiento",
      appliesProne: actionKey === "lanzamiento",
      effectHtml
    });
  }

  async useSpecialMove(itemId) {
    const item = this.items.get(itemId);
    if (!item) return;

    const sys = this.system;
    const attrs = sys.attributes;
    const perks = sys.activePerkKeys || sys.perks || [];
    const mSys = item.system;
    const props = (mSys.properties || []).map(normalizePropertyKey);
    const propMap = WINGS_CONFIG.specialMoveProperties;
    const category = mSys.effectiveCategory || mSys.category || "contacto";

    if (props.includes("patearSuelo") && game.user.targets?.size) {
      const hasProneTarget = [...game.user.targets].some((t) => t.actor?.statuses?.has?.("derribado"));
      if (!hasProneTarget) {
        ui.notifications.warn("Patear el suelo solo puede ejecutarse contra un objetivo en estado Derribado.");
        return;
      }
    }

    const isIniciador = props.includes("iniciativa");
    const isCombo = props.includes("encadenable") || (sys.archetype === "zooner" && category === "proyectil");
    const isRemate = props.includes("rematador");
    const isInofensivo = mSys.isInofensivo || props.includes("inofensivo");
    const isAutoHit = props.includes("destinoSeguro");
    const isRompeguardias = props.includes("rompeguardias");
    const isCommandGrab = category === "agarre";
    const isUnparryable = category === "proyectil" && perks.includes("zooner_trayectoria");
    const appliesProne = props.includes("derribador");
    const hasVigor = props.includes("vigor");
    const hasSanador = props.includes("sanador");
    const hasDesgastante = props.includes("desgastante");
    const coverImg = item.img || "";

    const baseCost = mSys.moveType === "libre" ? 0 : (mSys.paCost ?? 2);
    const finalCost = baseCost === 0 ? 0 : this.#getEffectivePACost(baseCost, sys.combat.inCombo && isCombo);

    if (sys.resources.pa.value < finalCost) {
      return ui.notifications.warn(`No tienes suficientes PA para ${item.name} (${finalCost} PA).`);
    }

    const tagsHtml = renderTagsHtml(mSys.computedTags || [mSys.tags]);
    const propDescriptions = props
      .map((k) => propMap[k])
      .filter(Boolean)
      .map((p) => `<li><strong>${p.label}:</strong> ${p.description}</li>`)
      .join("");

    // Categoría Contraataque: tirada de moneda (1d2) antes de gastar PA
    let counterCoinNote = "";
    if (category === "contraataque") {
      const coinRoll = await new Roll("1d2").evaluate();
      if (coinRoll.total === 2) {
        return coinRoll.toMessage({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flavor: renderChatCard({
            title: `Contraataque fallido: ${item.name}`,
            subtitle: "0 PA",
            tone: "parry",
            coverImg,
            tags: tagsHtml,
            bodyHtml: `<p class="wor-chat-note wor-chat-note--fail">Resultado 1d2 = 2: el contraataque no se activa (no pierdes PA).</p>`
          })
        });
      }
      counterCoinNote = `<p class="wor-chat-note wor-chat-note--ok">Moneda de Contraataque (1d2 = 1): ¡Contraataque activado!</p>`;
      if (perks.includes("cnt_tortuga")) {
        const nextConf = Math.min(WINGS_CONFIG.combatRules.maxConfidence, sys.resources.confidence.value + 1);
        await this.update({ "system.resources.confidence.value": nextConf });
        counterCoinNote += `<p class="wor-chat-note wor-chat-note--conf">La Tortuga: +1 Confianza al activar Contraataque (Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
      }
    }

    const archDiceTerms = props
      .filter((k) => Boolean(propMap[k]?.archetypeDieTier))
      .map((k) => getArchetypeTierDie(sys.archetype, propMap[k].archetypeDieTier))
      .filter(Boolean);

    const supportBaseVal = mSys.supportBase ?? mSys.balance?.baseValue ?? mSys.damageBase ?? 0;
    const healFormula = archDiceTerms.length
      ? `${archDiceTerms.join(" + ")} ${formatSignedTerm(supportBaseVal)}`
      : `${supportBaseVal}`;
    const healPayload = (hasVigor || hasSanador)
      ? {
          actorUuid: this.uuid,
          targetSelf: hasVigor && !hasSanador,
          canHealAlly: hasSanador,
          healFormula,
          sourceName: item.name
        }
      : null;
    const selfCostPayload = hasDesgastante
      ? {
          actorUuid: this.uuid,
          hpLoss: Math.floor(supportBaseVal / 2),
          sourceName: item.name
        }
      : null;

    const vitalityButtonsHtml = [
      healPayload
        ? `<button type="button" class="wor-chat-btn wor-chat-btn--heal" data-wings-chat-action="applyHealing">Aplicar Curación (${healFormula})</button>`
        : "",
      selfCostPayload
        ? `<button type="button" class="wor-chat-btn wor-chat-btn--graze" data-wings-chat-action="applySelfCost">Aplicar Desgaste (-${selfCostPayload.hpLoss} HP)</button>`
        : ""
    ].join("");

    const effectHtml = [
      counterCoinNote,
      propDescriptions ? `<ul>${propDescriptions}</ul>` : "",
      mSys.description ? `<p class="wor-chat-note wor-chat-note--muted">${mSys.description}</p>` : ""
    ].join("");

    if (isInofensivo) {
      const nextCombo = sys.combat.inCombo ? (isCombo || isIniciador) : isIniciador;
      const nextHits = !sys.combat.inCombo
        ? (isIniciador ? 1 : 0)
        : ((isCombo || isIniciador) ? sys.combat.comboHits : 0);

      await this.update({
        "system.resources.pa.value": sys.resources.pa.value - finalCost,
        "system.combat.inCombo": nextCombo,
        "system.combat.comboHits": nextHits,
        "system.combat.cancelNextFinisher": false,
        "system.combat.lastComboActionKey": nextCombo && isCombo ? `item:${item.id}` : ""
      });

      const flags = {};
      if (healPayload) flags.healPayload = healPayload;
      if (selfCostPayload) flags.selfCostPayload = selfCostPayload;

      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        flags: Object.keys(flags).length ? { "wings-of-relience": flags } : undefined,
        content: renderChatCard({
          title: item.name,
          subtitle: `${finalCost} PA`,
          tone: "default",
          coverImg,
          tags: tagsHtml,
          bodyHtml: `<p><strong>Valor de soporte / efecto base:</strong> ${supportBaseVal}</p>${effectHtml}`,
          buttonsHtml: vitalityButtonsHtml
        })
      });
    }

    const qualityProp = props.find((k) => Boolean(propMap[k]?.skillKey));
    const atkAttrKey = qualityProp
      ? WINGS_CONFIG.skills[propMap[qualityProp].skillKey]?.attr || "technique"
      : (isCommandGrab ? "might" : (sys.combat.attackStat || "technique"));
    const atkAttrLabel = WINGS_CONFIG.attributes[atkAttrKey]?.label || atkAttrKey;
    const baseAtkMod = attrs[atkAttrKey]?.value ?? 0;

    // Pasiva Grappler: dado adicional de arquetipo en Command Grabs
    if (isCommandGrab && sys.archetype === "grappler") {
      const extraDie = getArchetypeTierDie("grappler", "potente");
      if (extraDie) archDiceTerms.push(extraDie);
    }

    // Ejecuciones: Múltiple (1d4 hasta sacar 1), Tri-ataque (3), Doble Golpe (2), o 1
    let hitCount = mSys.hitCount || 1;
    let multipleNote = "";
    if (mSys.isMultiple || props.includes("multiple")) {
      const d4Rolls = [];
      let count = 0;
      for (let step = 0; step < 10; step += 1) {
        const r = await new Roll("1d4").evaluate();
        d4Rolls.push(r.total);
        count += 1;
        if (r.total === 1) break;
      }
      hitCount = count;
      multipleNote = `<p class="wor-chat-note wor-chat-note--ok">Múltiple (1d4: [${d4Rolls.join(", ")}]): ${hitCount} ejecución(es).</p>`;
    }

    const categoryPerkDmg = ((category === "proyectil" && perks.includes("zooner_potencia")) ? 5 : 0)
      + ((category === "agarre" && perks.includes("grap_someter")) ? 5 : 0)
      + ((category === "contraataque" && perks.includes("cnt_contraofensiva")) ? 5 : 0);
    const extraAtkBonus = (category === "agarre" && perks.includes("grap_especialista")) ? 1 : 0;

    const perHitBase = ((hitCount > 1 || mSys.isMultiple)
      ? Math.floor((mSys.damageBase ?? 0) / 2)
      : (mSys.damageBase ?? 0)) + categoryPerkDmg;

    return this.#dispatchAttackSequence({
      title: item.name,
      actionId: `item:${item.id}`,
      paCost: finalCost,
      tagsHtml,
      baseAtkMod,
      extraAtkBonus,
      atkStatLabel: atkAttrLabel,
      archDiceTerms,
      flatDmg: perHitBase,
      hitCount,
      isAutoHit,
      isRompeguardias,
      isUnparryable,
      isCommandGrab,
      appliesProne,
      coverImg,
      isIniciador,
      isCombo,
      isRemate,
      isThrow: false,
      effectHtml: `${multipleNote}${effectHtml}`,
      healPayload,
      selfCostPayload,
      vitalityButtonsHtml
    });
  }

  async addPerkFromData(perkData, { spendWing = false } = {}) {
    const raw = typeof perkData?.toObject === "function" ? perkData.toObject() : perkData;
    if (!raw) return null;

    const pSys = raw.system || {};
    const perkKey = pSys.perkKey || "";
    const repeatable = Boolean(pSys.repeatable);
    const maxStacks = pSys.maxStacks || 1;
    const wingCost = pSys.wingCost ?? 1;

    const existingPerks = this.system.activePerkKeys || this.system.perks || [];
    if (perkKey) {
      const existingCount = countPerk(existingPerks, perkKey);
      if (!repeatable && existingCount > 0) {
        ui.notifications.warn(`Ya posees el perk '${raw.name}'.`);
        return null;
      }
      if (repeatable && existingCount >= maxStacks) {
        ui.notifications.warn(`'${raw.name}' ya alcanzó su máximo de ${maxStacks} veces.`);
        return null;
      }
    }

    if (spendWing && wingCost > 0) {
      const curWings = this.system.progression?.wings || 0;
      if (curWings < wingCost) {
        ui.notifications.warn("No tienes Alas suficientes para comprar este perk.");
        return null;
      }
      await this.update({ "system.progression.wings": curWings - wingCost });
    }

    const cleanItemData = {
      name: raw.name || "Nuevo Perk",
      type: "perk",
      img: raw.img || "icons/svg/upgrade.svg",
      system: {
        perkKey,
        category: pSys.category || "general",
        archetype: pSys.archetype || "",
        tier: pSys.tier ?? 0,
        repeatable,
        maxStacks,
        wingCost,
        effectSummary: pSys.effectSummary || "",
        isAutomated: Boolean(pSys.isAutomated),
        description: pSys.description || ""
      }
    };

    const created = await this.createEmbeddedDocuments("Item", [cleanItemData]);
    return created?.[0] ?? null;
  }

  async useRuptureMove(index) {
    const move = this.system.ruptureMoves?.[index];
    if (!move) return;
    const cost = move.confidenceCost || 1;
    if (this.system.resources.confidence.value < cost) {
      return ui.notifications.warn(`No tienes suficiente Confianza para ${move.name} (${cost} Confianza).`);
    }
    const nextConf = Math.max(0, this.system.resources.confidence.value - cost);
    await this.update({ "system.resources.confidence.value": nextConf });

    const bodyParts = [
      move.trigger ? `<p><strong>Condición / Acción previa:</strong> ${move.trigger}</p>` : "",
      move.description ? `<p>${move.description}</p>` : "",
      `<p class="wor-chat-note wor-chat-note--muted">Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>.</p>`
    ].join("");

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: renderChatCard({
        title: `Movimiento de Ruptura: ${move.name}`,
        subtitle: `-${cost} Confianza`,
        tone: "rupture",
        bodyHtml: bodyParts
      })
    });
  }

  static async rollDamageFromMessage(message) {
    const payload = message?.getFlag("wings-of-relience", "attackPayload");
    if (!payload) return;

    const actor = await fromUuid(payload.actorUuid);
    if (!actor) return ui.notifications.warn("No se encontró el personaje atacante.");
    if (!actor.isOwner) return ui.notifications.warn("No tienes permiso para tirar daño con este personaje.");

    if (!payload.wasInCombo && payload.isIniciador && !message.getFlag("wings-of-relience", "comboConfirmed")) {
      if (!actor.system.combat.inCombo) {
        await actor.update({
          "system.combat.inCombo": true,
          "system.combat.comboHits": 1,
          "system.combat.cancelNextFinisher": false,
          "system.combat.lastComboActionKey": payload.isCombo && payload.actionId ? payload.actionId : ""
        });
      }
      if (message.isOwner) {
        await message.setFlag("wings-of-relience", "comboConfirmed", true);
      }
    }

    const demoledoresBonus = payload.demoledoresBonus || 0;
    const effectiveFormula = demoledoresBonus > 0
      ? `${payload.dmgFormula} + ${demoledoresBonus}`
      : payload.dmgFormula;

    const dmgRoll = await new Roll(effectiveFormula).evaluate();
    const diceResults = dmgRoll.dice.flatMap((d) => d.results.map((r) => r.result));
    const breakdown = diceResults.length ? `${effectiveFormula} [${diceResults.join(", ")}]` : `${effectiveFormula}`;
    const mtNote = payload.extraMitigation > 0
      ? `Restar MT base +${payload.extraMitigation} del rival`
      : "Restar MT del rival";
    const demoledoresNote = demoledoresBonus > 0
      ? `<p class="wor-chat-note wor-chat-note--fail">Golpes Demoledores (+${demoledoresBonus} daño por superar Guardia por 4 o más).</p>`
      : "";

    const damagePayload = {
      damage: dmgRoll.total,
      extraMitigation: payload.extraMitigation || 0,
      ignoreMT: false,
      appliesProne: Boolean(payload.appliesProne),
      sourceName: payload.actionName,
      attackerUuid: actor.uuid,
      attackerName: actor.name
    };

    const buttonsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--apply" data-wings-chat-action="applyDamage">
      Aplicar Daño al Objetivo (${dmgRoll.total} - MT)
    </button>`;

    const bodyHtml = [
      `<p><strong>Total:</strong> <span class="wor-chat-note wor-chat-note--fail">${dmgRoll.total}</span> <code>(${breakdown})</code> <em>(${mtNote})</em></p>`,
      demoledoresNote,
      payload.effectHtml || ""
    ].join("");

    return dmgRoll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor }),
      flags: { "wings-of-relience": { damagePayload } },
      flavor: renderChatCard({
        title: `Daño: ${payload.actionName}`,
        subtitle: `${dmgRoll.total} Daño`,
        tone: "damage",
        bodyHtml,
        buttonsHtml
      })
    });
  }

  static async applyDamageToTargets({ damage, extraMitigation = 0, ignoreMT = false, appliesProne = false, sourceName = "Ataque", attackerUuid = null }) {
    const targets = game.user.targets?.size
      ? [...game.user.targets]
      : (canvas?.tokens?.controlled || []);

    if (!targets.length) {
      return ui.notifications.warn("Marca un objetivo (Target) o selecciona un token en el mapa para aplicar el daño.");
    }

    const appliedLines = [];
    let defeatedCount = 0;

    for (const token of targets) {
      const targetActor = token.actor;
      if (!targetActor) continue;
      if (!targetActor.isOwner) {
        ui.notifications.warn(`Solo el DJ o propietario de ${targetActor.name} puede aplicarle daño.`);
        continue;
      }

      const baseMT = targetActor.system.derived?.mt ?? 0;
      const totalMT = ignoreMT ? 0 : baseMT + extraMitigation;
      const netDamage = Math.max(0, damage - totalMT);
      const prevHP = targetActor.system.resources.hp.value;
      const nextHP = Math.max(0, prevHP - netDamage);

      await targetActor.update({ "system.resources.hp.value": nextHP });

      let statusNote = "";
      if (appliesProne && typeof targetActor.toggleStatusEffect === "function") {
        await targetActor.toggleStatusEffect("derribado", { active: true });
        statusNote += " <strong>(Derribado)</strong>";
      }

      let defeatNote = "";
      if (nextHP === 0 && prevHP > 0) {
        if (typeof targetActor.toggleStatusEffect === "function") {
          await targetActor.toggleStatusEffect("inconsciente", { active: true });
        }
        if (targetActor.uuid !== attackerUuid) {
          defeatedCount += 1;
        }
        defeatNote = `<br/><strong>${targetActor.name} cae a 0 HP (Inconsciente).</strong>`;
      }
      const mtText = ignoreMT ? "ignora MT" : `${damage} - ${totalMT} MT`;

      appliedLines.push(
        `<li><strong>${targetActor.name}</strong> recibe <strong style="color:#b91c1c;">${netDamage}</strong> de daño (${mtText}) — HP: <strong>${nextHP}/${targetActor.system.resources.hp.max}</strong>${statusNote}${defeatNote}</li>`
      );
    }

    if (!appliedLines.length) return;

    let confidenceNote = "";
    if (defeatedCount > 0 && attackerUuid && getSetting("defeatConfidenceReward", true)) {
      const attacker = await fromUuid(attackerUuid);
      const reward = defeatedCount * WINGS_CONFIG.combatRules.defeatConfidenceReward;
      if (attacker && attacker.isOwner) {
        const nextConf = Math.min(
          WINGS_CONFIG.combatRules.maxConfidence,
          attacker.system.resources.confidence.value + reward
        );
        await attacker.update({ "system.resources.confidence.value": nextConf });
        confidenceNote = `<p class="wor-chat-note wor-chat-note--conf">${attacker.name} recibe +${reward} Confianza por reducir a 0 HP al oponente (Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
      } else if (attacker) {
        confidenceNote = `<p class="wor-chat-note wor-chat-note--conf">El DJ debe otorgar +${reward} Confianza a ${attacker.name} por reducir a 0 HP al oponente.</p>`;
      }
    }

    return ChatMessage.create({
      content: renderChatCard({
        title: `Daño aplicado: ${sourceName}`,
        tone: "damage",
        bodyHtml: `<ul>${appliedLines.join("")}</ul>${confidenceNote}`
      })
    });
  }

  static async applyHealingFromMessage(message) {
    const payload = message?.getFlag("wings-of-relience", "healPayload");
    if (!payload) return;

    const sourceActor = await fromUuid(payload.actorUuid);
    const healRoll = await new Roll(payload.healFormula).evaluate();
    const recipients = payload.targetSelf
      ? (sourceActor ? [sourceActor] : [])
      : (game.user.targets?.size
          ? [...game.user.targets].map((t) => t.actor).filter(Boolean)
          : (sourceActor ? [sourceActor] : []));

    if (!recipients.length) {
      return ui.notifications.warn("No se encontró un objetivo válido para aplicar la curación.");
    }

    const lines = [];
    for (const actor of recipients) {
      if (!actor.isOwner) {
        ui.notifications.warn(`Solo el DJ o propietario de ${actor.name} puede curarle HP.`);
        continue;
      }
      const prevHP = actor.system.resources.hp.value;
      const maxHP = actor.system.resources.hp.max;
      const nextHP = Math.min(maxHP, prevHP + healRoll.total);
      await actor.update({ "system.resources.hp.value": nextHP });
      lines.push(`<li><strong>${actor.name}</strong> recupera <strong>+${nextHP - prevHP} HP</strong> (HP: <strong>${nextHP}/${maxHP}</strong>).</li>`);
    }

    if (!lines.length) return;

    return healRoll.toMessage({
      speaker: sourceActor ? ChatMessage.getSpeaker({ actor: sourceActor }) : undefined,
      flavor: renderChatCard({
        title: `Curación: ${payload.sourceName}`,
        subtitle: `+${healRoll.total}`,
        tone: "round",
        bodyHtml: `<ul>${lines.join("")}</ul>`
      })
    });
  }

  static async applySelfCostFromMessage(message) {
    const payload = message?.getFlag("wings-of-relience", "selfCostPayload");
    if (!payload) return;

    const actor = await fromUuid(payload.actorUuid);
    if (!actor) return ui.notifications.warn("No se encontró el personaje para aplicar el desgaste.");
    if (!actor.isOwner) return ui.notifications.warn("No tienes permiso para modificar los HP de este personaje.");

    const prevHP = actor.system.resources.hp.value;
    const nextHP = Math.max(0, prevHP - (payload.hpLoss || 0));
    await actor.update({ "system.resources.hp.value": nextHP });

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: renderChatCard({
        title: `Desgastante: ${payload.sourceName}`,
        subtitle: `-${payload.hpLoss} HP`,
        tone: "damage",
        bodyHtml: `<p><strong>${actor.name}</strong> pierde <strong>${payload.hpLoss} HP</strong> por desgaste (HP: <strong>${nextHP}/${actor.system.resources.hp.max}</strong>).</p>`
      })
    });
  }

  static async rollGrabDefenseFromMessage(message, statKey = "agility") {
    const payload = message?.getFlag("wings-of-relience", "attackPayload");
    if (!payload?.isCommandGrab) return;

    const chosenStat = statKey === "might" ? "might" : "agility";
    let defender = canvas?.tokens?.controlled?.find((t) => t.actor?.isOwner)?.actor;
    if (!defender && game.user.targets?.size) {
      defender = [...game.user.targets].find((t) => t.actor?.isOwner)?.actor;
    }
    if (!defender && game.user.character?.isOwner) {
      defender = game.user.character;
    }

    if (!defender) {
      return ui.notifications.warn("Selecciona tu token (o marca objetivo) para resistir el Agarre.");
    }

    const attr = defender.system.attributes?.[chosenStat];
    const mod = attr?.value ?? 0;
    const defFormula = `2d6 ${formatSignedTerm(mod)}`;
    const defRoll = await new Roll(defFormula).evaluate();

    let resultHtml = "";
    if (defRoll.total > payload.atkTotal) {
      resultHtml = `<p class="wor-chat-note wor-chat-note--ok">AGARRE EVITADO (${defRoll.total} vs ${payload.atkTotal} del atacante).</p>`;
    } else if (defRoll.total === payload.atkTotal) {
      resultHtml = `<p class="wor-chat-note wor-chat-note--warn">EMPATE (${defRoll.total} vs ${payload.atkTotal}): volver a tirar (tirada enfrentada).</p>`;
    } else {
      resultHtml = `<p class="wor-chat-note wor-chat-note--fail">AGARRE CONECTA (${defRoll.total} vs ${payload.atkTotal} del atacante).</p>`;
    }

    return defRoll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: defender }),
      flavor: renderChatCard({
        title: `Tirada Enfrentada: ${defender.name}`,
        subtitle: attr?.label || chosenStat,
        tone: "parry",
        bodyHtml: `<p><strong>Contra:</strong> ${payload.actionName}</p>${resultHtml}`
      })
    });
  }

  static async rollManualParryFromMessage(message) {
    const payload = message?.getFlag("wings-of-relience", "attackPayload");
    if (!payload) return;

    if (payload.wasInCombo) {
      return ui.notifications.warn("No se puede usar Parada durante un combo.");
    }
    if (payload.isRompeguardias || payload.isUnparryable) {
      return ui.notifications.warn("Este ataque no puede ser parado.");
    }
    if (payload.isCommandGrab) {
      return ui.notifications.warn("Los Agarres (Command Grabs) no pueden ser detenidos con Parada.");
    }

    const guardResults = payload.guardResults || [];
    const controlledUuids = new Set(
      (canvas?.tokens?.controlled || []).map((t) => t.actor?.uuid).filter(Boolean)
    );

    let defender = null;
    let matchedGuardEntry = null;

    for (const entry of guardResults) {
      const candidate = await fromUuid(entry.targetUuid);
      if (!candidate || !candidate.isOwner) continue;
      if (!defender || controlledUuids.has(candidate.uuid)) {
        defender = candidate;
        matchedGuardEntry = entry;
        if (controlledUuids.has(candidate.uuid)) break;
      }
    }

    if (!defender) {
      const controlledActor = canvas?.tokens?.controlled?.find((t) => t.actor?.isOwner)?.actor;
      if (controlledActor) {
        defender = controlledActor;
      } else if (game.user.character?.isOwner) {
        defender = game.user.character;
      }
    }

    if (!defender) {
      return ui.notifications.warn("Selecciona tu token (o marca objetivo) para realizar Parada manual.");
    }

    if (!matchedGuardEntry) {
      return defender.rollDefense(true);
    }

    const parryCost = WINGS_CONFIG.combatRules.parryPACost;
    if (defender.system.resources.pa.value < parryCost) {
      return ui.notifications.warn(`${defender.name} no tiene suficientes PA para realizar una Parada (${parryCost} PA).`);
    }

    const nextParries = (defender.system.combat.parriesThisRound || 0) + 1;
    const updateData = {
      "system.resources.pa.value": defender.system.resources.pa.value - parryCost,
      "system.combat.parriesThisRound": nextParries
    };
    let counterBonusNote = "";
    if (defender.system.archetype === "counter" && nextParries > 1) {
      const nextConf = Math.min(
        WINGS_CONFIG.combatRules.maxConfidence,
        defender.system.resources.confidence.value + WINGS_CONFIG.combatRules.counterMultiParryConfidence
      );
      updateData["system.resources.confidence.value"] = nextConf;
      counterBonusNote = `<p class="wor-chat-note wor-chat-note--conf">Pasiva Counter/Reversal (+${WINGS_CONFIG.combatRules.counterMultiParryConfidence} Confianza por múltiples Paradas — Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
    }

    await defender.update(updateData);

    const parryDie = defender.system.derived?.parryDie || WINGS_CONFIG.combatRules.parryBonusDie;
    const parryBonus = defender.system.derived?.parryBonus || 0;
    const parryFormula = parryBonus > 0 ? `${parryDie} + ${parryBonus}` : parryDie;
    const parryRoll = await new Roll(parryFormula).evaluate();
    const newGuardTotal = matchedGuardEntry.guardTotal + parryRoll.total;
    const blocked = payload.atkTotal <= newGuardTotal;

    const resultLine = blocked
      ? `<p class="wor-chat-note wor-chat-note--ok">PARADA EXITOSA: Ataque bloqueado (${matchedGuardEntry.guardTotal} Guardia + ${parryRoll.total} Parada = ${newGuardTotal} vs ${payload.atkTotal} Ataque).</p><p class="wor-chat-note wor-chat-note--muted"><em>Si estás en rango de toque, puedes gastar 1 PA extra para Lanzamiento o Ataque en Carrera.</em></p>${counterBonusNote}`
      : `<p class="wor-chat-note wor-chat-note--fail">PARADA INSUFICIENTE: El ataque supera la defensa (${matchedGuardEntry.guardTotal} Guardia + ${parryRoll.total} Parada = ${newGuardTotal} vs ${payload.atkTotal} Ataque).</p>${counterBonusNote}`;

    const buttonsHtml = blocked ? defender.#buildParryFollowupButtons() : "";
    const flags = blocked ? { "wings-of-relience": { parryPayload: { defenderUuid: defender.uuid } } } : undefined;

    return parryRoll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: defender }),
      flags,
      flavor: renderChatCard({
        title: `Parada Manual de ${defender.name}`,
        subtitle: `${parryCost} PA`,
        tone: "parry",
        bodyHtml: `<p><strong>Contra:</strong> ${payload.actionName}</p>${resultLine}`,
        buttonsHtml
      })
    });
  }

  async useBurla() {
    const sys = this.system;
    const cost = WINGS_CONFIG.combatRules.burlaPACost;
    const hasHeroe = (sys.activePerkKeys || sys.perks || []).includes("elHeroeDeLosNinos");
    const gain = hasHeroe
      ? WINGS_CONFIG.combatRules.burlaHeroeConfidenceGain
      : WINGS_CONFIG.combatRules.burlaConfidenceGain;

    if (sys.resources.pa.value < cost) {
      return ui.notifications.warn(`No tienes suficientes PA para Burla (${cost} PA).`);
    }

    const nextConf = Math.min(WINGS_CONFIG.combatRules.maxConfidence, sys.resources.confidence.value + gain);
    await this.update({
      "system.resources.pa.value": sys.resources.pa.value - cost,
      "system.resources.confidence.value": nextConf,
      "system.combat.inCombo": false,
      "system.combat.comboHits": 0,
      "system.combat.cancelNextFinisher": false,
      "system.combat.lastComboActionKey": ""
    });

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: renderChatCard({
        title: "Burla",
        subtitle: `${cost} PA`,
        tone: "conf",
        bodyHtml: `<p>Te mofas de tu oponente. <strong>+${gain} Confianza</strong>${hasHeroe ? " (El héroe de los niños)" : ""} (Actual: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>).</p>`
      })
    });
  }

  async useQuiebre() {
    const sys = this.system;
    const cost = WINGS_CONFIG.combatRules.quiebrePACost;

    if (sys.resources.pa.value < cost) {
      return ui.notifications.warn(`No tienes suficientes PA para Quiebre (${cost} PA).`);
    }

    await this.update({ "system.resources.pa.value": sys.resources.pa.value - cost });

    const brokenTargets = [];
    for (const token of game.user.targets) {
      const targetActor = token.actor;
      if (!targetActor) continue;
      brokenTargets.push(targetActor.name);
      if (targetActor.isOwner && targetActor.system.combat?.inCombo) {
        await targetActor.update({
          "system.combat.inCombo": false,
          "system.combat.comboHits": 0,
          "system.combat.cancelNextFinisher": false,
          "system.combat.lastComboActionKey": ""
        });
      }
    }

    const targetNote = brokenTargets.length
      ? `<p><strong>Objetivo(s):</strong> ${brokenTargets.join(", ")}.</p>`
      : "";

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: renderChatCard({
        title: "Quiebre (Reacción)",
        subtitle: `${cost} PA`,
        tone: "quiebre",
        bodyHtml: `${targetNote}<p>Rompes el combo enemigo de forma prematura, cancelando su acción actual y haciéndole perder los PA gastados.</p>`
      })
    });
  }

  async useReroll() {
    const sys = this.system;
    const cost = WINGS_CONFIG.combatRules.rerollConfidenceCost;

    if (sys.resources.confidence.value < cost) {
      return ui.notifications.warn(`No tienes suficiente Confianza para Re-roll (necesitas ${cost}).`);
    }

    const nextConf = Math.max(0, sys.resources.confidence.value - cost);
    await this.update({ "system.resources.confidence.value": nextConf });

    const formula = sys.combat.lastRollFormula || "2d6";
    const label = sys.combat.lastRollLabel || "Tirada (2d6)";
    const roll = await new Roll(formula).evaluate();

    return roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: renderChatCard({
        title: "Re-roll",
        subtitle: `-${cost} Confianza`,
        tone: "conf",
        bodyHtml: `<p><strong>Repitiendo:</strong> ${label} | Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong></p><p class="wor-chat-note wor-chat-note--muted"><em>Debes quedarte con el resultado de esta nueva tirada.</em></p>`
      })
    });
  }

  async useCancel() {
    const sys = this.system;
    const cost = WINGS_CONFIG.combatRules.cancelConfidenceCost;

    if (sys.resources.confidence.value < cost) {
      return ui.notifications.warn(`No tienes suficiente Confianza para Cancel (necesitas ${cost}).`);
    }

    const nextConf = Math.max(0, sys.resources.confidence.value - cost);
    const currentHits = Math.max(1, sys.combat.comboHits || 0);

    await this.update({
      "system.resources.confidence.value": nextConf,
      "system.combat.inCombo": true,
      "system.combat.comboHits": currentHits,
      "system.combat.cancelNextFinisher": sys.combat.inCombo
    });

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: renderChatCard({
        title: "Cancel",
        subtitle: `-${cost} Confianza`,
        tone: "conf",
        bodyHtml: `<p>Remate cancelado. <strong>En Combo</strong> se mantiene activo (Golpes acumulados: <strong>${currentHits}</strong>).</p><p class="wor-chat-note wor-chat-note--muted">Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>.</p>`
      })
    });
  }

  #buildParryFollowupButtons() {
    return `<button type="button" class="wor-chat-btn wor-chat-btn--followup" data-wings-chat-action="parryFollowup" data-followup="lanzamiento">Lanzamiento (1 PA)</button><button type="button" class="wor-chat-btn wor-chat-btn--followup" data-wings-chat-action="parryFollowup" data-followup="carrera">Ataque en Carrera (1 PA)</button>`;
  }

  #getEffectivePACost(baseCost, applyComboDiscount) {
    if (!applyComboDiscount) return baseCost;
    return Math.max(
      WINGS_CONFIG.combatRules.minPACost,
      baseCost - WINGS_CONFIG.combatRules.comboPACostReduction
    );
  }

  async #applyAttackSpendAndCombo({ paCost, isIniciador, isCombo, isRemate, actionId = "" }) {
    const sys = this.system;
    const rules = WINGS_CONFIG.combatRules;
    const wasInCombo = sys.combat.inCombo;
    const hitConfirmed = wasInCombo;

    if (wasInCombo && isCombo && actionId && sys.combat.lastComboActionKey === actionId) {
      ui.notifications.warn("Regla de Combo: no puedes repetir la misma acción con etiqueta Combo dos veces en un mismo turno.");
    }

    let nextComboState = false;
    let newComboHits = 0;
    let isFinisherTriggered = false;
    let extraFinisherDamage = 0;
    let cancelConsumed = false;
    let confidenceGain = 0;

    if (wasInCombo) {
      newComboHits = (sys.combat.comboHits || 0) + 1;
      if (isRemate) {
        isFinisherTriggered = true;
        if ((sys.activePerkKeys || sys.perks || []).includes("rush_expertoCombos") && newComboHits >= 4) {
          extraFinisherDamage = 6;
        }
        if (newComboHits >= rules.comboConfidenceThreshold) {
          confidenceGain = rules.comboConfidenceReward;
        }
        if (sys.combat.cancelNextFinisher) {
          nextComboState = true;
          cancelConsumed = true;
        } else {
          nextComboState = false;
        }
      } else if (isCombo || isIniciador) {
        nextComboState = true;
      } else {
        nextComboState = false;
      }
    } else if (isIniciador) {
      nextComboState = true;
      newComboHits = 1;
    }

    const comboEnded = wasInCombo && !nextComboState;
    const nextConfidence = Math.min(rules.maxConfidence, sys.resources.confidence.value + confidenceGain);

    const updateData = {
      "system.resources.pa.value": sys.resources.pa.value - paCost,
      "system.resources.confidence.value": nextConfidence,
      "system.combat.inCombo": nextComboState,
      "system.combat.comboHits": newComboHits,
      "system.combat.cancelNextFinisher": cancelConsumed ? false : sys.combat.cancelNextFinisher,
      "system.combat.lastComboActionKey": nextComboState && isCombo ? actionId : ""
    };
    if (sys.archetype === "rushdown" && comboEnded) {
      updateData["system.combat.rushdownBonusReady"] = true;
    }

    await this.update(updateData);

    const extraMitigation = hitConfirmed
      ? Math.min(rules.comboMitigationMax, Math.max(0, (newComboHits - 1) * rules.comboMitigationPerHit))
      : 0;

    return {
      hitConfirmed,
      newComboHits,
      extraMitigation,
      isFinisherTriggered,
      extraFinisherDamage,
      cancelConsumed,
      confidenceGain,
      nextConfidence,
      comboEnded
    };
  }

  #buildComboBannerHtml(comboResult) {
    if (!comboResult.hitConfirmed) return "";
    const parts = [
      `<p class="wor-chat-note wor-chat-note--ok">HIT-CONFIRM EN COMBO (Golpe #${comboResult.newComboHits}) — Conecta automáticamente sin tirada de ataque.</p>`,
      `<p><strong>Mitigación extra acumulada del rival:</strong> +${comboResult.extraMitigation} MT (máx. +${WINGS_CONFIG.combatRules.comboMitigationMax}).</p>`
    ];
    if (comboResult.isFinisherTriggered) {
      const totalFinisher = WINGS_CONFIG.combatRules.finisherBonusDamage + (comboResult.extraFinisherDamage || 0);
      const expertoTag = comboResult.extraFinisherDamage ? " (incluye +6 Experto en combos)" : "";
      parts.push(`<p class="wor-chat-note wor-chat-note--fail">[REMATE EN COMBO] +${totalFinisher} Daño incluido${expertoTag}</p>`);
    }
    if (comboResult.confidenceGain > 0) {
      parts.push(`<p class="wor-chat-note wor-chat-note--conf">+${comboResult.confidenceGain} Confianza por combo de ${comboResult.newComboHits} golpes (Total: ${comboResult.nextConfidence}/10)</p>`);
    }
    if (comboResult.cancelConsumed) {
      parts.push(`<p class="wor-chat-note wor-chat-note--warn">Cancel aplicado: el combo sigue activo.</p>`);
    }
    return parts.join("");
  }

  #buildAttackPassiveNotes(archetypeKey, attrs, comboResult, isThrow = false, rushdownApplied = false) {
    const notes = [];
    if (rushdownApplied) {
      notes.push(`<em>Pasiva Rushdown (+2 al ataque tras combo aplicado).</em>`);
    }
    if (archetypeKey === "heavyHitter" && !comboResult.hitConfirmed) {
      notes.push(`<em>Heavy Hitter:</em> Si fallas por 3 o menos, infliges <strong>${attrs.might.value}</strong> de daño inevitable (ignora MT).`);
    }
    if (archetypeKey === "footsies" && !isThrow) {
      notes.push(`<em>Footsies/Poke:</em> +1 casilla extra de rango en golpes universales.`);
    }
    if (archetypeKey === "rushdown" && comboResult.comboEnded) {
      notes.push(`<em>Rushdown:</em> Al completar combo, +2 al próximo ataque contra este mismo oponente.`);
    }
    if (!notes.length) return "";
    return `<p class="wor-chat-note wor-chat-note--muted">${notes.join("<br/>")}</p>`;
  }

  async #dispatchAttackSequence({
    title,
    actionId = "",
    paCost,
    tagsHtml,
    baseAtkMod = 0,
    extraAtkBonus = 0,
    atkStatLabel = "",
    archDiceTerms = [],
    flatDmg = 0,
    hitCount = 1,
    isAutoHit = false,
    isRompeguardias = false,
    isUnparryable = false,
    isCommandGrab = false,
    appliesProne = false,
    coverImg = "",
    isIniciador = false,
    isCombo = false,
    isRemate = false,
    isThrow = false,
    effectHtml = "",
    healPayload = null,
    selfCostPayload = null,
    vitalityButtonsHtml = ""
  }) {
    const sys = this.system;
    const attrs = sys.attributes;
    const perks = sys.activePerkKeys || sys.perks || [];
    const wasInCombo = sys.combat.inCombo;

    let comboResult = {
      hitConfirmed: false,
      newComboHits: 0,
      extraMitigation: 0,
      isFinisherTriggered: false,
      extraFinisherDamage: 0,
      cancelConsumed: false,
      confidenceGain: 0,
      nextConfidence: sys.resources.confidence.value,
      comboEnded: false
    };

    const rushdownApplied = Boolean(!wasInCombo && !isAutoHit && sys.archetype === "rushdown" && sys.combat.rushdownBonusReady);

    if (wasInCombo) {
      comboResult = await this.#applyAttackSpendAndCombo({
        paCost,
        isIniciador,
        isCombo,
        isRemate,
        actionId
      });
    } else {
      const spendUpdate = { "system.resources.pa.value": sys.resources.pa.value - paCost };
      if (rushdownApplied) spendUpdate["system.combat.rushdownBonusReady"] = false;
      await this.update(spendUpdate);
    }

    const totalAtkBonus = extraAtkBonus + (rushdownApplied ? 2 : 0);
    const atkFormula = totalAtkBonus !== 0 ? "2d6 + @base + @bonus" : "2d6 + @base";
    const atkRollData = totalAtkBonus !== 0 ? { base: baseAtkMod, bonus: totalAtkBonus } : { base: baseAtkMod };
    const atkDisplayFormula = totalAtkBonus !== 0
      ? `2d6 ${formatSignedTerm(baseAtkMod)} ${formatSignedTerm(totalAtkBonus)}`
      : `2d6 ${formatSignedTerm(baseAtkMod)}`;

    const passiveHtml = this.#buildAttackPassiveNotes(sys.archetype, attrs, comboResult, isThrow, rushdownApplied);
    const comboBannerHtml = this.#buildComboBannerHtml(comboResult);
    const autoGuardEnabled = getSetting("autoGuard", true);
    const targets = (!wasInCombo && !isAutoHit && autoGuardEnabled && game.user.targets?.size)
      ? [...game.user.targets]
      : [];
    const messages = [];

    for (let i = 0; i < hitCount; i += 1) {
      const hitTitle = hitCount > 1 ? `${title} (Impacto ${i + 1}/${hitCount})` : title;
      const finisherPart = comboResult.isFinisherTriggered && i === hitCount - 1
        ? (WINGS_CONFIG.combatRules.finisherBonusDamage + (comboResult.extraFinisherDamage || 0))
        : 0;
      const totalFlat = flatDmg + finisherPart;
      const dmgFormula = archDiceTerms.length
        ? `${archDiceTerms.join(" + ")} ${formatSignedTerm(totalFlat)}`
        : `${totalFlat}`;

      const hitCoverImg = i === 0 ? coverImg : "";
      const paSubtitle = i === 0 ? `${paCost} PA` : "";
      const hitVitalityBtns = i === hitCount - 1 ? vitalityButtonsHtml : "";
      const extraFlags = {};
      if (i === hitCount - 1 && healPayload) extraFlags.healPayload = healPayload;
      if (i === hitCount - 1 && selfCostPayload) extraFlags.selfCostPayload = selfCostPayload;

      if (wasInCombo) {
        const attackPayload = {
          actorUuid: this.uuid,
          actionId,
          actionName: hitTitle,
          dmgFormula,
          extraMitigation: comboResult.extraMitigation,
          demoledoresBonus: 0,
          isIniciador,
          isCombo,
          wasInCombo: true,
          isRompeguardias,
          isUnparryable,
          isCommandGrab,
          appliesProne,
          isFinisherTriggered: comboResult.isFinisherTriggered && i === hitCount - 1,
          effectHtml
        };
        const buttonsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--damage" data-wings-chat-action="rollDamage">
          Tirar Daño (${dmgFormula})
        </button>${hitVitalityBtns}`;

        const msg = await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flags: { "wings-of-relience": { attackPayload, ...extraFlags } },
          content: renderChatCard({
            title: hitTitle,
            subtitle: paSubtitle,
            tone: "attack",
            coverImg: hitCoverImg,
            tags: tagsHtml,
            bodyHtml: `${i === 0 ? comboBannerHtml : ""}${passiveHtml}${effectHtml}`,
            buttonsHtml
          })
        });
        messages.push(msg);
        continue;
      }

      if (isAutoHit) {
        const attackPayload = {
          actorUuid: this.uuid,
          actionId,
          actionName: hitTitle,
          dmgFormula,
          extraMitigation: 0,
          demoledoresBonus: 0,
          isIniciador,
          isCombo,
          wasInCombo: false,
          isRompeguardias,
          isUnparryable,
          isCommandGrab,
          appliesProne,
          isFinisherTriggered: false,
          effectHtml
        };
        const grazeBtnHtml = sys.archetype === "heavyHitter"
          ? `<button type="button" class="wor-chat-btn wor-chat-btn--graze" data-wings-chat-action="applyGrazeDamage">Fallo &le;3 (${attrs.might.value} sin MT)</button>`
          : "";
        const buttonsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--damage" data-wings-chat-action="rollDamage">
            Tirar Daño (${dmgFormula})
          </button>${grazeBtnHtml}${hitVitalityBtns}`;

        const msg = await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flags: { "wings-of-relience": { attackPayload, ...extraFlags } },
          content: renderChatCard({
            title: hitTitle,
            subtitle: paSubtitle,
            tone: "attack",
            coverImg: hitCoverImg,
            tags: tagsHtml,
            bodyHtml: `<p class="wor-chat-note wor-chat-note--ok">Destino Seguro: impacta automáticamente si se cumplen las condiciones.</p>${passiveHtml}${effectHtml}`,
            buttonsHtml
          })
        });
        messages.push(msg);
        continue;
      }

      const atkRoll = await new Roll(atkFormula, atkRollData).evaluate();
      if (i === 0) await this.#recordLastRoll(atkDisplayFormula, title);

      const guardResults = [];
      let guardSummaryHtml = "";

      if (isCommandGrab) {
        guardSummaryHtml = `<p class="wor-chat-note wor-chat-note--conf">Agarre (Command Grab): Tirada enfrentada (Poder atacante vs Agilidad o Poder defensor). No puede ser detenido con Parada.</p>`;
      } else if (!autoGuardEnabled) {
        guardSummaryHtml = `<p class="wor-chat-note wor-chat-note--muted"><em>Guardia automática desactivada en ajustes del mundo.</em></p>`;
      } else {
        for (const token of targets) {
          const targetActor = token.actor;
          if (!targetActor) continue;
          const targetTech = targetActor.system.attributes?.technique?.value ?? 0;
          const guardFormula = `2d6 ${formatSignedTerm(targetTech)}`;
          const guardRoll = await new Roll(guardFormula).evaluate();
          const hits = atkRoll.total > guardRoll.total;
          const demoledoresTriggered = hits && perks.includes("heavy_demoledores") && (atkRoll.total - guardRoll.total) >= 4;
          const heavyHitterGraze = !hits && sys.archetype === "heavyHitter" && (guardRoll.total - atkRoll.total) <= 3;
          guardResults.push({
            targetUuid: targetActor.uuid,
            targetName: targetActor.name,
            guardTotal: guardRoll.total,
            guardFormula,
            guardDice: guardRoll.dice[0]?.results?.map((r) => r.result) || [],
            hits,
            demoledoresTriggered,
            heavyHitterGraze
          });
        }

        if (guardResults.length > 0) {
          const rows = guardResults.map((g) => {
            const diceTxt = g.guardDice.length ? `[${g.guardDice.join(", ")}]` : "";
            const statusHtml = g.hits
              ? `<strong style="color:#15803d;">CONECTA</strong>${g.demoledoresTriggered ? " <em>(Golpes Demoledores +4)</em>" : ""}`
              : `<strong style="color:#b91c1c;">BLOQUEADO POR GUARDIA</strong>${g.heavyHitterGraze ? ` <em>(Fallo &le;3: Heavy Hitter)</em>` : ""}`;
            return `<li><strong>${g.targetName}:</strong> Guardia automática <strong>${g.guardTotal}</strong> <code>(${g.guardFormula} ${diceTxt})</code> — ${statusHtml}</li>`;
          });
          guardSummaryHtml = `<ul>${rows.join("")}</ul>`;
        } else {
          guardSummaryHtml = `<p class="wor-chat-note wor-chat-note--muted"><em>Sin objetivo marcado (Target): Guardia automática no evaluada.</em></p>`;
        }
      }

      const demoledoresBonus = guardResults.some((g) => g.demoledoresTriggered) ? 4 : 0;

      const attackPayload = {
        actorUuid: this.uuid,
        actionId,
        actionName: hitTitle,
        dmgFormula,
        extraMitigation: 0,
        demoledoresBonus,
        isIniciador,
        isCombo,
        wasInCombo: false,
        isRompeguardias,
        isUnparryable,
        isCommandGrab,
        appliesProne,
        atkTotal: atkRoll.total,
        guardResults,
        isFinisherTriggered: false,
        effectHtml
      };

      let defenseBtnsHtml = "";
      if (isCommandGrab) {
        defenseBtnsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--parry" data-wings-chat-action="resistGrab" data-resist-stat="agility">Resistir (Agilidad)</button><button type="button" class="wor-chat-btn wor-chat-btn--parry" data-wings-chat-action="resistGrab" data-resist-stat="might">Resistir (Poder)</button>`;
      } else if (isRompeguardias) {
        defenseBtnsHtml = `<span class="wor-chat-note wor-chat-note--warn">Rompeguardias: sin Parada</span>`;
      } else if (isUnparryable) {
        defenseBtnsHtml = `<span class="wor-chat-note wor-chat-note--warn">Trayectoria impredecible: sin Parada</span>`;
      } else {
        defenseBtnsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--parry" data-wings-chat-action="manualParry">Parada (+1d4 | 1 PA)</button>`;
      }

      const grazeBtnHtml = sys.archetype === "heavyHitter"
        ? `<button type="button" class="wor-chat-btn wor-chat-btn--graze" data-wings-chat-action="applyGrazeDamage">Fallo &le;3 (${attrs.might.value} sin MT)</button>`
        : "";

      const buttonsHtml = `<button type="button" class="wor-chat-btn wor-chat-btn--damage" data-wings-chat-action="rollDamage">
          Tirar Daño (${dmgFormula})
        </button>${defenseBtnsHtml}${grazeBtnHtml}${hitVitalityBtns}`;

      const statLabelNote = atkStatLabel ? ` <em>(${atkStatLabel})</em>` : "";
      const msg = await atkRoll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        flags: { "wings-of-relience": { attackPayload, ...extraFlags } },
        flavor: renderChatCard({
          title: `Tirada de Ataque: ${hitTitle}${statLabelNote}`,
          subtitle: paSubtitle,
          tone: "attack",
          coverImg: hitCoverImg,
          tags: tagsHtml,
          bodyHtml: `${guardSummaryHtml}${passiveHtml}${effectHtml}`,
          buttonsHtml
        })
      });
      messages.push(msg);
    }

    return messages.length === 1 ? messages[0] : messages;
  }

  async #recordLastRoll(formula, label) {
    await this.update({
      "system.combat.lastRollFormula": formula,
      "system.combat.lastRollLabel": label
    });
  }
}
