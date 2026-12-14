import { WINGS_CONFIG } from "../config.mjs";
import {
  formatPoints,
  formatSignedTerm,
  getArchetypeAttackDie,
  getArchetypeTierDie,
  normalizePropertyKey
} from "../helpers.mjs";

/**
 * Documento Actor principal para The Wings of Relience.
 * Centraliza tiradas, combos, Guardia automática, Parada manual, Confianza y Perks.
 */
export class WingsActor extends Actor {
  async rollAttribute(attrKey) {
    const attr = this.system.attributes[attrKey];
    if (!attr) return;
    const formula = `2d6 ${formatSignedTerm(attr.value)}`;
    const label = `Prueba de Valor: ${attr.label}`;
    const roll = await new Roll("2d6 + @mod", { mod: attr.value }).evaluate();
    await this.#recordLastRoll(formula, label);
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: `<strong>${label}</strong>`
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
      flavor: `<strong>${label}</strong> — <em>${profTag}</em><p style="font-size:12px;color:#555;margin:2px 0 0;">${skill.description}</p>`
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
        counterBonusNote = `<p style="color:#7e22ce;font-weight:bold;font-size:12px;margin:4px 0 0;">Pasiva Counter/Reversal (+${WINGS_CONFIG.combatRules.counterMultiParryConfidence} Confianza por múltiples Paradas — Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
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
      ? `<p style="font-size:12px;margin:4px 0 0;"><em>Si bloqueas con éxito en rango de toque, puedes gastar 1 PA extra para Lanzamiento o Ataque en Carrera.</em></p>${counterBonusNote}`
      : "";

    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: `<strong>${title}</strong>${extra}`
    });
  }

  async useUniversalAction(actionKey) {
    const action = WINGS_CONFIG.universalActions[actionKey];
    if (!action) return;

    const sys = this.system;
    const attrs = sys.attributes;
    const inCombo = sys.combat.inCombo;

    const isIniciador = action.tags.includes("Iniciador");
    const isCombo = action.tags.includes("Combo");
    const isRemate = action.tags.includes("Remate");
    const finalCost = this.#getEffectivePACost(action.paCost, inCombo && isCombo);

    if (sys.resources.pa.value < finalCost) {
      return ui.notifications.warn(`No tienes suficientes PA. Necesitas ${finalCost} PA.`);
    }

    const effectDesc = typeof action.effectText === "function" ? action.effectText(attrs) : action.effectText;
    const tagsHtml = this.#renderTagsHtml(action.tags);

    if (!action.isAttack) {
      const updateData = {
        "system.resources.pa.value": sys.resources.pa.value - finalCost,
        "system.combat.inCombo": false,
        "system.combat.comboHits": 0,
        "system.combat.cancelNextFinisher": false
      };
      if (actionKey === "esprintar") {
        const sprintGain = Math.max(0, attrs.agility.value);
        updateData["system.combat.sprintBonus"] = (sys.combat.sprintBonus || 0) + sprintGain;
      }
      await this.update(updateData);

      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div>
          <h3 style="margin:0;">${action.name} (${finalCost} PA)</h3>
          <div style="margin:4px 0;">${tagsHtml}</div>
          <p>${effectDesc}</p>
        </div>`
      });
    }

    const archDie = action.archetypeDieKey ? getArchetypeAttackDie(sys.archetype, action.archetypeDieKey) : null;
    const punosBonus = actionKey === "ligero" && (sys.perks || []).includes("punosVeloces") ? 2 : 0;
    const baseFlatDmg = action.dmgFlat(attrs) + punosBonus;
    const atkStatKey = sys.combat.attackStat || "technique";
    const baseAtkMod = attrs[atkStatKey]?.value ?? 0;
    const actionAtkBonus = action.atkBonus(attrs);
    const atkDisplayFormula = `2d6 ${formatSignedTerm(baseAtkMod)} ${formatSignedTerm(actionAtkBonus)}`;
    const effectHtml = `<p style="font-size:12px;color:#555;margin:4px 0 0;">${effectDesc}</p>`;

    return this.#dispatchAttackSequence({
      title: action.name,
      paCost: finalCost,
      tagsHtml,
      atkFormula: "2d6 + @base + @bonus",
      atkRollData: { base: baseAtkMod, bonus: actionAtkBonus },
      atkDisplayFormula,
      archDiceTerms: archDie ? [archDie] : [],
      flatDmg: baseFlatDmg,
      hitCount: 1,
      isAutoHit: false,
      isIniciador,
      isCombo,
      isRemate,
      isThrow: actionKey === "lanzamiento",
      effectHtml
    });
  }

  async useSpecialMove(itemId) {
    const item = this.items.get(itemId);
    if (!item) return;

    const sys = this.system;
    const attrs = sys.attributes;
    const mSys = item.system;
    const props = (mSys.properties || []).map(normalizePropertyKey);
    const propMap = WINGS_CONFIG.specialMoveProperties;
    const category = mSys.effectiveCategory || mSys.category || "contacto";

    const isIniciador = props.includes("iniciativa");
    const isCombo = props.includes("encadenable") || (sys.archetype === "zooner" && category === "proyectil");
    const isRemate = props.includes("rematador");
    const isInofensivo = mSys.isInofensivo || props.includes("inofensivo");
    const isAutoHit = props.includes("destinoSeguro");
    const isRompeguardias = props.includes("rompeguardias");
    const isCommandGrab = category === "agarre";
    const coverImg = item.img || "";

    const baseCost = mSys.moveType === "libre" ? 0 : (mSys.paCost ?? 2);
    const finalCost = baseCost === 0 ? 0 : this.#getEffectivePACost(baseCost, sys.combat.inCombo && isCombo);

    if (sys.resources.pa.value < finalCost) {
      return ui.notifications.warn(`No tienes suficientes PA para ${item.name} (${finalCost} PA).`);
    }

    const tagsHtml = this.#renderTagsHtml(mSys.computedTags || [mSys.tags]);
    const propDescriptions = props
      .map((k) => propMap[k])
      .filter(Boolean)
      .map((p) => `<li><strong>${p.label}:</strong> ${p.description}</li>`)
      .join("");
    const coverBanner = coverImg && !coverImg.endsWith("item-bag.svg")
      ? `<div style="margin:0 0 6px;"><img src="${coverImg}" alt="${item.name}" style="width:100%;max-height:110px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"/></div>`
      : "";

    // Categoría Contraataque: tirada de moneda (1d2) antes de gastar PA
    let counterCoinNote = "";
    if (category === "contraataque") {
      const coinRoll = await new Roll("1d2").evaluate();
      if (coinRoll.total === 2) {
        return coinRoll.toMessage({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flavor: `<div>
            ${coverBanner}
            <h3 style="margin:0;">Contraataque fallido: ${item.name}</h3>
            <p style="color:#b91c1c;font-weight:bold;margin:4px 0;">Resultado 1d2 = 2: el contraataque no se activa (no pierdes PA).</p>
          </div>`
        });
      }
      counterCoinNote = `<p style="color:#15803d;font-weight:bold;font-size:12px;margin:4px 0;">Moneda de Contraataque (1d2 = 1): ¡Contraataque activado!</p>`;
    }

    const effectHtml = [
      counterCoinNote,
      propDescriptions ? `<ul style="font-size:12px;margin:4px 0 4px 16px;padding:0;">${propDescriptions}</ul>` : "",
      mSys.description ? `<p style="font-size:12px;color:#555;margin:2px 0 0;">${mSys.description}</p>` : ""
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
        "system.combat.cancelNextFinisher": false
      });

      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div>
          ${coverBanner}
          <h3 style="margin:0;">${item.name} (${finalCost} PA)</h3>
          <div style="margin:4px 0;">${tagsHtml}</div>
          <p><strong>Valor de soporte / efecto base:</strong> ${mSys.supportBase ?? mSys.balance?.baseValue ?? mSys.damageBase}</p>
          ${effectHtml}
        </div>`
      });
    }

    const qualityProp = props.find((k) => Boolean(propMap[k]?.skillKey));
    const atkAttrKey = qualityProp
      ? WINGS_CONFIG.skills[propMap[qualityProp].skillKey]?.attr || "technique"
      : (isCommandGrab ? "might" : (sys.combat.attackStat || "technique"));
    const atkAttrLabel = WINGS_CONFIG.attributes[atkAttrKey]?.label || atkAttrKey;
    const baseAtkMod = attrs[atkAttrKey]?.value ?? 0;

    const archDiceTerms = props
      .filter((k) => Boolean(propMap[k]?.archetypeDieTier))
      .map((k) => getArchetypeTierDie(sys.archetype, propMap[k].archetypeDieTier))
      .filter(Boolean);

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
      multipleNote = `<p style="font-size:12px;color:#1d4ed8;font-weight:bold;margin:4px 0;">Múltiple (1d4: [${d4Rolls.join(", ")}]): ${hitCount} ejecución(es).</p>`;
    }

    const perHitBase = (hitCount > 1 || mSys.isMultiple)
      ? Math.floor((mSys.damageBase ?? 0) / 2)
      : (mSys.damageBase ?? 0);

    return this.#dispatchAttackSequence({
      title: item.name,
      paCost: finalCost,
      tagsHtml,
      atkFormula: "2d6 + @base",
      atkRollData: { base: baseAtkMod },
      atkDisplayFormula: `2d6 ${formatSignedTerm(baseAtkMod)}`,
      atkStatLabel: atkAttrLabel,
      archDiceTerms,
      flatDmg: perHitBase,
      hitCount,
      isAutoHit,
      isRompeguardias,
      isCommandGrab,
      coverImg,
      isIniciador,
      isCombo,
      isRemate,
      isThrow: false,
      effectHtml: `${multipleNote}${effectHtml}`
    });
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

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div>
        <h3 style="margin:0;color:#6b21a8;">Movimiento de Ruptura: ${move.name} (-${cost} Confianza)</h3>
        ${move.trigger ? `<p style="font-size:12px;margin:4px 0;"><strong>Condición / Acción previa:</strong> ${move.trigger}</p>` : ""}
        ${move.description ? `<p style="margin:4px 0;">${move.description}</p>` : ""}
        <p style="font-size:12px;color:#555;margin:4px 0 0;">Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>.</p>
      </div>`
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
          "system.combat.cancelNextFinisher": false
        });
      }
      if (message.isOwner) {
        await message.setFlag("wings-of-relience", "comboConfirmed", true);
      }
    }

    const dmgRoll = await new Roll(payload.dmgFormula).evaluate();
    const diceResults = dmgRoll.dice.flatMap((d) => d.results.map((r) => r.result));
    const breakdown = diceResults.length ? `${payload.dmgFormula} [${diceResults.join(", ")}]` : `${payload.dmgFormula}`;
    const mtNote = payload.extraMitigation > 0
      ? `Restar MT base +${payload.extraMitigation} del rival`
      : "Restar MT del rival";

    const damagePayload = {
      damage: dmgRoll.total,
      extraMitigation: payload.extraMitigation || 0,
      ignoreMT: false,
      sourceName: payload.actionName,
      attackerUuid: actor.uuid,
      attackerName: actor.name
    };

    const applyBtnHtml = `<div style="margin-top:6px;">
      <button type="button" data-wings-chat-action="applyDamage" style="width:100%;padding:5px 8px;background:#991b1b;color:#fff;border:1px solid #dc2626;border-radius:3px;font-weight:bold;cursor:pointer;">
        Aplicar Daño al Objetivo (${dmgRoll.total} - MT)
      </button>
    </div>`;

    return dmgRoll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor }),
      flags: { "wings-of-relience": { damagePayload } },
      flavor: `<div>
        <h3 style="margin:0;">Daño: ${payload.actionName}</h3>
        <p style="font-size:14px;margin:4px 0;"><strong>Total:</strong> <span style="color:#b91c1c;font-weight:bold;">${dmgRoll.total}</span> <code>(${breakdown})</code> <em>(${mtNote})</em></p>
        ${payload.effectHtml || ""}
        ${applyBtnHtml}
      </div>`
    });
  }

  static async applyDamageToTargets({ damage, extraMitigation = 0, ignoreMT = false, sourceName = "Ataque", attackerUuid = null }) {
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

      let defeatNote = "";
      if (nextHP === 0 && prevHP > 0) {
        if (targetActor.uuid !== attackerUuid) {
          defeatedCount += 1;
        }
        defeatNote = `<br/><strong>${targetActor.name} cae a 0 HP (Inconsciente).</strong>`;
      }
      const mtText = ignoreMT ? "ignora MT" : `${damage} - ${totalMT} MT`;

      appliedLines.push(
        `<li><strong>${targetActor.name}</strong> recibe <strong style="color:#b91c1c;">${netDamage}</strong> de daño (${mtText}) — HP: <strong>${nextHP}/${targetActor.system.resources.hp.max}</strong>${defeatNote}</li>`
      );
    }

    if (!appliedLines.length) return;

    let confidenceNote = "";
    if (defeatedCount > 0 && attackerUuid) {
      const attacker = await fromUuid(attackerUuid);
      const reward = defeatedCount * WINGS_CONFIG.combatRules.defeatConfidenceReward;
      if (attacker && attacker.isOwner) {
        const nextConf = Math.min(
          WINGS_CONFIG.combatRules.maxConfidence,
          attacker.system.resources.confidence.value + reward
        );
        await attacker.update({ "system.resources.confidence.value": nextConf });
        confidenceNote = `<p style="color:#7e22ce;font-weight:bold;margin:6px 0 0;">${attacker.name} recibe +${reward} Confianza por reducir a 0 HP al oponente (Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
      } else if (attacker) {
        confidenceNote = `<p style="color:#7e22ce;font-weight:bold;margin:6px 0 0;">El DJ debe otorgar +${reward} Confianza a ${attacker.name} por reducir a 0 HP al oponente.</p>`;
      }
    }

    return ChatMessage.create({
      content: `<div>
        <h4 style="margin:0 0 4px;">Daño aplicado: ${sourceName}</h4>
        <ul style="margin:0 0 0 16px;padding:0;">${appliedLines.join("")}</ul>
        ${confidenceNote}
      </div>`
    });
  }

  static async rollManualParryFromMessage(message) {
    const payload = message?.getFlag("wings-of-relience", "attackPayload");
    if (!payload) return;

    if (payload.wasInCombo) {
      return ui.notifications.warn("No se puede usar Parada durante un combo.");
    }
    if (payload.isRompeguardias) {
      return ui.notifications.warn("Este ataque tiene Rompeguardias y no puede ser parado.");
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
      counterBonusNote = `<p style="color:#7e22ce;font-weight:bold;font-size:12px;margin:4px 0 0;">Pasiva Counter/Reversal (+${WINGS_CONFIG.combatRules.counterMultiParryConfidence} Confianza por múltiples Paradas — Total: ${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}).</p>`;
    }

    await defender.update(updateData);

    const parryDie = defender.system.derived?.parryDie || WINGS_CONFIG.combatRules.parryBonusDie;
    const parryBonus = defender.system.derived?.parryBonus || 0;
    const parryFormula = parryBonus > 0 ? `${parryDie} + ${parryBonus}` : parryDie;
    const parryRoll = await new Roll(parryFormula).evaluate();
    const newGuardTotal = matchedGuardEntry.guardTotal + parryRoll.total;
    const blocked = payload.atkTotal <= newGuardTotal;

    const resultLine = blocked
      ? `<p style="color:#15803d;font-weight:bold;margin:4px 0;">PARADA EXITOSA: Ataque bloqueado (${matchedGuardEntry.guardTotal} Guardia + ${parryRoll.total} Parada = ${newGuardTotal} vs ${payload.atkTotal} Ataque).</p><p style="font-size:12px;margin:2px 0 0;"><em>Si estás en rango de toque, puedes gastar 1 PA extra para Lanzamiento o Ataque en Carrera.</em></p>${counterBonusNote}`
      : `<p style="color:#b91c1c;font-weight:bold;margin:4px 0;">PARADA INSUFICIENTE: El ataque supera la defensa (${matchedGuardEntry.guardTotal} Guardia + ${parryRoll.total} Parada = ${newGuardTotal} vs ${payload.atkTotal} Ataque).</p>${counterBonusNote}`;

    return parryRoll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: defender }),
      flavor: `<div>
        <h3 style="margin:0;">Parada Manual de ${defender.name} (${parryCost} PA)</h3>
        <p style="font-size:12px;margin:2px 0;"><strong>Contra:</strong> ${payload.actionName}</p>
        ${resultLine}
      </div>`
    });
  }

  async useBurla() {
    const sys = this.system;
    const cost = WINGS_CONFIG.combatRules.burlaPACost;
    const hasHeroe = (sys.perks || []).includes("elHeroeDeLosNinos");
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
      "system.combat.cancelNextFinisher": false
    });

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div>
        <h3 style="margin:0;">Burla (${cost} PA)</h3>
        <p style="margin:4px 0;">Te mofas de tu oponente. <strong>+${gain} Confianza</strong>${hasHeroe ? " (El héroe de los niños)" : ""} (Actual: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>).</p>
      </div>`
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
          "system.combat.cancelNextFinisher": false
        });
      }
    }

    const targetNote = brokenTargets.length
      ? `<p style="margin:4px 0;"><strong>Objetivo(s):</strong> ${brokenTargets.join(", ")}.</p>`
      : "";

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div>
        <h3 style="margin:0;">Quiebre (Reacción - ${cost} PA)</h3>
        ${targetNote}
        <p style="margin:4px 0;">Rompes el combo enemigo de forma prematura, cancelando su acción actual y haciéndole perder los PA gastados.</p>
      </div>`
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
      flavor: `<div>
        <h3 style="margin:0;">Re-roll (-${cost} Confianza)</h3>
        <p style="margin:4px 0;"><strong>Repitiendo:</strong> ${label} | Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong></p>
        <p style="font-size:12px;color:#555;margin:0;"><em>Debes quedarte con el resultado de esta nueva tirada.</em></p>
      </div>`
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
      content: `<div>
        <h3 style="margin:0;">Cancel (-${cost} Confianza)</h3>
        <p style="margin:4px 0;">Remate cancelado. <strong>En Combo</strong> se mantiene activo (Golpes acumulados: <strong>${currentHits}</strong>).</p>
        <p style="font-size:12px;color:#555;margin:0;">Confianza restante: <strong>${nextConf}/${WINGS_CONFIG.combatRules.maxConfidence}</strong>.</p>
      </div>`
    });
  }

  #getEffectivePACost(baseCost, applyComboDiscount) {
    if (!applyComboDiscount) return baseCost;
    return Math.max(
      WINGS_CONFIG.combatRules.minPACost,
      baseCost - WINGS_CONFIG.combatRules.comboPACostReduction
    );
  }

  async #applyAttackSpendAndCombo({ paCost, isIniciador, isCombo, isRemate }) {
    const sys = this.system;
    const rules = WINGS_CONFIG.combatRules;
    const wasInCombo = sys.combat.inCombo;
    const hitConfirmed = wasInCombo;

    let nextComboState = false;
    let newComboHits = 0;
    let isFinisherTriggered = false;
    let cancelConsumed = false;
    let confidenceGain = 0;

    if (wasInCombo) {
      newComboHits = (sys.combat.comboHits || 0) + 1;
      if (isRemate) {
        isFinisherTriggered = true;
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

    const nextConfidence = Math.min(rules.maxConfidence, sys.resources.confidence.value + confidenceGain);

    await this.update({
      "system.resources.pa.value": sys.resources.pa.value - paCost,
      "system.resources.confidence.value": nextConfidence,
      "system.combat.inCombo": nextComboState,
      "system.combat.comboHits": newComboHits,
      "system.combat.cancelNextFinisher": cancelConsumed ? false : sys.combat.cancelNextFinisher
    });

    const extraMitigation = hitConfirmed
      ? Math.min(rules.comboMitigationMax, Math.max(0, (newComboHits - 1) * rules.comboMitigationPerHit))
      : 0;

    return {
      hitConfirmed,
      newComboHits,
      extraMitigation,
      isFinisherTriggered,
      cancelConsumed,
      confidenceGain,
      nextConfidence,
      comboEnded: wasInCombo && !nextComboState
    };
  }

  #buildComboBannerHtml(comboResult) {
    if (!comboResult.hitConfirmed) return "";
    const parts = [
      `<p style="color:#15803d;font-weight:bold;margin:4px 0;">HIT-CONFIRM EN COMBO (Golpe #${comboResult.newComboHits}) — Conecta automáticamente sin tirada de ataque.</p>`,
      `<p style="color:#7c2d12;font-size:13px;margin:2px 0;"><strong>Mitigación extra acumulada del rival:</strong> +${comboResult.extraMitigation} MT (máx. +${WINGS_CONFIG.combatRules.comboMitigationMax}).</p>`
    ];
    if (comboResult.isFinisherTriggered) {
      parts.push(`<p style="color:#b91c1c;font-weight:bold;margin:4px 0;">[REMATE EN COMBO] +${WINGS_CONFIG.combatRules.finisherBonusDamage} Daño incluido</p>`);
    }
    if (comboResult.confidenceGain > 0) {
      parts.push(`<p style="color:#7e22ce;font-weight:bold;margin:4px 0;">+${comboResult.confidenceGain} Confianza por combo de ${comboResult.newComboHits} golpes (Total: ${comboResult.nextConfidence}/10)</p>`);
    }
    if (comboResult.cancelConsumed) {
      parts.push(`<p style="color:#b45309;font-weight:bold;margin:4px 0;">Cancel aplicado: el combo sigue activo.</p>`);
    }
    return parts.join("");
  }

  #buildAttackPassiveNotes(archetypeKey, attrs, comboResult, isThrow = false) {
    const notes = [];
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
    return `<p style="font-size:12px;color:#475569;margin:4px 0;">${notes.join("<br/>")}</p>`;
  }

  #renderTagsHtml(tags) {
    return tags
      .filter(Boolean)
      .map((t) => `<span style="background:#334155;color:#fff;padding:1px 6px;border-radius:2px;font-size:11px;margin-right:3px;">${t}</span>`)
      .join("");
  }

  async #dispatchAttackSequence({
    title,
    paCost,
    tagsHtml,
    atkFormula,
    atkRollData,
    atkDisplayFormula,
    atkStatLabel = "",
    archDiceTerms = [],
    flatDmg = 0,
    hitCount = 1,
    isAutoHit = false,
    isRompeguardias = false,
    isCommandGrab = false,
    coverImg = "",
    isIniciador = false,
    isCombo = false,
    isRemate = false,
    isThrow = false,
    effectHtml = ""
  }) {
    const sys = this.system;
    const attrs = sys.attributes;
    const wasInCombo = sys.combat.inCombo;

    let comboResult = {
      hitConfirmed: false,
      newComboHits: 0,
      extraMitigation: 0,
      isFinisherTriggered: false,
      cancelConsumed: false,
      confidenceGain: 0,
      nextConfidence: sys.resources.confidence.value,
      comboEnded: false
    };

    if (wasInCombo) {
      comboResult = await this.#applyAttackSpendAndCombo({
        paCost,
        isIniciador,
        isCombo,
        isRemate
      });
    } else {
      await this.update({ "system.resources.pa.value": sys.resources.pa.value - paCost });
    }

    const passiveHtml = this.#buildAttackPassiveNotes(sys.archetype, attrs, comboResult, isThrow);
    const comboBannerHtml = this.#buildComboBannerHtml(comboResult);
    const coverHtml = coverImg && !coverImg.endsWith("item-bag.svg")
      ? `<div style="margin:0 0 6px;"><img src="${coverImg}" alt="${title}" style="width:100%;max-height:110px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"/></div>`
      : "";
    const targets = (!wasInCombo && !isAutoHit && game.user.targets?.size) ? [...game.user.targets] : [];
    const messages = [];

    for (let i = 0; i < hitCount; i += 1) {
      const hitTitle = hitCount > 1 ? `${title} (Impacto ${i + 1}/${hitCount})` : title;
      const finisherPart = comboResult.isFinisherTriggered && i === hitCount - 1
        ? WINGS_CONFIG.combatRules.finisherBonusDamage
        : 0;
      const totalFlat = flatDmg + finisherPart;
      const dmgFormula = archDiceTerms.length
        ? `${archDiceTerms.join(" + ")} ${formatSignedTerm(totalFlat)}`
        : `${totalFlat}`;

      const hitCoverHtml = i === 0 ? coverHtml : "";

      if (wasInCombo) {
        const attackPayload = {
          actorUuid: this.uuid,
          actionName: hitTitle,
          dmgFormula,
          extraMitigation: comboResult.extraMitigation,
          isIniciador,
          wasInCombo: true,
          isRompeguardias,
          isCommandGrab,
          isFinisherTriggered: comboResult.isFinisherTriggered && i === hitCount - 1,
          effectHtml
        };
        const buttonsHtml = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <button type="button" data-wings-chat-action="rollDamage" style="flex:1;padding:5px 8px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:3px;font-weight:bold;cursor:pointer;">
            Tirar Daño (${dmgFormula})
          </button>
        </div>`;

        const msg = await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flags: { "wings-of-relience": { attackPayload } },
          content: `<div>
            ${hitCoverHtml}
            <h3 style="margin:0;">${hitTitle}${i === 0 ? ` (${paCost} PA)` : ""}</h3>
            <div style="margin:4px 0;">${tagsHtml}</div>
            ${i === 0 ? comboBannerHtml : ""}
            ${passiveHtml}
            ${effectHtml}
            ${buttonsHtml}
          </div>`
        });
        messages.push(msg);
        continue;
      }

      if (isAutoHit) {
        const attackPayload = {
          actorUuid: this.uuid,
          actionName: hitTitle,
          dmgFormula,
          extraMitigation: 0,
          isIniciador,
          wasInCombo: false,
          isRompeguardias,
          isCommandGrab,
          isFinisherTriggered: false,
          effectHtml
        };
        const grazeBtnHtml = sys.archetype === "heavyHitter"
          ? `<button type="button" data-wings-chat-action="applyGrazeDamage" style="padding:5px 8px;background:#78350f;color:#fef3c7;border:1px solid #d97706;border-radius:3px;font-weight:bold;cursor:pointer;">Fallo &le;3 (${attrs.might.value} sin MT)</button>`
          : "";
        const buttonsHtml = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <button type="button" data-wings-chat-action="rollDamage" style="flex:1;padding:5px 8px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:3px;font-weight:bold;cursor:pointer;">
            Tirar Daño (${dmgFormula})
          </button>
          ${grazeBtnHtml}
        </div>`;

        const msg = await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          flags: { "wings-of-relience": { attackPayload } },
          content: `<div>
            ${hitCoverHtml}
            <h3 style="margin:0;">${hitTitle}${i === 0 ? ` (${paCost} PA)` : ""}</h3>
            <div style="margin:4px 0;">${tagsHtml}</div>
            <p style="color:#15803d;font-weight:bold;margin:4px 0;">Destino Seguro: impacta automáticamente si se cumplen las condiciones.</p>
            ${passiveHtml}
            ${effectHtml}
            ${buttonsHtml}
          </div>`
        });
        messages.push(msg);
        continue;
      }

      const atkRoll = await new Roll(atkFormula, atkRollData).evaluate();
      if (i === 0) await this.#recordLastRoll(atkDisplayFormula, title);

      const guardResults = [];
      let guardSummaryHtml = "";

      if (isCommandGrab) {
        guardSummaryHtml = `<p style="font-size:12px;color:#6d28d9;font-weight:bold;margin:4px 0;">Agarre (Command Grab): Tirada enfrentada (Poder atacante vs Agilidad o Poder defensor). No puede ser detenido con Parada.</p>`;
      } else {
        for (const token of targets) {
          const targetActor = token.actor;
          if (!targetActor) continue;
          const targetTech = targetActor.system.attributes?.technique?.value ?? 0;
          const guardFormula = `2d6 ${formatSignedTerm(targetTech)}`;
          const guardRoll = await new Roll(guardFormula).evaluate();
          const hits = atkRoll.total > guardRoll.total;
          const heavyHitterGraze = !hits && sys.archetype === "heavyHitter" && (guardRoll.total - atkRoll.total) <= 3;
          guardResults.push({
            targetUuid: targetActor.uuid,
            targetName: targetActor.name,
            guardTotal: guardRoll.total,
            guardFormula,
            guardDice: guardRoll.dice[0]?.results?.map((r) => r.result) || [],
            hits,
            heavyHitterGraze
          });
        }

        if (guardResults.length > 0) {
          const rows = guardResults.map((g) => {
            const diceTxt = g.guardDice.length ? `[${g.guardDice.join(", ")}]` : "";
            const statusHtml = g.hits
              ? `<strong style="color:#15803d;">CONECTA</strong>`
              : `<strong style="color:#b91c1c;">BLOQUEADO POR GUARDIA</strong>${g.heavyHitterGraze ? ` <em>(Fallo &le;3: Heavy Hitter)</em>` : ""}`;
            return `<li><strong>${g.targetName}:</strong> Guardia automática <strong>${g.guardTotal}</strong> <code>(${g.guardFormula} ${diceTxt})</code> — ${statusHtml}</li>`;
          });
          guardSummaryHtml = `<ul style="font-size:12.5px;margin:4px 0 4px 16px;padding:0;">${rows.join("")}</ul>`;
        } else {
          guardSummaryHtml = `<p style="font-size:12px;color:#64748b;margin:4px 0;"><em>Sin objetivo marcado (Target): Guardia automática no evaluada.</em></p>`;
        }
      }

      const attackPayload = {
        actorUuid: this.uuid,
        actionName: hitTitle,
        dmgFormula,
        extraMitigation: 0,
        isIniciador,
        wasInCombo: false,
        isRompeguardias,
        isCommandGrab,
        atkTotal: atkRoll.total,
        guardResults,
        isFinisherTriggered: false,
        effectHtml
      };

      let parryBtnHtml = "";
      if (isRompeguardias) {
        parryBtnHtml = `<span style="font-size:11.5px;color:#b45309;font-weight:bold;align-self:center;">Rompeguardias: sin Parada</span>`;
      } else if (!isCommandGrab) {
        parryBtnHtml = `<button type="button" data-wings-chat-action="manualParry" style="padding:5px 8px;background:#eab308;color:#090c12;border:1px solid #ca8a04;border-radius:3px;font-weight:bold;cursor:pointer;">Parada (+1d4 | 1 PA)</button>`;
      }

      const grazeBtnHtml = sys.archetype === "heavyHitter"
        ? `<button type="button" data-wings-chat-action="applyGrazeDamage" style="padding:5px 8px;background:#78350f;color:#fef3c7;border:1px solid #d97706;border-radius:3px;font-weight:bold;cursor:pointer;">Fallo &le;3 (${attrs.might.value} sin MT)</button>`
        : "";

      const buttonsHtml = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
        <button type="button" data-wings-chat-action="rollDamage" style="flex:1;padding:5px 8px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:3px;font-weight:bold;cursor:pointer;">
          Tirar Daño (${dmgFormula})
        </button>
        ${parryBtnHtml}
        ${grazeBtnHtml}
      </div>`;

      const statLabelNote = atkStatLabel ? ` <em>(${atkStatLabel})</em>` : "";
      const msg = await atkRoll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        flags: { "wings-of-relience": { attackPayload } },
        flavor: `<div>
          ${hitCoverHtml}
          <h3 style="margin:0;">Tirada de Ataque: ${hitTitle}${i === 0 ? ` (${paCost} PA)` : ""}${statLabelNote}</h3>
          <div style="margin:4px 0;">${tagsHtml}</div>
          ${guardSummaryHtml}
          ${passiveHtml}
          ${effectHtml}
          ${buttonsHtml}
        </div>`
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
