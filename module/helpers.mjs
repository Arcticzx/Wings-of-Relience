import { WINGS_CONFIG } from "./config.mjs";

/**
 * Formatea un puntaje con signo explícito (+N / -N).
 */
export function formatPoints(pts) {
  return pts >= 0 ? `+${pts}` : `${pts}`;
}

/**
 * Formatea un término numérico para fórmulas de dados (`+ N` / `- N`).
 */
export function formatSignedTerm(num) {
  return num >= 0 ? `+ ${num}` : `- ${Math.abs(num)}`;
}

/**
 * Resuelve alias legados de propiedades de Movimientos Especiales.
 */
export function normalizePropertyKey(key) {
  if (!key) return "";
  return WINGS_CONFIG.specialMovePropertyAliases[key] || key;
}

/**
 * Devuelve la fórmula de dado de arquetipo (ej. `1d8`) según la clave del golpe.
 */
export function getArchetypeAttackDie(archetypeKey, dieKey) {
  const arch = WINGS_CONFIG.archetypes[archetypeKey];
  if (!arch || !dieKey) return null;
  const faces = arch.dice?.[dieKey];
  if (!faces) return null;
  return `1d${faces}`;
}

/**
 * Devuelve el dado menor, intermedio o potente del arquetipo dado.
 */
export function getArchetypeTierDie(archetypeKey, tier) {
  const arch = WINGS_CONFIG.archetypes[archetypeKey];
  if (!arch) return null;
  const unique = [...new Set(Object.values(arch.dice))].sort((a, b) => a - b);
  if (!unique.length) return null;
  if (tier === "menor") return `1d${unique[0]}`;
  if (tier === "potente") return `1d${unique[unique.length - 1]}`;
  const midIdx = Math.floor((unique.length - 1) / 2);
  return `1d${unique[midIdx]}`;
}

/**
 * Busca los metadatos de un perk (General o de Arquetipo) a partir de su clave.
 */
export function lookupPerkMetadata(perkKey) {
  if (WINGS_CONFIG.perks.general[perkKey]) {
    return { key: perkKey, source: "General", ...WINGS_CONFIG.perks.general[perkKey] };
  }
  if (WINGS_CONFIG.perks.propertyUnlocks?.[perkKey]) {
    return { key: perkKey, source: "General", ...WINGS_CONFIG.perks.propertyUnlocks[perkKey] };
  }
  for (const [archKey, perkSet] of Object.entries(WINGS_CONFIG.perks.archetype)) {
    if (perkSet[perkKey]) {
      return {
        key: perkKey,
        source: WINGS_CONFIG.archetypes[archKey]?.label || archKey,
        archetypeKey: archKey,
        ...perkSet[perkKey]
      };
    }
  }
  return null;
}

/**
 * Cuenta cuántas veces aparece un perk en el arreglo de perks del personaje.
 */
export function countPerk(perks, key) {
  if (!Array.isArray(perks)) return 0;
  let total = 0;
  for (const p of perks) {
    if (p === key) total += 1;
  }
  return total;
}

/**
 * Determina si una propiedad de Movimiento Especial está permitida para una categoría dada.
 * - Agarre (Command Grab): bloquea propiedades de Área/Rango y Rompeguardias.
 * - Contacto: bloquea propiedades de Rango mayores a 2 casillas (solo admite `rango2`).
 */
export function isPropertyAllowedForCategory(propKey, category) {
  const key = normalizePropertyKey(propKey);
  const meta = WINGS_CONFIG.specialMoveProperties[key];
  if (!meta) return false;

  const activeCategory = category || "contacto";
  if (activeCategory === "agarre") {
    if (meta.isRange || meta.category === "Área" || key === "rompeguardias") {
      return false;
    }
  }
  if (activeCategory === "contacto" && meta.isRange) {
    return key === "rango2";
  }
  return true;
}

/**
 * Evalúa puntaje, categoría efectiva, costo de PA, daño base y advertencias de compatibilidad
 * para un Movimiento Especial.
 */
export function evaluateSpecialMoveBalance(moveType, category, propertyKeys, isProjectile = false, isConditional = false) {
  const rules = WINGS_CONFIG.specialMoveBalanceRules;
  const propMap = WINGS_CONFIG.specialMoveProperties;
  const effectiveCategory = (category === "contacto" && isProjectile) ? "proyectil" : (category || "contacto");

  let rawPoints = 0;
  const counts = {};
  const validKeys = [];

  for (const rawKey of propertyKeys || []) {
    const key = normalizePropertyKey(rawKey);
    if (!key || !propMap[key]) continue;
    counts[key] = (counts[key] || 0) + 1;
    validKeys.push(key);
    rawPoints += propMap[key].points;
  }

  const clampedPoints = Math.max(rules.minPoints, Math.min(rules.maxPoints, rawPoints));
  const tier = WINGS_CONFIG.specialMoveBalance.find(
    (b) => clampedPoints >= b.min && clampedPoints <= b.max
  ) || WINGS_CONFIG.specialMoveBalance[2];

  const isLibre = moveType === "libre";
  const isInofensivo = validKeys.includes("inofensivo");
  const isMultiple = validKeys.includes("multiple");
  const potenciaMinimaCount = counts.potenciaMinima || 0;
  const hitCount = validKeys.includes("triAtaque") ? 3 : (validKeys.includes("dobleGolpe") ? 2 : 1);

  let supportBase = isLibre ? Math.floor(tier.baseValue / 2) : tier.baseValue;
  if (potenciaMinimaCount > 0) {
    supportBase = Math.floor(supportBase / Math.pow(2, potenciaMinimaCount));
  }
  const effectiveBase = isInofensivo ? 0 : supportBase;
  const perHitBase = (hitCount > 1 || isMultiple) ? Math.floor(effectiveBase / 2) : effectiveBase;
  const paCost = isLibre ? 0 : tier.paCost;

  const warnings = [];
  const maxAllowed = isLibre ? rules.maxPropsLibre : rules.maxPropsDefault;
  if (validKeys.length > maxAllowed) {
    warnings.push(`Los movimientos de tipo ${WINGS_CONFIG.specialMoveTypes[moveType]?.tag || moveType} admiten máximo ${maxAllowed} propiedades.`);
  }
  for (const [key, cnt] of Object.entries(counts)) {
    if (cnt > rules.maxDuplicateProp) {
      warnings.push(`No puedes colocar '${propMap[key].label}' más de ${rules.maxDuplicateProp} veces.`);
    }
  }

  // Inofensivo: no otras propiedades de Potencia
  const otherPotencia = validKeys.filter((k) => k !== "inofensivo" && propMap[k]?.category === "Potencia");
  if (isInofensivo && otherPotencia.length > 0) {
    warnings.push("'Inofensivo' no puede combinarse con ninguna otra propiedad de Potencia.");
  }

  // Compatibilidad por categoría (tabla del documento)
  const hasRangeProp = validKeys.some((k) => Boolean(propMap[k]?.isRange));
  const hasAreaProp = validKeys.some((k) => propMap[k]?.category === "Área");

  if (effectiveCategory === "proyectil") {
    if (!hasRangeProp) {
      warnings.push("La categoría Proyectil requiere obligatoriamente una propiedad de Rango.");
    }
    if (validKeys.includes("encadenable")) {
      warnings.push("'Encadenable' no es compatible con la categoría Proyectil (salvo pasiva Zooner).");
    }
  }
  if (effectiveCategory === "agarre") {
    if (validKeys.includes("rompeguardias")) {
      warnings.push("'Rompeguardias' no es compatible con Agarre (Command Grab).");
    }
    if (hasAreaProp) {
      warnings.push("Las propiedades de Área/Rango no son compatibles con Agarre (Command Grab).");
    }
  }
  if (effectiveCategory === "contacto" && validKeys.some((k) => Boolean(propMap[k]?.isRange) && k !== "rango2")) {
    warnings.push("La categoría Contacto solo puede adquirir 'Rango (2 casillas)' (Rango 5, 10 y Global están bloqueados).");
  }
  if (effectiveCategory === "contraataque" && validKeys.includes("encadenable")) {
    warnings.push("'Encadenable' no es compatible con la categoría Contraataque.");
  }
  if ((validKeys.includes("radio") || validKeys.includes("radioPersonal")) && !hasRangeProp) {
    warnings.push("'Radio' y 'Radio personal' requieren una propiedad de Rango.");
  }

  const conditionalNotes = [];
  if (effectiveCategory === "agarre" && isInofensivo) {
    conditionalNotes.push("Inofensivo (Command Grab): solo válido si el agarre produce un efecto sin daño, como desplazar o derribar.");
  }
  if (validKeys.includes("defensaAbsoluta")) {
    conditionalNotes.push("Defensa absoluta: especifica en la descripción qué fuentes de daño evita (ataques universales, proyectiles, etc.).");
  }
  if (effectiveCategory === "agarre" && validKeys.includes("encadenable")) {
    conditionalNotes.push("Encadenable (Command Grab): solo puedes encadenarlo con otro Command Grab que tenga la propiedad Rematador.");
  }
  if (validKeys.includes("destinoSeguro")) {
    conditionalNotes.push("Destino seguro: especifica las condiciones bajo las cuales el ataque impacta automáticamente.");
  }
  if ((effectiveCategory === "agarre" || effectiveCategory === "contraataque") && (validKeys.includes("dobleGolpe") || validKeys.includes("triAtaque"))) {
    conditionalNotes.push("Doble Golpe / Tri-ataque: cada ejecución debe respetar las reglas de defensa y resolución de su categoría.");
  }
  if (effectiveCategory === "contraataque" && validKeys.includes("rompeguardias")) {
    conditionalNotes.push("Rompeguardias (Contraataque): solo aplicable si el movimiento se defiende con Guardia.");
  }
  if ((effectiveCategory === "contacto" || effectiveCategory === "contraataque") && hasAreaProp) {
    conditionalNotes.push("Área / Rango: justifica narrativamente cómo se manifiesta el área o alcance en esta categoría.");
  }

  const computedTags = [];
  const typeTag = WINGS_CONFIG.specialMoveTypes[moveType]?.tag;
  const catLabel = WINGS_CONFIG.specialMoveCategories[effectiveCategory]?.label;
  if (typeTag) computedTags.push(typeTag);
  if (isConditional) computedTags.push("Condicional");
  if (catLabel) computedTags.push(catLabel);
  if (validKeys.includes("iniciativa")) computedTags.push("Iniciador");
  if (validKeys.includes("encadenable")) computedTags.push("Combo");
  if (validKeys.includes("rematador")) computedTags.push("Remate");
  if (validKeys.includes("rompeguardias")) computedTags.push("Rompeguardias");
  if (validKeys.includes("contragolpe")) computedTags.push("Contragolpe");
  if (validKeys.includes("disruptor")) computedTags.push("Disruptor");
  if (validKeys.includes("reflector")) computedTags.push("Reflector");
  if (isMultiple) computedTags.push("Múltiple");
  if (isInofensivo) computedTags.push("Inofensivo");

  return {
    effectiveCategory,
    rawPoints,
    clampedPoints,
    isClamped: rawPoints !== clampedPoints,
    tier,
    paCost,
    damageBase: effectiveBase,
    supportBase,
    perHitDamageBase: perHitBase,
    hitCount,
    isMultiple,
    isInofensivo,
    warnings,
    conditionalNotes,
    computedTags: [...new Set(computedTags)]
  };
}
