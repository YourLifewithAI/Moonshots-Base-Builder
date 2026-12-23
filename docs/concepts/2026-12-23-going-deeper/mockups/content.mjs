// All the words on the page. build.mjs turns this into index.html and options.md.

export const meta = {
  title: 'Going deeper: options for Moonshots',
  date: 'December 23, 2026',
  status: 'Options only. Nothing here is built. No game code changed.',
};

export const summary = {
  recommend: [
    ['Look', 'Rich Cel: today’s style, with real ground and long shadows.'],
    ['Underground', 'Deep Levels: sink a shaft from a pit that has reached rock. Dig tunnels and rooms the way you lay roads.'],
    ['Progression', 'Depth techs inside the eight eras. Some open only when you find the thing.'],
    ['Rivals', 'A depth race first, buried prizes later. Rivals stay at a distance.'],
    ['Build', 'Seven stages, each one playable. About 35–55 pull requests.'],
  ],
  choices: [
    { q: 'May the look use shadows?', opts: 'This reopens September’s “no shadows” rule.', pick: 'Yes, with an off switch. Better ground comes first either way.' },
    { q: 'Which way underground?', opts: 'Deep Levels, The Cut, Sounded Hollows or Free Dig.', pick: 'Deep Levels.' },
    { q: 'Where can a shaft start?', opts: 'Only on the floor of a pit that reached rock, or anywhere.', pick: 'On a pit floor. It ties the new play to the old.' },
    { q: 'Where does depth sit in progression?', opts: 'Inside the eight eras, or a second act after first light.', pick: 'Inside the eight eras.' },
    { q: 'How close do rivals get?', opts: 'Keep them at a distance, or put a neighbour on your map.', pick: 'At a distance. Revisit after the underground is fun.' },
  ],
};

export const today = {
  intro: 'What the game is now, and what limits each idea.',
  facts: [
    'The ground has one height for each spot. There can be no cave, tunnel or floor under a floor without a new layer.',
    'Pits grow wide more than deep. The most is about 11 m on the plains and 21 m in the highlands, and only after two late researches.',
    'The lava tube site is a crater plus special rules. Its flare shelter is a rule, not a cave.',
    'Rivals live at other sites, more than 2,000 km away. They run the real game off screen.',
    'The drawing budget is tight: 73–75 of 80 draw calls at close zoom, 96–101 of 105 zoomed out.',
  ],
  figs: [
    { img: 'today', kind: 'REAL', cap: 'Today: a base at the south pole, with a 13 m pit.' },
    { img: 'pit-before', kind: 'REAL', cap: 'Today’s deepest kind of pit. It stops here.' },
  ],
};

const FIVE = (saves, tests, rivals, phone, speed) => ({ Saves: saves, Tests: tests, Rivals: rivals, Phone: phone, Speed: speed });

export const areas = [
  {
    id: 'look', n: 1, title: 'Graphics',
    intro: 'Four directions. All keep the fixed camera. The first keeps today’s style; the other three differ clearly. The graphics mock-ups are the real game scene redrawn with new materials, so the layout is true. Their speed has not been measured.',
    pick: 'Rich Cel, built in two steps: ground and depth first (no rules change), then shadows behind a setting. Borrow Survey Console’s lines for seeing through the ground.',
    options: [
      {
        id: 'G1', name: 'Rich Cel', rec: true,
        figs: [
          { img: 'g1', kind: 'MOCK-UP', cap: 'Rich Cel: same colours and ink lines, with long shadows, a cratered ground and a pit that looks deep.' },
          { img: 'g1-close', kind: 'MOCK-UP', cap: 'Rich Cel, close.' },
          { img: 'today-close', kind: 'REAL', cap: 'Today, the same view, to compare.' },
        ],
        rows: [
          ['What it is', 'Today’s colours, ink lines and flat light steps. Added: long sun shadows, ground with craters and grain, darker and cooler pit floors.'],
          ['What it adds', 'Depth you can read at a glance. Buildings sit on the ground. The game still looks like itself.'],
          ['Cost to build', 'Medium: 4–8 pull requests. Step one (1–3): ground detail and depth shading. Step two (3–5): one shadow layer for ground and buildings, redrawn only when something changes.'],
          ['Main risk', 'Shimmering shadow edges, the kind of instability you turned down in September. Guard: only still things cast shadows, plus an off switch. If it still shimmers, keep step one only.'],
        ],
        five: FIVE('No change.', 'The “no shadow map” test must change. The game’s draw-call counter does not see the shadow pass, so budgets need a new measure.', 'No change.', 'Shadows off by default.', 'A little on every frame for ground detail; more when shadows redraw.'),
      },
      {
        id: 'G2', name: 'Hard Vacuum',
        figs: [
          { img: 'g2', kind: 'MOCK-UP', cap: 'Hard Vacuum: realistic materials and a black sky.' },
          { img: 'g2-close', kind: 'MOCK-UP', cap: 'Hard Vacuum, close. Note how black the shadows are.' },
        ],
        rows: [
          ['What it is', 'Realistic materials, one harsh sun, black shadows, darkening in corners, a little glow.'],
          ['What it adds', 'It looks like the Moon in photographs.'],
          ['Cost to build', 'Large: 10–15 pull requests. Every material redone, plus full-screen effects.'],
          ['Main risk', 'It undoes September’s choice of simple and stable. Black shadows hide things you need to see.'],
        ],
        five: FIVE('No change.', 'Breaks the one-renderer rule (no effects passes, no shadow map, no tone mapping). Safe mode needs rework.', 'No change.', 'Hardest of the four. Would likely need a lighter second look.', 'Several full-screen passes each frame.'),
      },
      {
        id: 'G3', name: 'Tabletop Diorama',
        figs: [{ img: 'g3', kind: 'MOCK-UP', cap: 'Diorama: the site as a model on a slab, with the rock layers on its cut sides.' }],
        rows: [
          ['What it is', 'Your site as a model on a slab. The cut sides show what is underground. Soft light, soft focus at top and bottom.'],
          ['What it adds', 'Depth becomes part of the world. A screenshot is easy to recognise.'],
          ['Cost to build', 'Large: 9–15 pull requests: cut faces, new light, soft focus, a wider model view. The picture trims the map to a block around the base. The real map is 1 km wide, so you would seldom see its edges.'],
          ['Main risk', 'Pretty, but soft focus and soft light make small things harder to read.'],
        ],
        five: FIVE('No change.', 'Breaks the no-effects-pass rule.', 'No change.', 'Soft focus costs battery and blurs the edges.', 'Two or more extra full-screen passes.'),
      },
      {
        id: 'G4', name: 'Survey Console',
        figs: [{ img: 'g4', kind: 'MOCK-UP', cap: 'Survey Console: contour lines, a grid and line-drawn buildings in their family colours.' }],
        rows: [
          ['What it is', 'A mission-control drawing: contour lines, a survey grid, buildings as outlines.'],
          ['What it adds', 'Pit depth reads exactly: one contour line for each metre. It can double as a see-through view for the underground.'],
          ['Cost to build', 'As an extra view: small, 2–3 pull requests. As the main look: medium, 5–8.'],
          ['Main risk', 'Cold. As the main look it loses the charm of the little buildings.'],
        ],
        five: FIVE('No change.', 'New view tests. As the main look, the picture tests are rewritten.', 'No change.', 'Cheap to draw; thin lines may flicker on small screens.', 'Likely the cheapest of the four.'),
      },
    ],
  },
  {
    id: 'under', n: 2, title: 'Mining, tunnels and underground bases',
    intro: 'All four start the same way. A pit digs through the loose ground to rock, and you build a shaft head on its floor. The first three leave today’s ground code alone: the underground is a new layer beside it. The camera never goes below the surface.',
    lead: { img: 'pit-shaft', kind: 'MOCK-UP', cap: 'The start: a shaft head standing on the floor of a real pit. Only the head frame and its two sheds are drawn in.' },
    pick: 'Deep Levels. Add Sounded Hollows’ natural voids as things you find, and The Cut’s side strip as the depth selector.',
    compare: {
      head: ['', 'Dig your own tunnels?', 'Build size', 'On a phone', 'Stability risk'],
      rows: [
        ['U1 Deep Levels', 'Yes, on three floors', 'Very large', 'Good', 'Medium'],
        ['U2 The Cut', 'Only longer galleries', 'Large', 'Best', 'Low'],
        ['U3 Sounded Hollows', 'Only straight links', 'Large', 'Good', 'Low'],
        ['U4 Free Dig', 'Yes, anywhere', 'Largest', 'Hard', 'High'],
      ],
    },
    options: [
      {
        id: 'U1', name: 'Deep Levels', rec: true,
        figs: [
          { img: 'u1-stack', kind: 'MOCK-UP', cap: 'The whole idea: the surface, then three floors down one shaft.' },
          { img: 'u1-level', kind: 'MOCK-UP', cap: 'What you see in play on floor 1, with a new tunnel being placed (blue).' },
          { img: 'u1-close', kind: 'MOCK-UP', cap: 'A sub-surface base, lived in: homes, farm vault, refuge, data hall, and a void broken into on the left.' },
        ],
        rows: [
          ['How you dig', 'The shaft stops at fixed floors, about 20, 45 and 80 m down. On a floor you drag tunnels like roads and mark rooms like zones. Builders dig them over time. The rock goes up the shaft.'],
          ['What you find', 'Rich ilmenite layers. Old soil trapped between lava flows, holding gas from the solar wind. Natural voids that become free rooms. Lumps of metal from old impacts. Plenty of plain rock.'],
          ['Costs and risks', 'Power down the shaft, parts for drill heads, metal for lining, oxygen for rooms people use. A wide room with no pillar can drop its roof. Breaking into a void loses air unless a bulkhead is shut. Small moonquakes. The shaft takes one load at a time.'],
          ['What you get for it', 'Full flare shelter, like the lava tube today. No micrometeorite damage. Steady temperature. No pit scar pulling morale down. Room when the surface is full.'],
          ['How you see and control it', 'Buttons, or the [ and ] keys, switch between the surface and each floor. Same camera angle. A side strip shows how deep you are. Rock stays dark until you sound it or dig near it.'],
          ['Living there', 'Homes, farm vault, data hall, workshop, store and a sealed refuge are rooms you fit with buildings you already know. Lamps replace the sun.'],
          ['What it adds', 'The tunnels and sub-surface base you asked for.'],
          ['Cost to build', 'Very large: 18–25 pull requests, over three stages.'],
          ['Main risk', 'Size. It is a second building game under the first. Build one floor, play it, then decide on more.'],
        ],
        five: FIVE('A new underground block with its own version flag. Old saves load with nothing dug.', 'Many new tests. Surface tests should not need to change.', 'Counted depth and rooms only. Never drawn.', 'One floor at a time, tapped like roads. More buttons to fit.', 'Only one floor is drawn, as repeated blocks.'),
      },
      {
        id: 'U2', name: 'The Cut',
        figs: [{ img: 'u2', kind: 'MOCK-UP', cap: 'The Cut: the ground seen straight from the side.' }],
        rows: [
          ['How you dig', 'Deepen the shaft, then lengthen galleries left and right. Rooms are slots on a gallery.'],
          ['What you find', 'Layers you can see: loose ground, basalt, ore flows, old soil, voids.'],
          ['Costs and risks', 'Power, lining and air. Fewer risks: a gallery has a safe length.'],
          ['How you see and control it', 'A second view, side on. Click a slot to build.'],
          ['Living there', 'A row of rooms, one building in each.'],
          ['What it adds', 'The clearest picture of depth there is.'],
          ['Cost to build', 'Large: 8–12 pull requests.'],
          ['Main risk', 'It feels like a menu of slots, not like digging. It does not give you real excavation.'],
        ],
        five: FIVE('A small new block.', 'New view tests.', 'Easy: a count.', 'The best of the four.', 'Cheap.'),
      },
      {
        id: 'U3', name: 'Sounded Hollows',
        figs: [{ img: 'u3', kind: 'MOCK-UP', cap: 'Sounded Hollows: natural chambers and a lava tube, linked by straight drifts.' }],
        rows: [
          ['How you dig', 'Surveys find tubes, chambers and ore under your site. You buy straight drifts between them and fit modules inside.'],
          ['What you find', 'Chambers, a tube, ore lenses, and echoes not yet sounded. Different for each map seed.'],
          ['Costs and risks', 'Drifts cost metal and power by the metre. A chamber can turn out cracked and need lining first.'],
          ['How you see and control it', 'A see-through view of the ground, drawn in survey lines.'],
          ['Living there', 'Each chamber holds a set of modules: homes, farm or data.'],
          ['What it adds', 'Discovery. It builds on the surveys the game already has.'],
          ['Cost to build', 'Large: 8–12 pull requests.'],
          ['Main risk', 'Little to design yourself. Sites may start to feel the same.'],
        ],
        five: FIVE('The seed plus what you have found and built.', 'New tests.', 'Easiest: a list of links.', 'Good.', 'Cheap.'),
      },
      {
        id: 'U4', name: 'Free Dig',
        figs: [{ img: 'u4', kind: 'MOCK-UP', cap: 'Free Dig: any block, any direction.' }],
        rows: [
          ['How you dig', 'Any block, any direction, in full 3D.'],
          ['What you find', 'Anything, anywhere.'],
          ['Costs and risks', 'Needs real rules for supports, collapse and air.'],
          ['How you see and control it', 'Slicing through the block. The camera needs new controls.'],
          ['Living there', 'Any shape you carve.'],
          ['What it adds', 'The most freedom.'],
          ['Cost to build', 'Very large: 30 or more pull requests, and hard to estimate.'],
          ['Main risk', 'It puts stability at risk. I do not recommend it.'],
        ],
        five: FIVE('A large new block.', 'Placement, roads, pits, camera and clicking tests all move.', 'Need a stand-in for everything.', 'Hard.', 'The heaviest load.'),
      },
    ],
  },
  {
    id: 'prog', n: 3, title: 'Progression',
    intro: 'Today there are 8 eras and 168 techs. An era opens with 4 techs from the era before, or 2 techs and a deed. From era 3 you also need the last Colony or Automation pick. Your first collector launch is First Light.',
    pick: 'The depth lane, with a few techs that open when you find something.',
    options: [
      {
        id: 'P1', name: 'A depth lane in the eight eras', rec: true, diagram: 'eras',
        rows: [
          ['How it plays', 'About 12 new techs from era 3 to era 8. The two destiny picks gain an underground side: Colony builds crew vaults that lift morale; Automation builds airless machine halls that cost less. Era gates stay as they are.'],
          ['What it adds', 'The underground arrives in mid-game, while choices still matter.'],
          ['Cost to build', 'Medium: 4–8 pull requests.'],
          ['Main risk', 'Cheap new techs would open eras faster. Price them at the middle cost of their era.'],
        ],
        five: FIVE('New techs simply appear in old saves.', 'Three tests expect exactly 168 techs. Each tech needs a drawback, a visual line and a model part. Era pages must still fit the screen.', 'Their research lists need the new techs, or they ignore them.', 'Longer tech pages.', 'No change.'),
      },
      {
        id: 'P2', name: 'A depth gauge: a second ladder', diagram: 'gauge',
        rows: [
          ['How it plays', 'Each floor opens when you have dug far enough and researched its key tech. Deep techs show only once you are deep.'],
          ['What it adds', 'Digging itself moves you forward.'],
          ['Cost to build', 'Medium: 6–8 pull requests.'],
          ['Main risk', 'Two ladders to balance, and waiting while drills run.'],
        ],
        five: FIVE('New gauge values.', 'Era gate and tech page tests.', 'They must fill the gauge too.', 'One more meter on screen.', 'No change.'),
      },
      {
        id: 'P3', name: 'Finds open cards', diagram: 'finds',
        rows: [
          ['How it plays', 'What lies under your site decides which deep techs appear. The game already does this in a small way: three hidden breakthroughs appear only after a survey, and 53 insights give discounts for deeds.'],
          ['What it adds', 'Each site plays differently. A reason to tunnel sideways.'],
          ['Cost to build', 'Small: 2–4 pull requests on top of the depth lane. Used on its own, in place of the lane: 3–6.'],
          ['Main risk', 'Bad luck feels unfair. Guarantee one good find on each floor.'],
        ],
        five: FIVE('A list of what you found.', 'Copy the breakthrough tests.', 'Finds come from the seed; they choose by rule.', 'No change.', 'No change.'),
      },
      {
        id: 'P4', name: 'The Deep: a second act', diagram: 'act2',
        rows: [
          ['How it plays', 'The eight eras stay. After First Light a new act opens underground: a deep city, a buried mass driver, long goals.'],
          ['What it adds', 'Something to do after winning. The roadmap already says play after victory is shallow.'],
          ['Cost to build', 'Large: 10–15 pull requests, on top of the underground itself.'],
          ['Main risk', 'Many players stop at First Light and never see the underground.'],
        ],
        five: FIVE('New act state.', 'Victory and era tests.', 'Decide whether the race ends before or during the act.', 'No change.', 'Bigger late bases, where rivals already cost the most.'),
      },
    ],
  },
  {
    id: 'rivals', n: 4, title: 'Competing with other factions',
    intro: 'Today two rivals run the full game off screen at the other two sites. You see a Race panel, map claims and news. The only contact is one-owner claims on the Moon map and shared solar flares. The race closes at 70 launches, and most launches wins. Trade, pacts and sabotage were ruled out. The three home sites are 80–104° apart on the Moon, more than 2,000 km, so tunnels can never meet.',
    pick: 'The depth race first. Deep claims after it. Both keep rivals at a distance.',
    options: [
      {
        id: 'C1', name: 'Depth race (light)', rec: true, diagram: 'race',
        rows: [
          ['How it plays', 'Public firsts: first shaft, first second floor, first underground crew or data hall, first deep find. Each gives a small one-time bonus. The Race panel shows how deep each rival is.'],
          ['Rivals underground', 'They dig on paper. Depth and rooms advance from their real stocks and power. Nothing is drawn.'],
          ['What it adds', 'A race inside the race, from mid-game.'],
          ['Cost to build', 'Small: 3–5 pull requests.'],
          ['Main risk', 'Bonuses tip a balance that already leans: in 36 simulated games the Foundry took 47% and the Commons 17%. Scoring firsts in the final verdict would reopen “most launches wins”.'],
        ],
        five: FIVE('Each rival’s depth and a list of firsts.', 'Rival repeatability, save size and the 3 ms per step limit.', 'One new rule for how they dig.', 'One more column.', 'Near zero if only counted.'),
      },
      {
        id: 'C2', name: 'Deep claims (medium)', rec: true, diagram: 'moon',
        rows: [
          ['How it plays', 'The Moon map already has four buried prospects: Lamont, Shoemaker ice, the SPA mass and the Procellarum tubes. Make them prizes. Only a base with a deep floor can work one. One owner each. The map shows how close each rival is.'],
          ['Rivals underground', 'They dig to the depth they need, then claim by the same rules as you.'],
          ['What it adds', 'Something worth racing for, fed by underground play, with no contact.'],
          ['Cost to build', 'Medium: 5–8 pull requests.'],
          ['Main risk', 'It comes late. These prospects need era 7 research today, and claims already start late (Moon days 7–18). The depth rule has to bring them earlier.'],
        ],
        five: FIVE('Claims are already saved.', 'Claim and rival tests.', 'A new claim rule.', 'Map screen only.', 'No change.'),
      },
      {
        id: 'C3', name: 'Contracts from Earth (medium)', diagram: 'contract',
        rows: [
          ['How it plays', 'Earth posts timed orders to all three programs. The first to deliver takes the prize.'],
          ['Rivals underground', 'Same orders. Some ask for underground things, such as a working data hall 40 m down.'],
          ['What it adds', 'Pressure, and a reason to change plans.'],
          ['Cost to build', 'Medium: 4–7 pull requests.'],
          ['Main risk', 'It feels like chores.'],
        ],
        five: FIVE('Open orders.', 'New tests.', 'Need rules for chasing an order.', 'One card.', 'No change.'),
      },
      {
        id: 'C4', name: 'A neighbour on your map (bold)', diagram: 'neighbour',
        rows: [
          ['How it plays', 'One rival lands on your own map and you watch it grow. A rich seam runs under you both. When tunnels meet you wall it off, or, going further, share power or air.'],
          ['Rivals underground', 'For real: they tunnel toward the same seam, floor by floor.'],
          ['What it adds', 'A neighbour you can see.'],
          ['Cost to build', 'Very large: 20–30 pull requests.'],
          ['Main risk', 'Speed and scope. It also reopens two settled points: rivals on real ground were left out, and sharing is trade, which was ruled out.'],
        ],
        five: FIVE('A second base with its own ground.', 'Rival, placement, traffic and budget tests.', 'Must place, travel and be drawn for real.', 'Much more to draw.', 'The heaviest of the rival options.'),
      },
    ],
  },
];

export const combos = {
  head: ['Combination', 'Look', 'Underground', 'Progression', 'Rivals', 'Size'],
  rows: [
    ['A · Recommended', 'Rich Cel', 'Deep Levels', 'Depth lane + finds', 'Depth race, then deep claims', '35–55 PRs'],
    ['B · Lean, kind to phones', 'Today’s look + ground detail + see-through lines', 'Sounded Hollows', 'Finds open cards', 'Depth race', '17–29 PRs'],
    ['C · Bold', 'Tabletop Diorama', 'Deep Levels', 'Second act', 'Neighbour on your map', '60–85 PRs'],
  ],
  why: [
    ['A', 'Keeps the look you chose, gives real tunnels, and keeps rivals cheap.'],
    ['B', 'About half the work. You give up digging your own tunnels.'],
    ['C', 'The biggest change. It reopens several September choices and risks speed on phones.'],
  ],
};

export const stages = {
  intro: 'This is the order for combination A. Each stage ends with a game you can play.',
  head: ['Stage', 'What you get', 'Size'],
  rows: [
    ['1 · Ground and depth', 'Craters, grain and darker pit floors. Same game, better looking.', '1–3 PRs'],
    ['2 · Shadows', 'Long sun shadows, with a setting to turn them off.', '3–5 PRs'],
    ['3 · Shaft and floor 1', 'Shaft head on a pit, tunnels, a shelter habitat and a data hall, flare shelter, saved. Rivals ignore it.', '8–11 PRs'],
    ['4 · Life underground', 'Finds, roof and air risks, farm vault, workshop, refuge.', '5–7 PRs'],
    ['5 · Depth techs', 'The depth lane, the two destiny sides, cards opened by finds. Balance pass.', '6–10 PRs'],
    ['6 · Deeper and contested', 'Floors 2 and 3. The depth race with rivals.', '8–12 PRs'],
    ['7 · Deep claims', 'Buried prizes on the Moon map. Full balance pass.', '5–8 PRs'],
  ],
  notes: [
    'A pull request (PR) is one reviewed batch of changes. Small is 1–3, medium 4–8, large 9–15, very large 16 or more.',
    'For scale: the factions work was 15 pull requests (#75–#89), all merged on September 30. At that pace, A is roughly 3 to 6 days of agent work. Treat that as good to a factor of two.',
    'A full test run takes about 1.1 hours, and rival balance runs about 3 hours. These set the pace.',
    'Stop after any stage. Stage 3 is the point to play it and decide whether to go on.',
  ],
};

export const about = {
  pictures: [
    'REAL means a screenshot of today’s game (main, commit 090697b, map seed 42).',
    'MOCK-UP means it is not in the game. The graphics mock-ups redraw the real scene with new materials. The underground mock-ups are new scenes that use the game’s own building models.',
    'Depths, costs and names inside the pictures are placeholders.',
    'Nothing here has been speed-tested or tried on a phone. The phone pass is paused today.',
    'Size estimates are my judgement from the code and the project’s history, not a measured plan.',
  ],
  noticed: [
    'Seen while reading the code, not run and not changed:',
    'A hacked outpost is removed without freeing its map claim (src/core/hazards.ts, near line 1586).',
    'A rival that loses its crew keeps its claims.',
    'docs/17 says ice and mature soil get no bedrock bonus; the code does not appear to check.',
    'docs/20 still says in one place that the race closes at 100 launches. The game uses 70.',
  ],
};
