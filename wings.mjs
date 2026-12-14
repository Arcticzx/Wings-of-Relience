const { TypeDataModel } = foundry.abstract;
const { ArrayField, BooleanField, NumberField, SchemaField, StringField } = foundry.data.fields;
const { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * ============================================================================
 * 1. CONFIGURACIÓN CENTRALIZADA (FÁCIL DE EDITAR TRAS PLAYTESTS)
 * ============================================================================
 */
export const WINGS_CONFIG = {
  attributes: {
    might: { label: "Poder", short: "POD", description: "Fuerza física; calcula el daño de ataques fuertes, agarres y fuerza bruta." },
    agility: { label: "Agilidad", short: "AGI", description: "Movilidad; calcula el daño de ataques rápidos y movimientos de tipo proyectil." },
    technique: { label: "Técnica", short: "TEC", description: "Destreza para defenderse y hacer movimientos especiales; sube Guardia y espacios de ME." },
    will: { label: "Voluntad", short: "VOL", description: "Salud y resistencia al daño (HP y MT); permite el uso del Brío." },
    wits: { label: "Intelecto", short: "INT", description: "Astucia y conocimiento; otorga espacios de habilidades y permite el uso del Flujo." },
    presence: { label: "Presencia", short: "PRE", description: "Personalidad, carisma e influencia sobre los demás." }
  },

  combatRules: {
    basePA: 8,
    minAttribute: -1,
    maxAttribute: 10,
    maxConfidence: 10,
    comboPACostReduction: 1,
    minPACost: 1,
    finisherBonusDamage: 6,
    comboMitigationPerHit: 2,
    comboMitigationMax: 10,
    comboConfidenceThreshold: 3,
    comboConfidenceReward: 1,
    defeatConfidenceReward: 2,
    burlaPACost: 1,
    burlaConfidenceGain: 1,
    burlaHeroeConfidenceGain: 2,
    quiebrePACost: 2,
    rerollConfidenceCost: 1,
    cancelConfidenceCost: 1,
    parryPACost: 1,
    parryBonusDie: "1d4",
    escuderoParryDie: "1d6",
    counterMultiParryConfidence: 1,
    baseMaxSkills: 4,
    baseMaxSpecialMoves: 3,
    baseMaxRuptureMoves: 2,
    baseMaxGimmicks: 2,
    progressPerWing: 100
  },

  derivedStats: {
    calcMaxHP: (attrs, hasRobusto = false) => 100 + (attrs.will.value * 10) + (hasRobusto ? 25 : 0),
    calcVM: (attrs, hasPasoLigero = false) => {
      const baseMin = 2 + (hasPasoLigero ? 2 : 0);
      return Math.max(baseMin, baseMin + attrs.agility.value);
    },
    calcMT: (attrs, hasConstruidoDiferente = false) => {
      const willPart = hasConstruidoDiferente ? attrs.will.value : Math.floor(attrs.will.value / 2);
      return Math.max(0, willPart + 2);
    },
    calcMaxPA: (archetypeKey, hasEspiritu = false) => {
      const arch = WINGS_CONFIG.archetypes[archetypeKey];
      return WINGS_CONFIG.combatRules.basePA + (arch?.paBonus ?? 0) + (hasEspiritu ? 1 : 0);
    }
  },

  archetypes: {
    shoto: {
      label: "Shoto",
      paBonus: 1,
      extraCommandGrabDice: 0,
      initialBonus: "+3 puntos de mejora de atributo libre (no puedes escoger el mismo atributo 3 veces).",
      passive: "+1 Punto de Acción máximo (9 PA base).",
      dice: { ligero: 6, medio: 8, pesado: 8, lanzamiento: 6 }
    },
    rushdown: {
      label: "Rushdown",
      paBonus: 0,
      extraCommandGrabDice: 0,
      initialBonus: "+2 en Agilidad y +1 en cualquier otro atributo a elección.",
      passive: "Al completar un combo, la próxima vez que ataques al mismo oponente añade +2 a tu tirada de ataque.",
      dice: { ligero: 8, medio: 6, pesado: 6, lanzamiento: 4 }
    },
    zooner: {
      label: "Zooner",
      paBonus: 0,
      extraCommandGrabDice: 0,
      initialBonus: "+1 en Técnica y +2 en cualquier atributo a elección (no repetir 2 veces el mismo atributo).",
      passive: "Los Movimientos Especiales de tipo 'Proyectil' cuentan con la etiqueta 'Combo'.",
      dice: { ligero: 6, medio: 6, pesado: 4, lanzamiento: 6 }
    },
    grappler: {
      label: "Grappler",
      paBonus: 0,
      extraCommandGrabDice: 1,
      initialBonus: "+2 en Voluntad y +1 en Poder.",
      passive: "Añade un dado adicional de arquetipo al daño de tus Command Grabs.",
      dice: { ligero: 4, medio: 6, pesado: 10, lanzamiento: 12 }
    },
    footsies: {
      label: "Footsies / Poke",
      paBonus: 0,
      extraCommandGrabDice: 0,
      initialBonus: "+1 en Técnica, +1 en Agilidad y +1 en Poder.",
      passive: "Los golpes universales exceptuando lanzamientos tienen 1 casilla extra de rango.",
      dice: { ligero: 8, medio: 8, pesado: 6, lanzamiento: 4 }
    },
    heavyHitter: {
      label: "Heavy Hitter",
      paBonus: 0,
      extraCommandGrabDice: 0,
      initialBonus: "+2 en Poder y +1 en Voluntad.",
      passive: "Si tu golpe falla en superar la defensa del enemigo por 3 o menos, recibe daño igual a tu Poder que la Mitigación no puede cubrir.",
      dice: { ligero: 4, medio: 10, pesado: 12, lanzamiento: 6 }
    },
    counter: {
      label: "Counter/Reversal",
      paBonus: 0,
      extraCommandGrabDice: 0,
      initialBonus: "+2 en Técnica y +1 libre.",
      passive: "Si haces más de una Parada en tu turno/ronda, ganas 1 punto de Confianza.",
      dice: { ligero: 6, medio: 4, pesado: 8, lanzamiento: 8 }
    }
  },

  universalActions: {
    ligero: {
      name: "Golpe Ligero [GPL]",
      paCost: 1,
      tags: ["Activa", "Ataque", "Iniciador"],
      isAttack: true,
      archetypeDieKey: "ligero",
      atkBonus: (attrs) => Math.max(1, Math.floor(attrs.agility.value / 2)),
      dmgFlat: (attrs) => 10 + Math.floor(attrs.might.value / 2),
      effectText: (attrs) => `+${Math.max(1, Math.floor(attrs.agility.value / 2))} al ataque (mitad Agilidad, mín. 1). Inicia Combo.`
    },
    medio: {
      name: "Golpe Medio [GPM]",
      paCost: 2,
      tags: ["Activa", "Ataque", "Iniciador", "Combo"],
      isAttack: true,
      archetypeDieKey: "medio",
      atkBonus: () => 0,
      dmgFlat: (attrs) => 15 + Math.floor(attrs.might.value / 2),
      effectText: () => "Iniciador o continuación de Combo (-1 PA si estás en Combo)."
    },
    pesado: {
      name: "Golpe Pesado [GPP]",
      paCost: 2,
      tags: ["Activa", "Ataque", "Remate", "Empuje"],
      isAttack: true,
      archetypeDieKey: "pesado",
      atkBonus: () => -2,
      dmgFlat: (attrs) => 21 + attrs.might.value,
      effectText: () => "Suma Poder completo al daño (-2 al ataque). Remate: +6 daño en Combo."
    },
    lanzamiento: {
      name: "Lanzamiento [L]",
      paCost: 1,
      tags: ["Multiuso", "Ataque", "Remate", "Toque", "Reacción [Parada]"],
      isAttack: true,
      archetypeDieKey: "lanzamiento",
      atkBonus: () => 0,
      dmgFlat: (attrs) => 20 + Math.floor(attrs.might.value / 2),
      effectText: () => "Inflige 'Derribado' (no usable si ya está derribado). Puedes usarlo tras una Parada exitosa (1 PA extra en toque)."
    },
    carrera: {
      name: "Ataque en Carrera",
      paCost: 2,
      tags: ["Activa", "Ataque", "Empuje"],
      isAttack: true,
      archetypeDieKey: null,
      atkBonus: () => 0,
      dmgFlat: (attrs) => 12 + Math.floor(attrs.might.value / 2),
      effectText: (attrs) => `+2 casillas de mov. durante el ataque. Empuja ${Math.max(1, Math.floor(attrs.might.value / 2))} casilla(s).`
    },
    esprintar: {
      name: "Esprintar",
      paCost: 1,
      tags: ["Activa", "Utilidad", "Desplazamiento"],
      isAttack: false,
      effectText: (attrs) => `Suma tu Agilidad (+${Math.max(0, attrs.agility.value)} casillas) al movimiento por el resto de tu turno.`
    }
  },

  skills: {
    actuacion: { name: "Actuación", attr: "presence", description: "Entretener y llamar la atención" },
    academia: { name: "Academia", attr: "wits", description: "Conocimientos intelectuales" },
    acrobacias: { name: "Acrobacias", attr: "agility", description: "Maniobras gimnásticas y rápidas" },
    brio: { name: "Brío", attr: "will", description: "Poderes sobrenaturales" },
    callejeo: { name: "Callejeo", attr: "presence", description: "Desenvolverse en las calles" },
    conduccion: { name: "Conducción", attr: "technique", description: "Manejar y pilotar vehículos" },
    etiqueta: { name: "Etiqueta", attr: "presence", description: "Conocer formalidades y costumbres" },
    destrezasBlandas: { name: "Destrezas Blandas", attr: "technique", description: "Competencias personales" },
    dialogo: { name: "Diálogo", attr: "presence", description: "Persuadir y transmitir ideas" },
    engano: { name: "Engaño", attr: "presence", description: "Mentir y disimular" },
    fuerzaBruta: { name: "Fuerza Bruta", attr: "might", description: "Poder físico completo" },
    flujo: { name: "Flujo", attr: "wits", description: "Magia arcana y fundamentos científicos" },
    informatica: { name: "Informática", attr: "wits", description: "Manejar electrodomésticos, red y hackeo" },
    ingenieria: { name: "Ingeniería", attr: "wits", description: "Manejo de maquinarias y artesanía" },
    introspeccion: { name: "Introspección", attr: "technique", description: "Analizar situaciones y personas" },
    investigacion: { name: "Investigación", attr: "wits", description: "Descubrir y deducir misterios" },
    intimidacion: { name: "Intimidación", attr: "presence", description: "Amedrentar a otros" },
    leyes: { name: "Leyes", attr: "wits", description: "Conocimiento de normas e instituciones" },
    medicina: { name: "Medicina", attr: "wits", description: "Tratar lesiones y conocimientos forenses" },
    rastrear: { name: "Rastrear", attr: "technique", description: "Localizar huellas, guiarse y tomar atajos" },
    resiliencia: { name: "Resiliencia", attr: "will", description: "Soportar condiciones extremas y castigos físicos" },
    sigilo: { name: "Sigilo", attr: "agility", description: "Escabullirte y viajar sin ser visto" }
  },

  perks: {
    general: {
      defensaAbsolutaPerk: { label: "Defensa absoluta (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Defensa absoluta para Movimientos Especiales." },
      desplazamientoGlobalPerk: { label: "Desplazamiento Global (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Desplazamiento (Global) para Movimientos Especiales." },
      disruptorPerk: { label: "Disruptor (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Disruptor para Movimientos Especiales." },
      destinoSeguroPerk: { label: "Este ataque llegará a su destino (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Este ataque llegará a su destino." },
      multiplePerk: { label: "Múltiple (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad de ejecución Múltiple." },
      rangoGlobalPerk: { label: "Rango Global (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Rango (Global) para Movimientos Especiales." },
      rompeguardiasPerk: { label: "Rompeguardias (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Rompeguardias." },
      sanadorPerk: { label: "Sanador (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Sanador." },
      triAtaquePerk: { label: "Tri-ataque (Propiedad)", tier: 0, repeatable: false, description: "Desbloquea la propiedad Tri-ataque." },
      mejoraAtributo: { label: "Mejora de atributo", tier: 0, repeatable: true, maxStacks: 20, description: "Aumenta en +1 el modificador de cualquier atributo a elección (repetible)." },
      polifacetico: { label: "Polifacético", tier: 0, repeatable: true, maxStacks: 22, description: "Ganas proficiencia en una habilidad adicional (repetible)." },
      aprendizaje: { label: "Aprendizaje", tier: 0, repeatable: true, maxStacks: 3, description: "+1 espacio máximo de Movimientos Especiales (hasta 3 veces)." },
      audaz: { label: "Audaz", tier: 0, repeatable: true, maxStacks: 3, description: "+1 espacio máximo de Movimientos de Ruptura (hasta 3 veces)." },
      propiedad: { label: "Propiedad", tier: 0, repeatable: true, maxStacks: 20, description: "Adquieres una nueva propiedad para la creación de Movimientos Especiales." }
    },
    archetype: {
      shoto: {
        shoto_insignia: { label: "El movimiento insignia", tier: 1, description: "Escoge un ME: añade tu dado de arquetipo más bajo a su valor." },
        shoto_adaptabilidad: { label: "Adaptabilidad", tier: 1, description: "Al iniciar tu turno elige: +2 al daño de ataques universales o +1 a tu Guardia." },
        shoto_controlarEspacio: { label: "Controlar espacio", tier: 1, description: "Al atacar con un proyectil, obligas al rival a retroceder 1 casilla o mantener su posición." },
        shoto_movReactivo: { label: "Movimiento reactivo", tier: 1, description: "Al defenderte con Guardia con éxito, puedes moverte 1 casilla aun sin movimiento disponible." },
        shoto_insigniaV2: { label: "El movimiento insignia v2", tier: 2, description: "Requiere Movimiento insignia: cuesta -1 PA (mín. 1) bajo condiciones acordadas con el DJ." },
        shoto_leerAdversario: { label: "Leer al adversario", tier: 2, description: "1 vez por ronda puedes hacer 1 consulta al DJ sobre tu oponente." },
        shoto_cadenaTecnica: { label: "Cadena técnica", tier: 2, description: "1 vez por ronda encadenas un ataque en combo sin propiedad Combo (no aplica a proyectiles)." },
        shoto_remateAlt: { label: "Remate alternativo", tier: 2, description: "1 vez por ronda renuncias al +6 de remate para moverte hasta 2 casillas sin costo." },
        espirituDeLucha: { label: "Espíritu de lucha", tier: 3, description: "Aumenta tu pozo de PA máximos en +1 (automático)." },
        shoto_insigniaV3: { label: "El movimiento insignia v3", tier: 3, description: "1 vez por pelea, al cumplir Movimiento insignia v2, el ataque es gratis (0 PA)." },
        shoto_leidoLibro: { label: "Leído como un libro", tier: 3, description: "Marca 1 acción observada por ronda: puedes usar Parada a 0 PA contra esa acción." },
        shoto_noMeRendire: { label: "No me rendiré", tier: 3, description: "1 vez por pelea, al ser reducido a 0 HP quedas en 1 HP." }
      },
      zooner: {
        zooner_controlarEspacio: { label: "Controlar espacio", tier: 1, description: "Al atacar con un proyectil, obligas al rival a retroceder 1 casilla o mantener su posición." },
        zooner_proyectilRapido: { label: "Proyectil rápido", tier: 1, description: "1 vez por ronda reduces en -1 PA el costo de un ME proyectil (mín. 1 PA)." },
        zooner_fuegoSupresion: { label: "Fuego de supresión", tier: 1, description: "+1 al próximo ataque con proyectil contra el mismo oponente en esta ronda." },
        zooner_tiroPreciso: { label: "Tiro preciso", tier: 1, description: "Puedes apuntar a objetos, componentes o desarmar oponentes a discreción del DJ." },
        zooner_ricochet: { label: "Tiro Ricochet", tier: 2, description: "Atacas con proyectiles a objetivos fuera de línea de visión o en cobertura." },
        zooner_potencia: { label: "Potencia", tier: 2, description: "Añade +5 de daño a todos tus movimientos de proyectiles." },
        zooner_impulso: { label: "Impulso", tier: 2, description: "Al saltar sumas un bonus igual a la mitad de tu Agilidad." },
        zooner_estratega: { label: "Estratega", tier: 2, description: "Identificas rápidamente objetos y estructuras ventajosas del entorno." },
        zooner_trayectoria: { label: "Trayectoria impredecible", tier: 3, description: "Tus movimientos de proyectil no pueden ser parados." },
        zooner_cazador: { label: "Cazador", tier: 3, description: "Sin penalizaciones de ataque contra enemigos camuflados." },
        zooner_fuegoCruzado: { label: "Fuego cruzado", tier: 3, description: "1 vez por ronda, cuando un aliado lanza un proyectil puedes lanzar otro gratis." },
        zooner_senuelo: { label: "Señuelo", tier: 3, description: "Finges proyectil (reembolsas mitad PA redondeado arriba) para que un aliado ataque sin poder ser parado." }
      },
      rushdown: {
        rush_aterrizaje: { label: "Aterrizaje ofensivo", tier: 1, description: "+2 a tu tirada de ataque tras saltar o caer desde gran altura." },
        pasoLigero: { label: "Paso ligero", tier: 1, description: "Aumenta en +2 tus casillas base mínimas de movimiento (automático)." },
        rush_entradaExplosiva: { label: "Entrada explosiva", tier: 1, description: "Ataque en carrera gana +5 daño por casilla extra de movimiento (máx. 4 casillas)." },
        rush_movReactivo: { label: "Movimiento reactivo", tier: 1, description: "Al defenderte con Guardia con éxito puedes moverte 1 casilla." },
        rush_shinobi: { label: "Shinobi", tier: 2, description: "Corres por paredes y agua (caes derribado si terminas tu turno sin superficie sólida)." },
        punosVeloces: { label: "Puños veloces", tier: 2, description: "+2 al daño de tus Golpes Ligeros [GPL] (automático)." },
        rush_instintoEvasor: { label: "Instinto evasor", tier: 2, description: "+1 a pruebas de Agilidad para evitar agarres o inmovilizaciones." },
        rush_reincorporacion: { label: "Reincorporación inmediata", tier: 2, description: "Levantarte después de ser derribado no te cuesta PA." },
        rush_perseguidor: { label: "Perseguidor", tier: 3, description: "Si un oponente usa Desplazamiento en su turno, puedes perseguirlo hasta tu velocidad." },
        rush_reposicionador: { label: "Reposicionador", tier: 3, description: "Puedes cargar y reposicionar a un aliado usando tu movimiento." },
        rush_adrenalina: { label: "Adrenalina", tier: 3, description: "1 vez por pelea, al bajar a 25% HP o menos recuperas 2 PA inmediatamente." },
        rush_expertoCombos: { label: "Experto en combos", tier: 3, description: "Al completar un combo de 4 ataques o más, añade +6 de daño adicional al remate." }
      },
      grappler: {
        grap_proyeccion: { label: "Proyección", tier: 1, description: "Desplazas 1 casilla adicional al objetivo de tu Lanzamiento." },
        grap_agarresVeloces: { label: "Agarres veloces", tier: 1, description: "Puedes usar Acrobacias en vez de Fuerza Bruta para tus Command Grabs." },
        grap_someter: { label: "Someter", tier: 1, description: "+5 de daño a los Movimientos Especiales con categoría Command Grab." },
        robusto: { label: "Robusto", tier: 1, description: "+25 HP máximos independientes de tu Voluntad (automático)." },
        grap_contraCuerdas: { label: "Contra las cuerdas", tier: 2, description: "+10 daño adicional si lanzas a un enemigo contra un obstáculo o límite." },
        elHeroeDeLosNinos: { label: "El héroe de los niños", tier: 2, description: "Burla otorga 2 puntos de Confianza en vez de 1 (automático)." },
        grap_lanzadorPro: { label: "Lanzador profesional", tier: 2, description: "Puedes lanzar aliados hasta un número de casillas igual a tu Poder." },
        grap_especialista: { label: "Especialista en agarres", tier: 2, description: "+1 a la tirada enfrentada de tus Command Grabs." },
        grap_inamovible: { label: "Inamovible", tier: 3, description: "Con 50% HP o más no puedes ser derribado salvo por Lanzamiento." },
        grap_cadena: { label: "Agarres en cadena", tier: 3, description: "1 vez por combate encadenas hasta 3 Command Grabs pagando su PA; +2 Confianza si completas los 3." },
        grap_reyRing: { label: "Rey del Ring", tier: 3, description: "Requiere Proyección: desplazas al objetivo de Lanzamiento casillas igual a mitad de Poder." },
        construidoDiferente: { label: "Construido diferente", tier: 3, description: "Ya no se divide a la mitad tu Voluntad para calcular la Mitigación (automático)." }
      },
      footsies: {
        foot_alejamiento: { label: "Orden de alejamiento", tier: 1, description: "El primer ataque de tu turno empuja 1 casilla al enemigo." },
        foot_puntaLanza: { label: "Punta de Lanza", tier: 1, description: "+2 al daño de ataques universales contra enemigos a 2 o más casillas." },
        foot_muroPicas: { label: "Muro de picas", tier: 1, description: "+4 al daño de tus golpes reactivos." },
        foot_piesLigeros: { label: "Pies ligeros", tier: 1, description: "+2 a Acrobacias para equilibrio, terreno difícil u obstáculos." },
        foot_presion: { label: "Presión constante", tier: 2, description: "Al impactar 2 ataques universales en el mismo turno puedes mover al enemigo 1 casilla." },
        foot_zonaPeligro: { label: "Zona de peligro", tier: 2, description: "Moverse por una casilla adyacente a ti cuesta 1 casilla extra." },
        foot_sinOportunidades: { label: "Sin oportunidades", tier: 2, description: "Enemigos golpeados por tu Golpe Reactivo sufren -1 a sus ataques contra ti." },
        foot_movCoordinado: { label: "Movimiento coordinado", tier: 2, description: "1 vez por turno al golpear, un aliado adyacente al objetivo se mueve 2 casillas sin reactivos." },
        foot_rangoSuperior: { label: "Rango superior", tier: 3, description: "Tus ataques universales (salvo lanzamiento) ganan +1 casilla de rango extra." },
        foot_castigo: { label: "Castigo", tier: 3, description: "Si un enemigo falla un ataque contra ti, tu siguiente ataque universal ignora bonus defensivos." },
        foot_precisos: { label: "Ataques precisos", tier: 3, description: "Puedes atacar con universales a través de personajes o coberturas que bloquean frente." },
        foot_protector: { label: "Protector", tier: 3, description: "Si un aliado a 1-2 casillas recibe daño, lo reduces en Técnica + 2." }
      },
      heavyHitter: {
        heavy_aplomo: { label: "Aplomo", tier: 1, description: "1 vez por ronda (sin estar derribado), reduces daño recibido en el dado de tu Golpe Fuerte." },
        heavy_demoledores: { label: "Golpes Demoledores", tier: 1, description: "Al superar la Guardia rival por 4 o más, infliges +4 daño adicional." },
        heavy_bruto: { label: "Bruto", tier: 1, description: "+2 a Fuerza Bruta para romper, destruir o mover objetos." },
        robusto: { label: "Robusto", tier: 1, description: "+25 HP máximos independientes de tu Voluntad (automático)." },
        heavy_armadura: { label: "Armadura", tier: 2, description: "Requiere Aplomo: aumenta en +2 los usos de Aplomo por ronda." },
        heavy_aturdidor: { label: "Aturdidor", tier: 2, description: "1 vez por ronda, si haces 25+ daño a un objetivo, pierde turno (secuaz) o 1 PA (combatiente)." },
        heavy_tunda: { label: "Tunda debilitante", tier: 2, description: "Al acertar un Golpe Pesado aplicas -1 a la Guardia del objetivo hasta tu siguiente turno." },
        heavy_intercambio: { label: "Intercambio", tier: 2, description: "1 vez por ronda, al recibir ataque cuerpo a cuerpo gastas 1 PA para responder con un universal." },
        heavy_imparable: { label: "Imparable", tier: 3, description: "1 vez por ronda, si bajas a 0 HP ejecutando un ME ofensivo quedas en 1 HP." },
        heavy_inamovible: { label: "Inamovible", tier: 3, description: "Con 50% HP o más no puedes ser derribado salvo por Lanzamiento." },
        construidoDiferente: { label: "Construido diferente", tier: 3, description: "Ya no se divide a la mitad tu Voluntad para calcular la Mitigación (automático)." },
        heavy_pielPetrea: { label: "Piel pétrea", tier: 3, description: "Requiere Armadura: aumenta en +3 los usos de Aplomo por ronda." }
      },
      counter: {
        cnt_interceptar: { label: "Interceptar", tier: 1, description: "Gastas 1 PA para detener a un enemigo que intente cruzar una casilla adyacente." },
        cnt_movReactivo: { label: "Movimiento reactivo", tier: 1, description: "Al defenderte con Guardia con éxito puedes moverte 1 casilla." },
        reflejos: { label: "Reflejos", tier: 1, description: "+1 a tus tiradas de Parada (automático)." },
        cnt_contraofensiva: { label: "Contraofensiva", tier: 1, description: "+5 al daño de todos tus Movimientos Especiales categoría Contraataque." },
        cnt_anticipacion: { label: "Anticipación", tier: 2, description: "+2 a tu Guardia cuando un rival repite un movimiento contra ti hasta bloquearlo." },
        cnt_provocador: { label: "Provocador", tier: 2, description: "Tu Burla puede obligar al enemigo a atacarte (tirada enfrentada Presencia vs Intelecto en rivales/jefes)." },
        cnt_leerAdversario: { label: "Leer al adversario", tier: 2, description: "1 vez por ronda puedes hacer 1 consulta al DJ sobre tu oponente." },
        cnt_paciente: { label: "Paciente", tier: 2, description: "Si no te has movido en tu turno, tu primera Parada es gratis (0 PA)." },
        escudero: { label: "Escudero", tier: 3, description: "El dado de Parada aumenta de 1d4 a 1d6 (automático)." },
        cnt_intocable: { label: "Intocable", tier: 3, description: "1 vez por pelea conviertes una Guardia fallida en éxito." },
        cnt_tortuga: { label: "La Tortuga", tier: 3, description: "Ejecutar un Contraataque te otorga 1 punto de Confianza." },
        cnt_defensaLetal: { label: "Defensa Letal", tier: 3, description: "1 vez por pelea sacas el máximo en todos los dados de arquetipo de un Contraataque." }
      }
    }
  },

  specialMoveTypes: {
    inmediato: { label: "Inmediato (Durante tu turno — máx. 3 props)", tag: "Inmediato", maxProps: 3 },
    reactivo: { label: "Reactivo (Fuera de tu turno — con gatillo)", tag: "Reactivo", maxProps: 3 },
    libre: { label: "Libre (0 PA, mitad valor base, gatillo — máx. 2 props)", tag: "Libre", maxProps: 2 }
  },

  specialMoveCategories: {
    contacto: { label: "Contacto", description: "Golpes, patadas o técnicas de contacto vs Guardia (susceptible a Parada)." },
    agarre: { label: "Agarre (Command Grab)", description: "Tirada enfrentada Poder vs Agilidad/Poder. No puede ser parado." },
    proyectil: { label: "Proyectil", description: "Ataque a distancia vs Guardia (requiere propiedad de Rango)." },
    contraataque: { label: "Contraataque", description: "Interrumpe ataque rival con moneda (1d2: 1 se activa y gasta PA; 2 falla sin gastar PA)." }
  },

  specialMoveBalanceRules: {
    minPoints: -3,
    maxPoints: 3,
    maxPropsDefault: 3,
    maxPropsLibre: 2,
    maxDuplicateProp: 2
  },

  specialMoveBalance: [
    { key: "veloz", label: "Veloz", range: "-3", min: -3, max: -3, paCost: 1, baseValue: 8, attribute: "Agilidad" },
    { key: "agil", label: "Ágil", range: "-2 a -1", min: -2, max: -1, paCost: 2, baseValue: 12, attribute: "Agilidad" },
    { key: "estandar", label: "Estándar", range: "0", min: 0, max: 0, paCost: 2, baseValue: 18, attribute: "Agilidad o Poder" },
    { key: "fuerte", label: "Fuerte", range: "+1 a +2", min: 1, max: 2, paCost: 3, baseValue: 24, attribute: "Poder" },
    { key: "devastador", label: "Devastador", range: "+3", min: 3, max: 3, paCost: 4, baseValue: 32, attribute: "Poder" }
  ],

  specialMovePropertyAliases: {
    contraataque: "contragolpe",
    combeable: "encadenable"
  },

  specialMoveProperties: {
    // Propiedades de Área
    cono: { label: "Cono", category: "Área", points: -2, description: "Se manifiesta en un cono (requiere propiedad melee o rango)." },
    cuadrado: { label: "Cuadrado", category: "Área", points: 0, description: "Se manifiesta en un cuadrado (requiere propiedad melee o rango)." },
    linea: { label: "Línea", category: "Área", points: -1, description: "Se manifiesta en una línea." },
    rango2: { label: "Rango (2 casillas)", category: "Área", points: 0, isRange: true, description: "Alcance de 2 casillas o menos." },
    rango5: { label: "Rango (5 casillas)", category: "Área", points: 1, isRange: true, description: "Alcance de 5 casillas o menos." },
    rango10: { label: "Rango (10 casillas)", category: "Área", points: 2, isRange: true, description: "Alcance de 10 casillas o menos." },
    rangoGlobal: { label: "Rango (Global)", category: "Área", points: 3, isRange: true, description: "Alcance a cualquier casilla del mapa." },
    radioPersonal: { label: "Radio personal", category: "Área", points: -2, description: "Se manifiesta en un radio alrededor tuyo (requiere propiedad de rango)." },
    radio: { label: "Radio", category: "Área", points: -3, description: "Se manifiesta en un radio (requiere propiedad de rango)." },

    // Propiedades de Potencia
    dadoMenor: { label: "Dado de arquetipo menor", category: "Potencia", points: 0, archetypeDieTier: "menor", description: "Añade tu dado de arquetipo más bajo al valor." },
    dadoIntermedio: { label: "Dado de arquetipo intermedio", category: "Potencia", points: 1, archetypeDieTier: "intermedio", description: "Añade tu dado de arquetipo intermedio al valor." },
    dadoPotente: { label: "Dado de arquetipo potente", category: "Potencia", points: 2, archetypeDieTier: "potente", description: "Añade tu dado de arquetipo más alto al valor." },
    potenciaMinima: { label: "Potencia mínima", category: "Potencia", points: -2, description: "El valor base es reducido a la mitad." },
    inofensivo: { label: "Inofensivo", category: "Potencia", points: -3, description: "No puede causar daño ni tomar ninguna otra propiedad de Potencia." },

    // Propiedades de Cualidad
    arcano: { label: "Arcano", category: "Cualidad", points: 1, skillKey: "flujo", description: "Reemplaza el atributo normal por Flujo (Intelecto)." },
    enganoso: { label: "Engañoso", category: "Cualidad", points: 1, skillKey: "engano", description: "Reemplaza el atributo normal por Engaño (Presencia)." },
    fortaleza: { label: "Fortaleza", category: "Cualidad", points: 1, skillKey: "resiliencia", description: "Reemplaza el atributo normal por Resiliencia (Voluntad)." },
    raudo: { label: "Raudo", category: "Cualidad", points: 1, skillKey: "acrobacias", description: "Reemplaza el atributo normal por Acrobacias (Agilidad)." },
    salvaje: { label: "Salvaje", category: "Cualidad", points: 1, skillKey: "fuerzaBruta", description: "Reemplaza el atributo normal por Fuerza Bruta (Poder)." },
    sobrenatural: { label: "Sobrenatural", category: "Cualidad", points: 1, skillKey: "brio", description: "Reemplaza el atributo normal por Brío (Voluntad)." },

    // Propiedades de Ejecución
    dobleGolpe: { label: "Doble Golpe", category: "Ejecución", points: -1, description: "Se divide en 2 ejecuciones con mitad de valor base y tiradas separadas." },
    triAtaque: { label: "Tri-ataque", category: "Ejecución", points: -2, description: "Se divide en 3 ejecuciones con mitad de valor base y tiradas separadas." },
    multiple: { label: "Múltiple", category: "Ejecución", points: -4, description: "Ejecuciones indeterminadas a mitad de valor base; tira 1d4 por ejecución, se detiene si sale 1." },

    // Propiedades Defensivas
    contragolpe: { label: "Contragolpe", category: "Defensivas", points: 2, description: "Cuando eres sujeto a una tirada de ataque de un oponente, interrumpes el ataque." },
    defensaAbsoluta: { label: "Defensa absoluta", category: "Defensivas", points: 3, description: "No recibes daño de ninguna fuente externa al ejecutarlo (especificar fuentes)." },
    disruptor: { label: "Disruptor", category: "Defensivas", points: 3, description: "Si impacta durante un movimiento especial enemigo, puede interrumpirlo." },
    resistente: { label: "Resistente", category: "Defensivas", points: 1, description: "Reduces el daño recibido igual al valor base y sus modificadores." },
    reflector: { label: "Reflector", category: "Defensivas", points: 1, description: "Refleja un proyectil si tu tirada de ataque supera la del enemigo." },

    // Propiedades de Posición
    desplazamiento2: { label: "Desplazamiento (2 casillas)", category: "Posición", points: 0, description: "Te desplazas 2 casillas disponibles." },
    desplazamiento5: { label: "Desplazamiento (5 casillas)", category: "Posición", points: 1, description: "Te desplazas 5 casillas disponibles." },
    desplazamiento10: { label: "Desplazamiento (10 casillas)", category: "Posición", points: 2, description: "Te desplazas 10 casillas disponibles." },
    desplazamientoGlobal: { label: "Desplazamiento (Global)", category: "Posición", points: 3, description: "Te desplazas a cualquier casilla desocupada del mapa." },
    intercambio: { label: "Intercambio", category: "Posición", points: 1, description: "El objetivo y tú intercambian posiciones." },

    // Propiedades Ofensivas
    azote: { label: "Azote", category: "Ofensivas", points: 0, description: "Al atinar, empujas al objetivo casillas igual a tu Poder." },
    encadenable: { label: "Encadenable", category: "Ofensivas", points: 1, description: "Añade los efectos de Combo al movimiento especial." },
    derribador: { label: "Derribador", category: "Ofensivas", points: 1, description: "Deja en estado Derribado al objetivo." },
    destinoSeguro: { label: "Este ataque llegará a su destino", category: "Ofensivas", points: -4, description: "Siempre atina si se cumplen las condiciones descritas." },
    iniciativa: { label: "Iniciativa", category: "Ofensivas", points: -1, description: "Añade los efectos de Iniciador al movimiento especial." },
    patearSuelo: { label: "Patear el suelo", category: "Ofensivas", points: -1, description: "Solo ejecutable contra un objetivo Derribado." },
    rematador: { label: "Rematador", category: "Ofensivas", points: 0, description: "Añade los efectos de Remate al movimiento especial." },
    rompeguardias: { label: "Rompeguardias", category: "Ofensivas", points: 2, description: "No puede ser parado (Parada)." },

    // Propiedades de Vitalidad
    vigor: { label: "Vigor", category: "Vitalidad", points: 1, description: "Al acertar, otorga curación al usuario igual al valor base + potencia." },
    sanador: { label: "Sanador", category: "Vitalidad", points: 2, description: "Otorga curación a otros personajes igual al valor base + potencia." },
    desgastante: { label: "Desgastante", category: "Vitalidad", points: -2, description: "Te quita HP igual a la mitad del valor base." }
  }
};

/**
 * ============================================================================
 * HELPERS COMPARTIDOS DE REGLAS
 * ============================================================================
 */
function formatPoints(pts) {
  return pts >= 0 ? `+${pts}` : `${pts}`;
}

function formatSignedTerm(num) {
  return num >= 0 ? `+ ${num}` : `- ${Math.abs(num)}`;
}

function normalizePropertyKey(key) {
  if (!key) return "";
  return WINGS_CONFIG.specialMovePropertyAliases[key] || key;
}

function getArchetypeAttackDie(archetypeKey, dieKey) {
  const arch = WINGS_CONFIG.archetypes[archetypeKey];
  if (!arch || !dieKey) return null;
  const faces = arch.dice?.[dieKey];
  if (!faces) return null;
  return `1d${faces}`;
}

function getArchetypeTierDie(archetypeKey, tier) {
  const arch = WINGS_CONFIG.archetypes[archetypeKey];
  if (!arch) return null;
  const unique = [...new Set(Object.values(arch.dice))].sort((a, b) => a - b);
  if (!unique.length) return null;
  if (tier === "menor") return `1d${unique[0]}`;
  if (tier === "potente") return `1d${unique[unique.length - 1]}`;
  const midIdx = Math.floor((unique.length - 1) / 2);
  return `1d${unique[midIdx]}`;
}

function lookupPerkMetadata(perkKey) {
  if (WINGS_CONFIG.perks.general[perkKey]) {
    return { key: perkKey, source: "General", ...WINGS_CONFIG.perks.general[perkKey] };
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

function countPerk(perks, key) {
  if (!Array.isArray(perks)) return 0;
  let total = 0;
  for (const p of perks) {
    if (p === key) total += 1;
  }
  return total;
}

function evaluateSpecialMoveBalance(moveType, category, propertyKeys, isProjectile = false) {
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
  if (effectiveCategory === "contraataque" && validKeys.includes("encadenable")) {
    warnings.push("'Encadenable' no es compatible con la categoría Contraataque.");
  }
  if ((validKeys.includes("radio") || validKeys.includes("radioPersonal")) && !hasRangeProp) {
    warnings.push("'Radio' y 'Radio personal' requieren una propiedad de Rango.");
  }

  const computedTags = [];
  const typeTag = WINGS_CONFIG.specialMoveTypes[moveType]?.tag;
  const catLabel = WINGS_CONFIG.specialMoveCategories[effectiveCategory]?.label;
  if (typeTag) computedTags.push(typeTag);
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
    computedTags
  };
}

/**
 * ============================================================================
 * 2. DATA MODELS V14 (ACTORES E ÍTEMS)
 * ============================================================================
 */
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

class WingsActorDataModel extends TypeDataModel {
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

    const perks = this.perks || [];
    const hasRobusto = perks.includes("robusto");
    const hasPasoLigero = perks.includes("pasoLigero");
    const hasEspiritu = perks.includes("espirituDeLucha");
    const hasConstruido = perks.includes("construidoDiferente");
    const hasEscudero = perks.includes("escudero");
    const hasReflejos = perks.includes("reflejos");
    const polifaceticoCount = countPerk(perks, "polifacetico");
    const aprendizajeCount = Math.min(3, countPerk(perks, "aprendizaje"));
    const audazCount = Math.min(3, countPerk(perks, "audaz"));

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

class WingsSpecialMoveDataModel extends TypeDataModel {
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
      isProjectile: new BooleanField({ initial: false }),
      properties: new ArrayField(new StringField({ blank: false }), { initial: [] }),
      paCost: new NumberField({ required: true, integer: true, min: 0, initial: 2 }),
      damageBase: new NumberField({ required: true, integer: true, min: 0, initial: 18 }),
      tags: new StringField({ initial: "Inmediato · Contacto" }),
      description: new StringField({ initial: "" })
    };
  }

  prepareDerivedData() {
    const evalResult = evaluateSpecialMoveBalance(this.moveType, this.category, this.properties, this.isProjectile);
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
    this.balance = {
      ...evalResult.tier,
      rawPoints: evalResult.rawPoints,
      clampedPoints: evalResult.clampedPoints,
      isClamped: evalResult.isClamped
    };
  }
}

/**
 * ============================================================================
 * 3. CLASE ACTOR (LÓGICA DE TIRADAS, COMBOS, CONFIANZA, PERKS Y ARQUETIPOS)
 * ============================================================================
 */
class WingsActor extends Actor {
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

/**
 * ============================================================================
 * 4. HOJA DE PERSONAJE V2 (FOUNDRY V14 — DISEÑO FUNCIONAL MULTI-PESTAÑA)
 * ============================================================================
 */
class WingsActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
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
      editItem: WingsActorSheet.#onEditItem,
      editSpecialImage: WingsActorSheet.#onEditSpecialImage,
      deleteItem: WingsActorSheet.#onDeleteItem,
      addGimmick: WingsActorSheet.#onAddGimmick,
      removeGimmick: WingsActorSheet.#onRemoveGimmick,
      addPerk: WingsActorSheet.#onAddPerk,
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
      template: "systems/wings-of-relience/templates/actor-sheet.hbs",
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

    const hasPunosVeloces = (sys.perks || []).includes("punosVeloces");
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

    context.ownedPerks = (sys.perks || []).map((key, index) => {
      const meta = lookupPerkMetadata(key);
      return {
        index,
        key,
        label: meta?.label || key,
        source: meta?.source || "General",
        tierLabel: meta?.tier ? `Tier ${meta.tier}` : "General",
        description: meta?.description || ""
      };
    });

    context.generalPerkOptions = Object.entries(WINGS_CONFIG.perks.general).map(([key, meta]) => ({
      key,
      label: meta.label
    }));

    const archPerksMap = WINGS_CONFIG.perks.archetype[selectedArch] || {};
    context.archetypePerkTiers = [1, 2, 3].map((tier) => ({
      tier,
      label: `Tier ${tier}`,
      options: Object.entries(archPerksMap)
        .filter(([, meta]) => meta.tier === tier)
        .map(([key, meta]) => ({ key, label: meta.label }))
    })).filter((g) => g.options.length > 0);

    context.hasArchetypePerks = context.archetypePerkTiers.length > 0;
    context.canClaimWing = sys.progression.progress >= WINGS_CONFIG.combatRules.progressPerWing;
    context.burlaGain = (sys.perks || []).includes("elHeroeDeLosNinos")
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
    }

    if (data.system?.archetype !== undefined && data.system.archetype !== this.document.system.archetype) {
      const curPA = this.document.system.resources.pa;
      if (curPA.value === curPA.max) {
        const hasEspiritu = (this.document.system.perks || []).includes("espirituDeLucha");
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

  static async #onAddPerk(event, target) {
    const sourceType = target.dataset.perkSource;
    const spendWing = target.dataset.spendWing === "true";
    const selectName = sourceType === "archetype" ? "perkPickerArchetype" : "perkPickerGeneral";
    const selectEl = this.element?.querySelector(`select[name="${selectName}"]`);
    const perkKey = selectEl?.value;
    if (!perkKey) return ui.notifications.warn("Selecciona un perk primero.");

    const meta = lookupPerkMetadata(perkKey);
    if (!meta) return;

    const currentPerks = [...(this.document.system.perks || [])];
    const existingCount = countPerk(currentPerks, perkKey);
    if (!meta.repeatable && existingCount > 0) {
      return ui.notifications.warn(`Ya posees el perk '${meta.label}'.`);
    }
    if (meta.maxStacks && existingCount >= meta.maxStacks) {
      return ui.notifications.warn(`'${meta.label}' ya alcanzó su máximo de ${meta.maxStacks} veces.`);
    }

    const updateData = { "system.perks": [...currentPerks, perkKey] };
    if (spendWing) {
      const curWings = this.document.system.progression.wings || 0;
      if (curWings < 1) {
        return ui.notifications.warn("No tienes Alas disponibles para canjear este perk.");
      }
      updateData["system.progression.wings"] = curWings - 1;
    }

    await this.document.update(updateData);
  }

  static async #onRemovePerk(event, target) {
    const idx = Number(target.dataset.index);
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

/**
 * ============================================================================
 * 5. HOJA DE MOVIMIENTO ESPECIAL V2 (FOUNDRY V14)
 * ============================================================================
 */
class WingsSpecialMoveSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["wings", "sheet", "item", "special-move"],
    tag: "form",
    position: { width: 680, height: 720 },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    }
  };

  static PARTS = {
    sheet: {
      template: "systems/wings-of-relience/templates/special-move-sheet.hbs",
      scrollable: [".wor-item-body"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.document.system;
    const props = (sys.properties || []).map(normalizePropertyKey);
    const maxSlots = sys.moveType === "libre"
      ? WINGS_CONFIG.specialMoveBalanceRules.maxPropsLibre
      : WINGS_CONFIG.specialMoveBalanceRules.maxPropsDefault;
    const activeCat = sys.effectiveCategory || sys.category || "contacto";

    context.item = this.document;
    context.system = sys;
    context.isLibre = sys.moveType === "libre";
    context.isTriggerVisible = sys.moveType === "reactivo" || sys.moveType === "libre" || activeCat === "contraataque";
    context.hasMultiHit = (sys.hitCount || 1) > 1;
    context.maxSlots = maxSlots;

    context.moveTypeOptions = Object.entries(WINGS_CONFIG.specialMoveTypes).map(([key, meta]) => ({
      value: key,
      label: meta.label,
      selected: sys.moveType === key
    }));

    context.categoryOptions = Object.entries(WINGS_CONFIG.specialMoveCategories).map(([key, meta]) => ({
      value: key,
      label: meta.label,
      selected: activeCat === key
    }));
    context.activeCategoryDesc = WINGS_CONFIG.specialMoveCategories[activeCat]?.description || "";

    const categoryOrder = [...new Set(Object.values(WINGS_CONFIG.specialMoveProperties).map((p) => p.category))];

    context.propertySlots = Array.from({ length: maxSlots }, (_, idx) => {
      const selectedKey = props[idx] || "";
      const categories = categoryOrder.map((cat) => ({
        category: cat,
        options: Object.entries(WINGS_CONFIG.specialMoveProperties)
          .filter(([, meta]) => meta.category === cat)
          .map(([key, meta]) => ({
            key,
            label: `${meta.label} (${formatPoints(meta.points)})`,
            selected: selectedKey === key
          }))
      }));
      return {
        index: idx,
        slotNumber: idx + 1,
        fieldName: `propSlot${idx}`,
        selectedKey,
        categories
      };
    });

    context.selectedPropertyDetails = props
      .map((key) => {
        const meta = WINGS_CONFIG.specialMoveProperties[key];
        return meta ? { key, label: meta.label, category: meta.category, points: formatPoints(meta.points), description: meta.description } : null;
      })
      .filter(Boolean);

    context.balanceTiers = WINGS_CONFIG.specialMoveBalance.map((tier) => ({
      ...tier,
      active: sys.balance?.key === tier.key
    }));

    context.rawPointsFormatted = formatPoints(sys.balance?.rawPoints ?? 0);
    context.clampedPointsFormatted = formatPoints(sys.balance?.clampedPoints ?? 0);
    return context;
  }

  _prepareSubmitData(event, form, formData, updateData = {}) {
    const data = super._prepareSubmitData(event, form, formData, updateData);
    const raw = formData.object;
    const nextMoveType = data.system?.moveType || this.document.system.moveType;
    const maxProps = nextMoveType === "libre"
      ? WINGS_CONFIG.specialMoveBalanceRules.maxPropsLibre
      : WINGS_CONFIG.specialMoveBalanceRules.maxPropsDefault;

    const rawSlots = [raw.propSlot0, raw.propSlot1, raw.propSlot2];
    delete data.propSlot0;
    delete data.propSlot1;
    delete data.propSlot2;

    const counts = {};
    const cleanedProps = [];
    let warnedDuplicate = false;

    for (const rawKey of rawSlots) {
      const key = normalizePropertyKey(rawKey);
      if (!key || !WINGS_CONFIG.specialMoveProperties[key]) continue;
      if (cleanedProps.length >= maxProps) break;
      counts[key] = (counts[key] || 0) + 1;
      if (counts[key] > WINGS_CONFIG.specialMoveBalanceRules.maxDuplicateProp) {
        warnedDuplicate = true;
        continue;
      }
      cleanedProps.push(key);
    }

    if (warnedDuplicate) {
      ui.notifications.warn("No puedes colocar la misma propiedad más de 2 veces en un Movimiento Especial.");
    }

    data.system = data.system || {};
    data.system.properties = cleanedProps;
    if (data.system.category) {
      data.system.isProjectile = data.system.category === "proyectil";
    }
    return data;
  }
}

/**
 * ============================================================================
 * 6. HOOKS DE INICIO, RONDAS DE COMBATE Y CHAT INTERACTIVO
 * ============================================================================
 */
Hooks.once("init", () => {
  CONFIG.Actor.documentClass = WingsActor;
  CONFIG.Actor.dataModels = {
    character: WingsActorDataModel,
    npc: WingsActorDataModel
  };
  CONFIG.Item.dataModels = {
    specialMove: WingsSpecialMoveDataModel,
    item: WingsSpecialMoveDataModel
  };

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Actor,
    "wings-of-relience",
    WingsActorSheet,
    { makeDefault: true }
  );

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Item,
    "wings-of-relience",
    WingsSpecialMoveSheet,
    { types: ["specialMove"], makeDefault: true, label: "Movimiento Especial (Wings)" }
  );
});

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

Hooks.on("renderChatMessageHTML", (message, html) => {
  const buttons = html.querySelectorAll("[data-wings-chat-action]");
  if (!buttons.length) return;

  for (const btn of buttons) {
    btn.addEventListener("click", async (event) => {
      event.preventDefault();
      const action = btn.dataset.wingsChatAction;

      if (action === "rollDamage") {
        await WingsActor.rollDamageFromMessage(message);
      } else if (action === "manualParry") {
        await WingsActor.rollManualParryFromMessage(message);
      } else if (action === "applyDamage") {
        const dmgPayload = message.getFlag("wings-of-relience", "damagePayload");
        if (dmgPayload) await WingsActor.applyDamageToTargets(dmgPayload);
      } else if (action === "applyGrazeDamage") {
        const atkPayload = message.getFlag("wings-of-relience", "attackPayload");
        if (!atkPayload) return;
        const actor = await fromUuid(atkPayload.actorUuid);
        const mightVal = actor?.system?.attributes?.might?.value ?? 0;
        await WingsActor.applyDamageToTargets({
          damage: mightVal,
          extraMitigation: 0,
          ignoreMT: true,
          sourceName: `${atkPayload.actionName} (Fallo <= 3 Heavy Hitter)`,
          attackerUuid: atkPayload.actorUuid
        });
      }
    });
  }
});
