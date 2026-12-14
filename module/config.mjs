/**
 * ============================================================================
 * CONFIGURACIÓN CENTRALIZADA (FÁCIL DE EDITAR TRAS PLAYTESTS)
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
      propiedad: { label: "Propiedad", tier: 0, repeatable: true, maxStacks: 20, description: "Desbloquea una propiedad especial a elegir para la creación de Movimientos Especiales." },
      mejoraAtributo: { label: "Mejora de atributo", tier: 0, repeatable: true, maxStacks: 20, description: "Aumenta en +1 el modificador de cualquier atributo a elección (repetible)." },
      polifacetico: { label: "Polifacético", tier: 0, repeatable: true, maxStacks: 22, description: "Ganas proficiencia en una habilidad adicional (repetible)." },
      aprendizaje: { label: "Aprendizaje", tier: 0, repeatable: true, maxStacks: 3, description: "+1 espacio máximo de Movimientos Especiales (hasta 3 veces)." },
      audaz: { label: "Audaz", tier: 0, repeatable: true, maxStacks: 3, description: "+1 espacio máximo de Movimientos de Ruptura (hasta 3 veces)." }
    },
    propertyUnlocks: {
      defensaAbsolutaPerk: { label: "Propiedad: Defensa absoluta", tier: 0, repeatable: false, propertyKey: "defensaAbsoluta", description: "Desbloquea la propiedad Defensa absoluta para Movimientos Especiales." },
      desplazamientoGlobalPerk: { label: "Propiedad: Desplazamiento (Global)", tier: 0, repeatable: false, propertyKey: "desplazamientoGlobal", description: "Desbloquea la propiedad Desplazamiento (Global) para Movimientos Especiales." },
      disruptorPerk: { label: "Propiedad: Disruptor", tier: 0, repeatable: false, propertyKey: "disruptor", description: "Desbloquea la propiedad Disruptor para Movimientos Especiales." },
      destinoSeguroPerk: { label: "Propiedad: Este ataque llegará a su destino", tier: 0, repeatable: false, propertyKey: "destinoSeguro", description: "Desbloquea la propiedad Este ataque llegará a su destino." },
      multiplePerk: { label: "Propiedad: Múltiple", tier: 0, repeatable: false, propertyKey: "multiple", description: "Desbloquea la propiedad de ejecución Múltiple." },
      rangoGlobalPerk: { label: "Propiedad: Rango (Global)", tier: 0, repeatable: false, propertyKey: "rangoGlobal", description: "Desbloquea la propiedad Rango (Global) para Movimientos Especiales." },
      rompeguardiasPerk: { label: "Propiedad: Rompeguardias", tier: 0, repeatable: false, propertyKey: "rompeguardias", description: "Desbloquea la propiedad Rompeguardias." },
      sanadorPerk: { label: "Propiedad: Sanador", tier: 0, repeatable: false, propertyKey: "sanador", description: "Desbloquea la propiedad Sanador." },
      triAtaquePerk: { label: "Propiedad: Tri-ataque", tier: 0, repeatable: false, propertyKey: "triAtaque", description: "Desbloquea la propiedad Tri-ataque." }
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
  },

  statusEffects: [
    { id: "derribado", name: "WINGS.Status.Derribado", img: "icons/svg/falling.svg" },
    { id: "enCombo", name: "WINGS.Status.EnCombo", img: "icons/svg/combat.svg" },
    { id: "aturdido", name: "WINGS.Status.Aturdido", img: "icons/svg/daze.svg" },
    { id: "guardia", name: "WINGS.Status.Guardia", img: "icons/svg/shield.svg" },
    { id: "provocado", name: "WINGS.Status.Provocado", img: "icons/svg/terror.svg" },
    { id: "inconsciente", name: "WINGS.Status.Inconsciente", img: "icons/svg/unconscious.svg" }
  ]
};
