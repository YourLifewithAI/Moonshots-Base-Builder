/** Global tuning constants. All sim rates are per game-second (economy ticks at 1 Hz
 *  of game time; game speed multiplies how fast game time passes). */

export const CELL_M = 4;               // build grid cell, meters
export const MAP_CELLS = 256;          // 256 cells -> 1024 m square map
export const MAP_M = CELL_M * MAP_CELLS;
export const CHUNKS = 8;               // 8x8 terrain chunks
export const CHUNK_CELLS = MAP_CELLS / CHUNKS;

export const SIM_HZ = 30;              // fixed-timestep sim
export const ECON_PERIOD = 1;          // economy tick every 1 game-second

/** Compressed lunar day: 8 min day + 4 min night at 1x. */
export const DAY_S = 480;
export const NIGHT_S = 240;
export const CYCLE_S = DAY_S + NIGHT_S;

export const SPEEDS = [1, 3, 10] as const;

export const GRAVITY = 1.62;           // m/s^2 — the Moon

export const CONSTRUCTION_KW = 4;      // grid draw per working construction rover
export const CONSTRUCTION_PARTS_PER_S = 0.04; // welding consumables per site, one rover's pace

/** On-board power (core/unitPower.ts, docs/02 · On-board power): every construction
 *  rover, drone and excavator carries a pack, in the grid's own kWh (kW ×
 *  game-seconds, as a Battery Bank's 3,000). Grid first: while the grid
 *  serves a unit's draw at its priority the pack is not touched, and it
 *  charges wherever it plugs in (its dock, pad or bay, or a site's feed);
 *  in a brownout the pack pays, and an empty pack stops the unit where it
 *  stands until the grid serves it again.
 *
 *  - pack: a rover welds 2 min on it (480 = 120 s × 4 kW), a drone ~1.5 min,
 *    an excavator digs 2 min (720 = 120 s × 6 kW). A mare night is 240 s:
 *    a night-long brownout stops the fleet, a flare's 45 s rides through.
 *    Rover Power Packs ×3 (a whole night), Fuel-Cell Packs ×3 again.
 *  - drive: rolling on the road (the Apollo LRV drew about 1 kW), a drone
 *    in the air, an excavator's tracks between its dig and its drop.
 *    Working draws are the construction kW (weld, sinter) and the
 *    excavator's own nameplate (dig).
 *  - charge: what a charger feeds a pack, grid kW (a flat rover pack fills in
 *    160 s); Fuel-Cell Packs' electrolysers take 1 / chargeEff of it.
 *  - rpu: Radioisotope Power Units' constant output per unit, kW: a rover
 *    welds at a quarter speed on it with the grid at 0. */
export const UNIT_POWER = {
  pack: { rover: 480, drone: 360, digger: 720 },
  driveKW: { rover: 1, drone: 2, digger: 3 },
  chargeKW: { rover: 3, drone: 3, digger: 6 },
  rpuKW: { rover: 1, drone: 1, digger: 1.5 },
  /** the stall alert goes up once a unit has waited on the grid this long (game-s) */
  alertS: 5,
};

/** construction rovers (core/fleet.ts): n rovers at one site build n^rateExp
 *  times as fast as one (2 → ×1.80, 3 → ×2.54, 4 → ×3.25), each drawing its
 *  own CONSTRUCTION_KW; a build's weld parts stay the same, drawn faster */
export const FLEET = { rateExp: 0.85 };

/** the Regolith Excavator's haul cycle (core/haul.ts). A bucket of `bucket`
 *  regolith at nameplate (it grows with the excavator's output multipliers)
 *  takes digS to fill and unloadS to tip at a consumer; the digger drives at
 *  `speed` m/s. Tuned so a dig 15 m from its consumer delivers the old static
 *  1.5▲/s (next door +9%, 30 m −8%, 60 m −21%, 140 m −42%): far ground pays
 *  in tonnage for its richer feed. */
export const HAUL = {
  bucket: 105, digS: 60, unloadS: 4, speed: 5,
  /** the feed grade is an EMA over deliveries: a load of amt moves it amt / (amt + feedMemory) */
  feedMemory: 210,
  /** m kept off walls when planning (the digger is ~8 m long); unload stand-off from a wall */
  clear: 3.5, unloadOut: 4.5,
};
export const GRADE_COST_ENERGY = 40;   // stored energy per 16x16 m grading pass
export const GRADE_REGOLITH_YIELD = 6; // spoil recovered per pass
export const GRADE_CELLS = 4;          // grading footprint, cells (the legacy square pass, gradeAt)
/** Box-drag grading (docs/19 S5, core/grading.ts): a rectangle of cells rovers level cell by cell. */
export const GRADE_JOB = {
  /** rover-seconds a cell takes at the target height, plus this many more per `reliefM` of cut or fill */
  cellS: 4, reliefM: 2,
  /** stored energy paid when the job is queued, per cell (a heap's cells: × (1 + relief ÷ 2 m)) */
  energyPerCell: GRADE_COST_ENERGY / (GRADE_CELLS * GRADE_CELLS),
  /** regolith spoil recovered per levelled cell (into the nearest smelter's or refinery's hopper, else the pile) */
  spoilPerCell: 1.5,
  /** the biggest box, in cells (a 80 m square) */
  maxCells: 400,
  /** Site Grading's rate multiplier on every rover's work */
  techMult: 2,
} as const;
export const MAX_SLOPE_DELTA = 2.5;    // max height delta (m) across a footprint

export const START = {
  crew: 7,
  morale: 70,
  data: 0,
  powerStored: 800,                    // energy units (kW·gs) in the lander bank
  /** metals and parts are scaled by the site's buildCostMult at landing (every
   *  build cost and weld-second is); parts last until a Parts Fabricator can
   *  stand, ~18–20 min into a reasonable opening (probe-pacing.mjs) */
  resources: {
    regolith: 0, metals: 140, silicon: 0, water: 50, oxygen: 120,
    food: 120, parts: 140, chips: 0, foils: 0, launch: 0,
  } as const,
};

export const CREW = {
  oxygenPerCrew: 0.02,                 // per game-second
  foodPerCrew: 0.008,
  waterPerCrew: 0.005,
  growthMorale: 60,                    // min morale for crew growth
  growthPeriod: CYCLE_S,               // +1 crew per lunar day when conditions met
  starveGraceS: 60,                    // seconds at zero O2/food before losses begin
  lossPeriodS: 30,
};

export const MORALE = {
  lerp: 0.05,                          // approach rate toward target per econ tick
  fed: 8, starving: -30,
  housed: 0, crowded: -20,
  blackout: -15,                       // a priority 0–1 load is dark
  shed: -3,                            // only priority 2–3 loads were idled
  flare: -10,
  workMultMin: 0.5, workMultSpan: 0.7, // work mult = 0.5 + morale/100 * 0.7
};

/** The Vanguard's scrutiny meter (docs/20 S2, core/scrutiny.ts): what raises it, the day's decay, the two thresholds
 *  (a penalty, then HEARINGS), and the recall. Read only while `mods.scrutiny`. */
export const SCRUTINY = {
  death: 40, wreck: 10, hazard: 15,
  decayPerDay: 5,                      // points a lunar day (CYCLE_S)
  missionOpsDecay: 2,                  // a standing Mission Ops: decay ×2
  max: 100,
  penaltyAt: 50, crewedMult: 0.7, dataMult: 0.8,
  hearingAt: 80, hearingTo: 40,
  hearingGapDays: 3,                   // at most one hearing in this many lunar days
  recallShare: 0.25, recallDays: 2,    // a quarter of the crew (rounded up) is away this long
  logMax: 12,
};

/** The faction buildings' effects (docs/20 S2; the buildings themselves are stream S3's). */
export const FARADAY = { radiusM: 40, mult: 0.4 };     // machines and arrays within 40 m of a standing Faraday Shed: flare damage ×0.4
export const NIGHT_VAULT = { standbyMult: 0.5 };       // a docked unit's night standby (charger) draw ×0.5
export const SKUNKWORKS_RATE = { each: 0.25, cap: 0.5 }; // each standing Skunkworks adds to the hazard-event rate multiplier, capped

/** brownout hysteresis: a load that loses power stays dark this many ticks
 *  before retrying — unless the budget covers it with the release margin */
export const BROWNOUT_HOLD_S = 8;
export const POWER_RELEASE_MARGIN = 1.2;

/** crewed generators run by agents lose this share of their output to the
 *  agents' own control load (the generator side of the ×1.6 agent tax) */
export const AGENT_GEN_TAX = 0.15;

/** equipment wear (0..1): rises while upkeep goes unpaid, heals while it is
 *  paid; output scales by 1 − derate × wear. The Lander never wears. */
export const WEAR = {
  risePerDay: 0.5,
  healPerDay: 0.4,
  derate: 0.5,
};

export const BATTERY_EFF = 0.85;       // round-trip
export const SOLAR_DUST_PER_DAY = 0.08; // output fraction lost per lunar day, uncleaned
export const SOLAR_DUST_MAX = 0.5;
export const SOLAR_DUST_RECOVER = 0.2; // per day, when parts upkeep is being paid

/** low-reserve anxiety: below this many seconds of remaining supply, morale sinks */
export const LOW_SUPPLY_S = 300;

/** net resource rates are an exponential average over about this many game-seconds */
export const RATE_SMOOTH_S = 20;

/** research transfer cap: each OPERATING lab feeds this much banked data per
 *  game-second into the active tech — no lab, no progress; big techs want
 *  research campuses */
export const RESEARCH_RATE_PER_LAB = 0.4;

/** research data made per game-second: a lab (crewed output scales with
 *  morale^1.5; agent-run labs on a robotic mission hold agentLabCap of it)
 *  and a data center (immune to moods and staffing) */
export const DATA_RATE = { lab: 0.3, agentLabCap: 0.75, dataCenter: 1.0 };

/** one-time ice survey from the Lander, paid in stored energy */
export const ICE_SURVEY_COST = 150;

/** emergency Earth resupply — the anti-softlock: no smelter and no metals for
 *  one, or no Parts Fabricator and the spares cache nearly gone, means a
 *  shipment is ordered, and Earth is a full lunar day away. Orders placed by
 *  hand at the Lander each wait a lunar day longer than the last. */
export const RESUPPLY = {
  metals: 60,
  parts: 40,
  partsFloor: 15,                      // auto-order below this with no fabricator
  delayS: CYCLE_S,
  orderStepS: CYCLE_S,                 // extra wait per earlier hand-placed order
  moraleHit: 5,                        // whenever anyone is aboard
};

export const FLARE = {
  firstAtDay: 2.4,
  periodDays: 2.0, jitterDays: 0.8,
  telegraphS: 60, activeS: 45,
  moraleHit: 10,
};

export const LAUNCH_COST_FOILS = 10;   // one collector volley
export const LAUNCH_POWER_BURST = 400; // stored energy drained per launch
/** Swarm % contributed per collector volley launched. First volley moves the
 *  needle to 0.0001% — a Dyson swarm is big. Milestone bands live in milestones.ts. */
export const SWARM_PCT_PER_LAUNCH = 0.0001;
export const BEAM_KW_PER_LAUNCH = 4;   // power-beaming return per volley launched

/** The race for the swarm (docs/20 §6; core/moon.ts raceStep): in a faction game the race CLOSES when the combined volleys of
 *  all three programs reach `closeAt` (70 volleys = 0.007 % of the swarm at SWARM_PCT_PER_LAUNCH: about 2.6 Moon days after the first light, at the 25 to 40 volleys a day the three programs fly between them; docs/20 S8); the largest share wins, a tie
 *  goes to the earlier first light. `sharedMargin`: the verdict reads "A SHARED SWARM" when the player holds an equal top share
 *  or is within this share of the combined volleys (0.05 = 5 points: 3 to 4 volleys at the default close) of the winner.
 *  `beatEvery`: a standings beat on the feed at every this many combined volleys (and whenever the lead changes). */
export const RACE = { closeAt: 70, sharedMargin: 0.05, beatEvery: 10 };

export const AUTOSAVE_S = 60;          // real seconds

// ─── research tree & lunar map (docs/11-research-and-map-spec.md) ───

export const QUEUE_MAX = 5;
/** transfer cap per active Data Center (labs use RESEARCH_RATE_PER_LAB) */
export const RESEARCH_RATE_PER_DC = 2.5;
/** agent-run labs share one DSN allocation: E(n) = Σ weights[0..n−1], share = E(n)/n;
 *  counts past the end reuse the last weight */
export const LAB_UPLINK_WEIGHTS = [1, 1, 1, 1, 0.6, 0.6, 0.6, 0.6, 0.3];
export const INSIGHT_MAX = 0.5;
/** the single research-cost tuning dial, per resolved era */
export const ERA_COST_SCALE: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, number> = {
  1: 1.6, 2: 2.0, 3: 1.85, 4: 1.9, 5: 1.45, 6: 1.7, 7: 1.15, 8: 1.3,
};
/** era N opens with this many visible done techs of resolved era N−1 … */
export const CHARTER_TECHS = 4;
/** … or with this many plus that era's deed (docs/12 §2.1) */
export const CHARTER_DEED_TECHS = 2;
/** time constant of the displayed research transfer average (s.researchRateAvg) */
export const RESEARCH_RATE_EMA_S = 30;

export const LAB_DATA = {
  base: 0.3,                           // data/s per lab before multipliers
  roboticAgent: 0.75,                  // agent-run lab on a robotic mission
  humanAgent: 1.0,                     // agent-run lab on a crewed mission
  crewedMoraleExp: 1.5,                // crewed labs scale with workMult^1.5
};
/** the Skunkworks (docs/20 §1) is a lab variant: a Research Lab's data ×dataMult (mods.effectiveRates) */
export const SKUNKWORKS = { dataMult: 2 };
export const DC_DATA_PER_S = 1.0;

/** agent-run crewed stations draw ×(1 + agentTax); Rad-Hard multiplies the tax */
export const AGENT_TAX = 0.6;

export const OVERCLOCK = { mult: 1.5, wearPerDay: 0.35, tripWear: 0.3 };
export const DOWNLINK = {
  baseData: 150, stepData: 50,         // cost = base + step × downlinks so far
  delayS: 360,
  cargo: { metals: 60, parts: 20, chips: 5 } as const,
};
export const CREW_ROTATION = {
  delayS: 240, count: 2, retryS: 60,
  minO2: 60, minO2Rate: 0.04, minFood: 12, minWater: 8, minHousing: 2,
};
export const CROP_LOSS = { darkS: 30, regrowS: 150 };
export const HELIOPHYSICS_DATA = 25;   // flare turning active while a lab operates

export const LAUNCH_CAP_PER_VOLLEY = 3; // ↑ per volley — needs core-fixes sign-off
/** m of relief allowed under large pads (≥ 9 cells, and the mass driver).
 *  Calibrated on 20 seeds for 3×3 pads within 60 m, ungraded (medians):
 *  mare 40 (worst seed 11), lava tube 8, pole 2 */
export const MAX_SLOPE_LARGE = 0.8;

/** feed-grade coefficients (spec S7): factor = max(floor, 1 + Σ coef × share) */
export const FEED = {
  floor: 0.5,
  smelter: { ilmenite: 0.30, anorthosite: -0.30, kreep: -0.15 },
  smelterO2Glass: 0.6,
  refinery: { anorthosite: 0.40, ilmenite: -0.20 },
  kreepReactorShare: 0.15,
  kreepReactorUpkeep: 0.6,
  kreepOutputMult: 1.15,               // KREEP outpost: reactor output
  kreepChipMult: 1.1,                  // KREEP outpost: chipFab output (REE dopants)
  /** the Water Management Plant off the ice (docs/17 §3.1): mature soil gives 0.08≈ per
   *  2▲ (×soilWater of the ice recipe) at ×soilKW its draw; plain ground ×soilPlain of that */
  soilWater: 0.2, soilKW: 1.5, soilPlain: 0.4,
};
/** location effects of the deposit under a building's footprint centre */
export const DEPOSIT_FX = {
  volatilesWater: 2.5, volatilesRegolith: 0.9,
  glassExcavatorUpkeep: 1.3,
  ridgeSolar: 1.2, ridgeSolarBuildTime: 1.3,
};

/** Strip-mine pits and their heaps (docs/17 §7–§8, §11; core/pits.ts,
 *  terrain/pitCarve.ts). Distances in m, depths quantised to decimetres. */
export const PIT = {
  /** t per m³ of dug regolith in place; t per m³ of spoil stacked loose */
  tPerM3: 1.5, heapTPerM3: 1.3,
  /** share of the mass dug that comes back as tailings (the heap ≈ 0.81 × the pit) */
  tailings: 0.7,
  /** one bench: each 4 m sample ring of the wall sits this much lower (1:2 walls) */
  bench: 2,
  /** the ramp: 1 m down per `rampRun` m, `rampHalfW` either side of its line (8 m wide) */
  rampRun: 4, rampHalfW: 4.5,
  /** the loose layer a pit widens at (§8.5), m: mare ground and its deposits, highland ground */
  looseMare: [4, 5] as const, looseHighland: [10, 15] as const,
  looseIce: [3, 6] as const, looseVolatiles: [2, 2] as const,
  /** heaps: flat-topped, at most this high, sides at the angle of repose (35°) */
  heapMaxH: 6, heapSlope: Math.tan((35 * Math.PI) / 180),
  /** grow away (§8.1): samples within this many of a structure's pad (its 2-sample skirt
   *  and a 4 m margin), of a road cell (a sample either side and a 4 m margin), of another
   *  pit or of any heap are never dug, and never dumped on */
  padRings: 3, roadRings: 2, pitRings: 1, border: 3,
  /** placement: nothing within this of a rim (§11.3) */
  rimClearM: 4,
  /** carving: in batches, at most every `everyS` game-seconds a pit, once its rim would move
   *  `rimMoveM` or `batchM3` is owed; the first cut at `firstM3` */
  everyS: 5, rimMoveM: 0.5, batchM3: 150, firstM3: 40,
  /** the widening direction: rim probes, how far past the rim they look, and the most a
   *  carve may drift the centre (a share of the rim's advance) */
  probes: 16, probeM: 12,
  /** a plain pit's staking plan: the volume it digs in about three lunar days (m³) */
  planM3: 1800,
  /** where the staking looks for free ground round the dig, m */
  stakeMinM: 8, stakeMaxM: 72,
  /** the pit's look (docs/19 S2b; terrain/pitLook.ts). Colours are sRGB hex, drawn as authored:
   *  benches alternate ochre and dark ochre from the rim in, the floor is its own tone, the
   *  ramp a lighter tread, the heap a cool grey. Ink: the contour ribbons and the tread's
   *  edges, the ramp's arrow, the heap's hatch. */
  cutOchre: 0xc9a06a, cutDark: 0xa7833f, cutFloor: 0x8f7a5a, cutTread: 0xdcc48e,
  heapTone: 0x6f665c, heapHatchInk: 0x43392f,
  /** how bright the cut's and the heap's palette are drawn (a multiplier, 1 as authored),
   *  and `benchBand`, the width of a bench's ink contour, m (baked into the chunk: about
   *  3 px at the home zoom, under 1 px far out, where the palette carries the bench) */
  cutBright: 1, heapBright: 1, benchBand: 0.25,
  /** depth shows: each bench below the first is drawn `perBench` darker (never under `benchMin`
   *  of its tone: the cut must still stand out from the ground), and the floor starts at
   *  `floorTop` of its tone and darkens `floorPerM` a metre of depth, to `floorMin` */
  shade: { perBench: 0.05, benchMin: 0.75, floorTop: 0.7, floorPerM: 0.015, floorMin: 0.45 },
  /** the contour, the ramp's arrow and the hatch sit this far above the ground, m */
  contourLift: 0.05, arrowLift: 0.07,
  /** the ink of the contours and the tread's edges (the cut's own dark), of the arrow, of the heap's foot */
  contourInk: 0x3a2c1a, arrowInk: 0x141618, heapFootInk: 0x2b2722,
  /** a heap is outlined where it is this high, m, and hatched both ways every `hatchM` m, `hatchW` wide */
  heapFootH: 0.5, hatchM: 3.6, hatchW: 0.13,
  /** the ramp's arrow: its length as a share of the tread's, at most `arrowMaxM`, none on a tread shorter than `arrowMinM` */
  arrowShare: 0.7, arrowMaxM: 14, arrowMinM: 4.5,
};

/** Exploration coverage tiers (index = tier) — reveal radius and outpost slots */
export const SURVEY_TIERS = [
  { label: 'LANDING SITE', revealM: 120, slots: 0 },
  { label: 'REGIONAL', revealM: 320, slots: 1 },
  { label: 'NEAR SIDE', revealM: MAP_M, slots: 1 },
  { label: 'FAR SIDE', revealM: MAP_M, slots: 2 },
  { label: 'SUBSURFACE', revealM: MAP_M, slots: 3 },
] as const;

/** The survey-drone fleet (docs/19 S6, core/surveyDrones.ts). The Lander carries one drone from landing;
 *  a Prospecting Bay prints more into its bays (`baysByLevel[level - 1]` a Bay: Level I, II, III), one at a
 *  time, each for `cost` and `printS` (game-seconds). A drone home from a flight recharges for `rechargeS`
 *  before it flies again. */
export const SURVEY_DRONE = {
  baysByLevel: [2, 4, 6] as readonly number[],
  cost: { metals: 15, parts: 5 } as Readonly<Record<'metals' | 'parts', number>>,
  printS: 45,
  rechargeS: 20,
  /** a flight's launch, climb and vanish at the map edge (seconds of the world flight) */
  outboundS: 6,
};

/** first-of-kind sample caches (docs/19 S6): the first survey of each outpost kind delivers about this many
 *  seconds of a hub's output of the resource, once */
export const SAMPLES = { seconds: 60 };
export const ATLAS = { minTier: 4, surveys: 12, extraSlots: 1, streamMult: 1.25, insight: 0.25, lateData: 500 };

/** the alert stack: a dismissed condition stays quiet snoozeS game-seconds;
 *  one that stops being raised lingers lingerTicks economy ticks (so a
 *  threshold hovered over does not strobe); events fade after REAL seconds
 *  (info fadeInfoS, warn fadeWarnS — crit waits for the player), and at most
 *  maxEvents are kept, the least severe and oldest dropped first; the
 *  saved notification log (GameState.log) keeps the last logMax events */
export const ALERTS = {
  snoozeS: 120,
  lingerTicks: 3,
  fadeInfoS: 20,
  fadeWarnS: 60,
  maxEvents: 8,
  shown: 4,
  logMax: 200,
};

/** game-seconds before dusk that the night-runway warning goes up */
export const DUSK_WARN_S = 60;

// ── destiny tracks (docs/14) ──
/** picks on one side (of 8, the landing included) that make a pure destiny */
export const PURE_AT = 6;
/** EVA crews by day (crewCharter): the share of free hands that go out, and what they do */
export const EVA = { dustRecoverMult: 1.3, repairMult: 1.1 };
/** a Server Monolith: research data/s and transfer cap/s (a Data Center: DC_DATA_PER_S, RESEARCH_RATE_PER_DC) */
export const MONOLITH = { dataPerS: 0.9, capPerS: 2.2, linkM: 60 };
