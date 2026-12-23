// All the words on the page. build.mjs turns this into index.html and options.md.

export const meta = {
  title: 'Going deeper: options for Moonshots',
  date: 'December 23, 2026',
  status: 'Options only. Nothing here is built. No game code changed.',
};

export const summary = {
  recommend: [
    ['Look', 'Rich Cel: today’s cartoon style with richer ground and depth. Build that first, then decide whether you also want real sun shadows.'],
    ['Underground', 'Deep Levels: dig a pit to its floor, stand a shaft head there, then dig tunnels and rooms below.'],
    ['Progression', 'Depth techs inside the eight eras. Some appear only after you find something underground, such as ore or a cave.'],
    ['Rivals', 'A depth race first, buried prizes later. Rivals stay at a distance.'],
    ['Build', 'Seven stages, each one you can play. About 31–53 pull requests (reviewed batches of changes): 1.5 to 2.5 days non-stop with several agents at once, likely more. Your time to play is extra.'],
  ],
  choices: [
    { q: 'Which look?', opts: 'Rich Cel (today’s style, richer ground), Hard Vacuum (like a photo), Tabletop Diorama (a model on a block of rock) or Survey Console (a line drawing).', pick: 'Rich Cel.' },
    { q: 'Real sun shadows?', opts: 'In September you chose soft shadow patches. Real shadows would replace them, and push the graphics past the limits set to keep the game smooth.', pick: 'Not yet. Build the richer ground first, then decide.' },
    { q: 'Which way underground?', opts: 'Deep Levels (draw your own tunnels on three floors), The Cut (a side view, rooms in a row), Hidden Hollows (join caves you find) or Free Dig (dig anywhere; riskiest).', pick: 'Deep Levels.' },
    { q: 'Where can a shaft start?', opts: 'On a pit floor, beside a pit 4 m deep, or anywhere. With one digger at normal speed, a pit floor takes about 1 hour of play on the plains, 2 on pole ice and 6 to 16 on pole highland. Three diggers roughly halve that. A race lasts about 6 hours.', pick: 'A pit floor. At the pole, also allow it beside a 4 m pit.' },
    { q: 'Where do the underground techs sit?', opts: 'In the eight eras, on a depth gauge you fill by digging, opened only by what you find, or in a second act after your first launch.', pick: 'In the eight eras, a few opened by finds.' },
    { q: 'How do rivals compete?', opts: 'A race to go deep, buried prizes on the Moon map, timed orders from Earth, or a rival base on your own map.', pick: 'The race first, then the prizes.' },
  ],
};

export const today = {
  intro: 'What the game is now, and what limits each idea.',
  facts: [
    'The ground has one height for each spot. There can be no cave, tunnel or floor under a floor without a new layer.',
    'Pits grow wide more than deep. Most stop at 4–5 m on the plains and 10–15 m in the highlands. A dug-out or hemmed-in pit can go 6 m deeper, with two researches (eras 4 and 7).',
    'Nothing can be built in an open pit.',
    'The lava tube site is a crater plus special rules. Its flare shelter is a rule, not a cave.',
    'Rivals live at other sites, more than 2,000 km away. They run the real game off screen.',
    'The game draws a soft shadow patch under each building. It has no sun shadows.',
    'The game is close to the limits set to keep it smooth: 73–75 of 80 draw calls zoomed in, 96–101 of 105 zoomed out. A draw call is one thing the game asks the graphics chip to draw.',
  ],
  figs: [
    { img: 'today', kind: 'REAL', cap: 'Today: a base at the south pole, with a 13 m pit.' },
    { img: 'pit-before', kind: 'REAL', cap: 'A 13 m pit, closer. Today the deepest pits stop at about 21 m.' },
  ],
};

const FIVE = (saves, tests, rivals, phone, speed) => ({ Saves: saves, Tests: tests, Rivals: rivals, Phone: phone, Speed: speed });

export const areas = [
  {
    id: 'look', n: 1, title: 'Graphics',
    intro: 'Four directions. All keep the fixed camera. The first keeps today’s style; the other three differ clearly. The mock-ups are the real game scene redrawn with new materials, so the layout is true. Their speed has not been measured.',
    pick: 'Rich Cel, in two steps. Step one is ground and depth, and changes no rules. Step two is sun shadows: decide after you have seen step one. A see-through view in Survey Console’s lines can come later: 2–3 more pull requests, not counted in the 31–53.',
    options: [
      {
        id: 'G1', name: 'Rich Cel', rec: true,
        figs: [
          { img: 'g1', kind: 'MOCK-UP', cap: 'Rich Cel, both steps: same colours and ink lines, a cratered ground, a darker pit, and sun shadows at the game’s usual sun height. The grey squares on open ground are shadows of the raised solar panels.' },
          { img: 'today-close', kind: 'REAL', cap: '1. Today.' },
          { img: 'g1flat-close', kind: 'MOCK-UP', cap: '2. Step one: ground and depth. No new shadows.' },
          { img: 'g1-close', kind: 'MOCK-UP', cap: '3. Step two: sun shadows added.' },
        ],
        rows: [
          ['What it is', 'Today’s colours, ink lines and flat light steps. Added: ground with craters and grain, darker and cooler pit floors, then sun shadows.'],
          ['What it adds', 'Step one: depth you can read at a glance, and the game still looks like itself. It is a modest change. Step two: shadows make buildings sit firmly on the ground.'],
          ['About the shadows', 'The game draws the sun high, so most shadows are about as long as the building is tall, and about twice that near dawn and dusk. They would move in small jumps, not smoothly: about every 8 seconds at normal speed and every second at 10×, with the tip of a long shadow shifting about a metre each time. Smaller jumps look smoother but cost more.'],
          ['Cost to build', 'Medium: 4–8 pull requests. Step one (1–3): ground detail and depth shading. Step two (3–5, likely near 5): a shadow layer for ground and buildings.'],
          ['Main risk', 'Jumping or shimmering shadow edges. In September you asked for graphics that are stable. A shadow may also fall on a solar panel that the game still counts as sunlit. Guard: an off switch. If it reads badly, keep step one only.'],
        ],
        five: FIVE('No change.', 'The “no shadow map” test must change. Shadows draw the buildings twice, about 19 more draw calls. That goes past both limits (92 where 80 is allowed, 116 where 105 is) and the triangle limit, so they must be raised. Nobody has measured what that does to speed.', 'No change.', 'Shadows off by default.', 'A little on every frame for ground detail; more on frames that redraw shadows.'),
      },
      {
        id: 'G2', name: 'Hard Vacuum',
        figs: [
          { img: 'g2', kind: 'MOCK-UP', cap: 'Hard Vacuum: realistic materials and one harsh sun.' },
          { img: 'g2-close', kind: 'MOCK-UP', cap: 'Hard Vacuum, close. Note how black the shadows are.' },
        ],
        rows: [
          ['What it is', 'Realistic materials, one harsh sun, black shadows, darkening in corners, a little glow. It gives up today’s cartoon look and the rule of no extra filters.'],
          ['What it adds', 'It looks like the Moon in photographs.'],
          ['Cost to build', 'Medium: about 4–8 pull requests. You had a look much like this until September 29, called High detail. Its code is still in the project’s history; the work is bringing it back, fitting it to everything added since (factions, seven new buildings, new pit art) and making it stable. At the time your verdict was that the graphics were neither good nor stable.'],
          ['Main risk', 'It undoes September’s choice of simple and stable. Black shadows hide things you need to see.'],
        ],
        five: FIVE('No change.', 'Breaks the keep-the-drawing-simple rule. The backup mode for when graphics fail needs rework.', 'No change.', 'Hardest of the four. Would likely need a lighter second look.', 'Extra work on every frame for the added filters.'),
      },
      {
        id: 'G3', name: 'Tabletop Diorama',
        figs: [{ img: 'g3', kind: 'MOCK-UP', cap: 'Diorama: the site as a model on a slab, with the rock layers on its cut sides. In play you would seldom see those sides.' }],
        rows: [
          ['What it is', 'Your site as a model on a slab. The cut sides show what is underground. Soft light, soft focus at top and bottom. It gives up today’s cartoon look and the rule of no extra filters.'],
          ['What it adds', 'Depth becomes part of the world. A screenshot is easy to recognise.'],
          ['Cost to build', 'Large: 9–15 pull requests: cut sides, new light, soft focus, a wider model view.'],
          ['Main risk', 'In play you would seldom see the cut sides: the picture trims the map, and the real one is much wider. Soft focus and soft light also make small things harder to read.'],
        ],
        five: FIVE('No change.', 'Breaks the keep-the-drawing-simple rule: extra filters, real shadows and new colour handling.', 'No change.', 'Soft focus costs battery and blurs the edges.', 'Shadows plus extra filters on every frame.'),
      },
      {
        id: 'G4', name: 'Survey Console',
        figs: [{ img: 'g4', kind: 'MOCK-UP', cap: 'Survey Console: contour lines, a grid and line-drawn buildings in their family colours. The orange area is the pit.' }],
        rows: [
          ['What it is', 'A mission-control drawing: contour lines, a survey grid, buildings as outlines.'],
          ['What it adds', 'Pit depth reads exactly: one contour line for each metre. It can double as a see-through view for the underground.'],
          ['Cost to build', 'As an extra view: small, 2–3 pull requests. As the main look: medium, 5–8.'],
          ['Main risk', 'Cold. As the main look it drops the cel style and the charm of the little buildings.'],
        ],
        five: FIVE('No change.', 'New view tests. As the main look, the picture tests are rewritten.', 'No change.', 'Cheap to draw; thin lines may flicker on small screens.', 'Likely the cheapest of the four.'),
      },
    ],
  },
  {
    id: 'under', n: 2, title: 'Mining, tunnels and underground bases',
    intro: 'All four start the same way. A pit digs through the loose ground until it has a floor at full depth. Then you build a shaft head on it. At the pole, I would also allow one beside a pit 4 m deep: under half an hour of digging. Allowing it anywhere would remove the wait, but then no pit would be needed. Today nothing can be built in a pit, so this needs two small rule changes: a shaft head may stand on a flat pit floor, and Reclaim may not bury it. The first three add the underground as a new layer; digging and the shape of the ground stay as they are. U1 and U3 keep today’s camera angle. Their pictures are turned to look almost straight on, so more shows; in play you would see them from the usual corner.',
    lead: { img: 'pit-shaft', kind: 'MOCK-UP', cap: 'The start: a shaft head standing on the floor of a real pit. Only the head frame and its two sheds are drawn in.' },
    wait: {
      head: ['How long until a shaft can start', 'One digger', 'Three diggers'],
      rows: [
        ['Plains (mare)', '5–6 lunar days', 'about 3'],
        ['Lava tube site', '7–8', '3–4'],
        ['South pole, ice pit', '10–12, or never if the ice runs out first', 'about 6, or never'],
        ['South pole, highland (no ice)', '30–80, by map', '12–43'],
      ],
      notes: [
        'A lunar day is 12 minutes at normal speed. A whole race runs about 6 hours.',
        'These are best cases from a run of the game without a screen: free power and parts, no wear, open ground, and a flat floor 8 m square. A 12 m floor waits about 40% longer. The head in the pictures is drawn bigger than 8 m.',
        'The ice times are from one map. On some maps, or with the water plant in the wrong spot, the ice is gone before a floor fits.',
        'A pit 4 m deep takes 1 to 2 lunar days at the pole.',
        'A new hub has two bays, so a third digger needs a second hub or an upgrade.',
        'When a floor first fits, a plains pit is about 40–45 m across and 4–5 m deep. A highland (no-ice) pit at the pole is about 75–95 m across and 11–15 m deep.',
      ],
    },
    pick: 'Deep Levels. Add Hidden Hollows’ natural voids as things you find, and The Cut’s side strip as the depth selector.',
    compare: {
      head: ['', 'Dig your own tunnels?', 'Build size', 'On a phone', 'Stability risk'],
      rows: [
        ['U1 Deep Levels', 'Yes, on three floors', 'Very large', 'Good', 'Medium'],
        ['U2 The Cut', 'Only longer passages', 'Medium to large', 'Best', 'Low'],
        ['U3 Hidden Hollows', 'Only straight links', 'Medium to large', 'Good', 'Low'],
        ['U4 Free Dig', 'Yes, anywhere', 'Largest', 'Hard', 'High'],
      ],
    },
    options: [
      {
        id: 'U1', name: 'Deep Levels', rec: true,
        figs: [
          { img: 'u1-stack', kind: 'MOCK-UP', cap: 'The whole idea: the surface, then three floors down one shaft.' },
          { img: 'u1-level', kind: 'MOCK-UP', wide: true, cap: 'What you see in play on floor 1, with a new tunnel being placed (blue, top right). On the left, a shut bulkhead seals off a natural void.' },
          { img: 'u1-close', kind: 'MOCK-UP', wide: true, cap: 'A sub-surface base, lived in: homes, farm vault, refuge, data hall, and a sealed void on the left.' },
        ],
        rows: [
          ['How you dig', 'The shaft stops at fixed floors, about 20, 45 and 80 m down. On a floor you drag tunnels like roads and mark rooms like zones. Builders dig them over time. The rock goes up the shaft.'],
          ['What you find', 'Rich ilmenite layers. Old soil trapped between lava flows, holding gas from the solar wind. Natural voids that become free rooms. Lumps of metal from old impacts. Plenty of plain rock.'],
          ['Costs and risks', 'Power down the shaft, parts for drill heads, metal for lining, oxygen for rooms people use. A wide room with no pillar can drop its roof. Breaking into a void loses air unless a bulkhead is shut. Small moonquakes. The shaft takes one load at a time.'],
          ['What you get for it', 'Flare shelter for the rooms below, as the lava tube has today. Arrays and launch gear stay on top. No micrometeorite damage. Steady temperature. Room when the surface is full. No new pit, though the dug rock still has to go somewhere: onto a heap on top, or back into the old pit.'],
          ['How you see and control it', 'Buttons, or the [ and ] keys, switch between the surface and each floor. Same camera angle. A side strip shows how deep you are. Rock stays dark until you survey it or dig near it.'],
          ['Living there', 'Homes, farm vault, data hall, workshop, store and a sealed refuge are rooms you fit with buildings you already know. Lamps replace the sun.'],
          ['What it adds', 'The tunnels and sub-surface base you asked for.'],
          ['Cost to build', 'Very large: about 18–30 pull requests, over three stages. This is the least certain size in my recommendation.'],
          ['Main risk', 'Size. It is a second building game under the first. Build one floor, play it, then decide on more.'],
        ],
        five: FIVE('A new underground block with its own version flag. Old saves load with nothing dug.', 'Many new ones. Surface tests should keep passing; the phone layout and building art tests are the likely exceptions. Rooms are kept in their own list, and a new test checks that a room leaves the surface alone.', 'Counted depth and rooms only. Never drawn.', 'One floor at a time, tapped like roads. More buttons to fit.', 'Only one floor is drawn, as repeated blocks.'),
      },
      {
        id: 'U2', name: 'The Cut',
        figs: [{ img: 'u2', kind: 'MOCK-UP', cap: 'The Cut: the ground seen from the side. A passage is being extended, and a button deepens the shaft.' }],
        rows: [
          ['How you dig', 'Deepen the shaft, then lengthen passages left and right. Rooms are slots on a passage.'],
          ['What you find', 'Layers you can see: loose ground, basalt, ore flows, old soil, voids.'],
          ['Costs and risks', 'Power, lining and air. Fewer risks: a passage has a safe length.'],
          ['How you see and control it', 'A second view, side on. Click a slot to build. This reopens the fixed isometric camera.'],
          ['Living there', 'A row of rooms, one building in each.'],
          ['What it adds', 'The clearest picture of depth there is.'],
          ['Cost to build', 'Medium to large: 8–12 pull requests.'],
          ['Main risk', 'It feels like a menu of slots, not like digging. It does not give you real excavation.'],
        ],
        five: FIVE('A small new block.', 'New view tests.', 'Easy: a count.', 'The best of the four.', 'Cheap.'),
      },
      {
        id: 'U3', name: 'Hidden Hollows',
        figs: [{ img: 'u3', kind: 'MOCK-UP', cap: 'Hidden Hollows: natural chambers and a lava tube at marked depths under your site. You buy straight tunnels between them.' }],
        rows: [
          ['How you dig', 'Surveys find tubes, chambers and ore under your site. You buy straight tunnels between them and fit rooms inside.'],
          ['What you find', 'Chambers, a tube, pockets of ore, and echoes not yet surveyed. Different for each map.'],
          ['Costs and risks', 'Tunnels cost metal and power by the metre. A chamber can turn out cracked and need lining first.'],
          ['How you see and control it', 'A see-through view of the ground, drawn in survey lines.'],
          ['Living there', 'Each chamber holds a set of rooms: homes, farm or data.'],
          ['What it adds', 'Discovery. It builds on the surveys the game already has.'],
          ['Cost to build', 'Medium to large: 8–12 pull requests.'],
          ['Main risk', 'Little to design yourself. Sites may start to feel the same.'],
        ],
        five: FIVE('The seed plus what you have found and built.', 'New tests.', 'Easiest: a list of links.', 'Good.', 'Cheap.'),
      },
      {
        id: 'U4', name: 'Free Dig',
        figs: [{ img: 'u4', kind: 'MOCK-UP', cap: 'Free Dig: any block, any direction, with one corner cut away. A 24-block dig is being marked out beside the farm.' }],
        rows: [
          ['How you dig', 'Any block, any direction, in full 3D.'],
          ['What you find', 'Anything, anywhere.'],
          ['Costs and risks', 'Needs real rules for supports, collapse and air.'],
          ['How you see and control it', 'You would slice the block open to look inside (the picture shows one corner cut away). The camera needs new controls, which reopens the fixed camera.'],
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
    pick: 'Depth techs in the eight eras, with a few that open when you find something.',
    options: [
      {
        id: 'P1', name: 'Depth techs in the eight eras', rec: true, diagram: 'eras',
        rows: [
          ['How it plays', 'About 12 new techs from era 3 to era 8, placed in the rows the tech pages already have. Era gates stay as they are.'],
          ['Colony and Automation', 'Each pick gains an underground side. Colony builds crew vaults that lift morale. Automation builds airless machine halls that cost less.'],
          ['What it adds', 'The underground arrives in mid-game, while choices still matter.'],
          ['Cost to build', 'Small to medium: 2–4 pull requests.'],
          ['Main risk', 'Cheap new techs would open eras faster. Price them at the middle cost of their era.'],
        ],
        five: FIVE('New techs simply appear in old saves.', 'Three tests expect exactly 168 techs. Each tech needs a benefit, a drawback and a visual line; most that change a building also need a model part. No new row fits: the era 6 and 7 pages already have the most the tests allow.', 'They research unlisted techs too, after their lists. They must be told to skip underground ones they cannot use.', 'Longer tech pages.', 'No change.'),
      },
      {
        id: 'P2', name: 'A depth gauge: a second ladder', diagram: 'gauge',
        rows: [
          ['How it plays', 'Each floor opens when you have dug far enough and researched its key tech. Deep techs show only once you are deep.'],
          ['Colony and Automation', 'No change. Depth is earned by digging, not picked.'],
          ['What it adds', 'Digging itself moves you forward.'],
          ['Cost to build', 'Small to medium: 3–5 pull requests.'],
          ['Main risk', 'Two ladders to balance, and waiting while drills run.'],
        ],
        five: FIVE('New gauge values.', 'Era gate and tech page tests.', 'They must fill the gauge too.', 'One more meter on screen.', 'No change.'),
      },
      {
        id: 'P3', name: 'Finds open cards', diagram: 'finds',
        rows: [
          ['How it plays', 'What lies under your site decides which deep techs appear. The game already does this in a small way: three hidden breakthroughs appear only after a survey, and 53 insights give discounts for deeds.'],
          ['Colony and Automation', 'A find opens its card for both.'],
          ['What it adds', 'Each site plays differently. A reason to tunnel sideways.'],
          ['Cost to build', 'Small: 1–2 pull requests on top of P1. Used on its own, in place of P1: 2–4.'],
          ['Main risk', 'Bad luck feels unfair. Guarantee one good find on each floor.'],
        ],
        five: FIVE('A list of what you found.', 'Copy the breakthrough tests.', 'Finds come from the seed; they choose by rule.', 'No change.', 'No change.'),
      },
      {
        id: 'P4', name: 'The Deep: a second act', diagram: 'act2',
        rows: [
          ['How it plays', 'The eight eras stay. After First Light a new act opens underground: a deep city, a buried mass driver, long goals.'],
          ['Colony and Automation', 'The second act can follow your pick: a crew city for Colony, a machine deep for Automation.'],
          ['What it adds', 'Something to do after winning. The roadmap already says play after victory is shallow.'],
          ['Cost to build', 'Medium: about 4–8 pull requests, on top of the underground itself.'],
          ['Main risk', 'Many players stop at First Light and never see the underground.'],
        ],
        five: FIVE('New act state.', 'Victory and era tests.', 'Decide whether the race ends before or during the act.', 'No change.', 'Late bases get bigger, just when running the rivals already slows the game most.'),
      },
    ],
  },
  {
    id: 'rivals', n: 4, title: 'Competing with other factions',
    intro: 'Today two rivals run the full game off screen at the other two sites. You see a Race panel, map claims and news. Contact is light: one-owner claims, shared solar flares, a shared finish line, and one Commons tech that earns data when a rival has a disaster. The race closes when the three programs reach 70 launches between them, and most launches wins. You ruled out trade, pacts and sabotage. The three home sites are 80–104° apart on the Moon, more than 2,000 km, so tunnels can never meet.',
    pick: 'The depth race first. Deep claims after it. Both keep rivals at a distance.',
    options: [
      {
        id: 'C1', name: 'Depth race (light)', rec: true, diagram: 'race',
        rows: [
          ['How it plays', 'Public firsts: first shaft, first second floor, first underground crew or data hall, first deep find. Each gives a small one-time bonus. The Race panel shows how deep each rival is.'],
          ['Rivals underground', 'They dig on paper. Depth and rooms advance from their real stocks and power. Nothing is drawn.'],
          ['What it adds', 'A race inside the race, from mid-game.'],
          ['Cost to build', 'Small: 2–3 pull requests.'],
          ['Main risk', 'Bonuses tip a balance that already leans: in 36 simulated games the Foundry took 47% and the Commons 17%. Scoring firsts in the final verdict would reopen “most launches wins”.'],
        ],
        five: FIVE('Each rival’s depth and a list of firsts.', 'Rival repeatability, save size and the 3 ms per step limit.', 'One new rule for how they dig.', 'One more column.', 'Near zero if only counted.'),
      },
      {
        id: 'C2', name: 'Deep claims (medium)', rec: true, diagram: 'moon',
        rows: [
          ['How it plays', 'The Moon map has four buried prospects. Today you can claim two: Shoemaker ice and the SPA mass. Lamont and the Procellarum tubes only pay data. Give those two something to dig up, then make all four prizes. A base with floor 1 can survey and work one. That takes a claim slot, and until era 6 you have only one. One owner each. The map shows how close each rival is.'],
          ['Rivals underground', 'They dig floor 1. A new rule must keep one claim slot free for a prize, or they fill their slots with nearer sites.'],
          ['What it adds', 'Something worth racing for, fed by underground play, with no contact.'],
          ['Cost to build', 'Medium: 4–6 pull requests.'],
          ['Main risk', 'It can come late. Today surveying these needs era 7 research. In one test run only one rival got it before the race closed, and claimed none of the four. So having floor 1, around era 4, must be enough to survey them.'],
        ],
        five: FIVE('Claims are already saved.', 'Claim, survey and rival tests.', 'A new claim rule and a prize slot.', 'Map screen only.', 'No change.'),
      },
      {
        id: 'C3', name: 'Contracts from Earth (small to medium)', diagram: 'contract',
        rows: [
          ['How it plays', 'Earth posts timed orders to all three programs. The first to deliver takes the prize.'],
          ['Rivals underground', 'Same orders. Some ask for underground things, such as a working data hall on floor 2.'],
          ['What it adds', 'Pressure, and a reason to change plans.'],
          ['Cost to build', 'Small to medium: 2–4 pull requests.'],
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
          ['Main risk', 'Speed and scope. It reopens a settled point: sharing is trade, which you ruled out. It also needs rivals on real ground, which the factions plan did not cover.'],
        ],
        five: FIVE('A second base with its own ground.', 'Rival, placement, traffic and budget tests.', 'Must place, travel and be drawn for real.', 'Much more to draw.', 'The heaviest of the rival options.'),
      },
    ],
  },
];

export const combos = {
  head: ['Combination', 'Look', 'Underground', 'Progression', 'Rivals', 'Size'],
  rows: [
    ['A · Recommended', 'Rich Cel', 'Deep Levels', 'Depth techs + finds', 'Depth race, then deep claims', '31–53 PRs'],
    ['B · Lean, kind to phones', 'Rich Cel, step one only', 'Hidden Hollows', 'Finds open cards', 'Race for underground firsts', '13–22 PRs'],
    ['C · Bold', 'Tabletop Diorama', 'Deep Levels', 'Second act', 'Neighbour on your map', '51–83 PRs'],
  ],
  why: [
    ['A', 'Keeps the look you chose, gives real tunnels, and keeps rivals cheap.'],
    ['B', 'Under half the work. You give up digging your own tunnels. The race scores the first shaft, tunnel, crew or data hall, and find.'],
    ['C', 'The biggest change. It reopens several September choices and risks speed on phones. Digging would open before First Light, so the neighbour has something to dig for; the second act then adds the deep city.'],
  ],
};

export const stages = {
  intro: 'This is the order for combination A. Each stage ends with a game you can play.',
  head: ['Stage', 'What you get', 'Size'],
  rows: [
    ['1 · Ground and depth', 'Craters, grain and darker pit floors. Same game, better looking.', '1–3 PRs'],
    ['2 · Shadows (only if you say yes)', 'Sun shadows, with a setting to turn them off. Draw limits raised.', '3–5 PRs'],
    ['3 · Shaft and floor 1', 'One new research opens a shaft head on a pit floor (at the pole, also beside a 4 m pit). Tunnels, a shelter habitat and a data hall, saved. Those rooms are safe from flares. Rivals ignore it all.', '9–13 PRs'],
    ['4 · Life underground', 'Finds, roof and air risks, farm vault, workshop, refuge.', '5–8 PRs'],
    ['5 · Depth techs', 'The depth techs, the two Colony and Automation sides, cards opened by finds. Balance pass.', '3–6 PRs'],
    ['6 · Deeper and contested', 'Floors 2 and 3. The depth race with rivals.', '6–12 PRs'],
    ['7 · Deep claims', 'Buried prizes on the Moon map. Full balance pass.', '4–6 PRs'],
  ],
  notes: [
    'A pull request (PR) is one reviewed batch of changes. Small is 1–3, medium 4–8, large 9–15, very large 16 or more.',
    'For scale: the factions work was 17 pull requests (#75–#91), merged in about 17 hours on September 30 and October 1, with several agents at once. At that pace, A is about 1.5 to 2.5 days non-stop. Underground steps depend on each other, so fewer can be built side by side; allow more. Your time to play each stage is extra.',
    'A full test run takes about 1.1 hours, or about 3 on a busy machine.',
    'Stop after any stage. Play stage 3 to test the controls. Decide whether to go on after stage 4, when floor 1 has finds and risks.',
  ],
};

export const about = {
  pictures: [
    'REAL means a screenshot of today’s game (main, commit 090697b, map seed 42).',
    'MOCK-UP means it is not in the game. The graphics mock-ups redraw the real scene with new materials. The underground mock-ups are new scenes that use the game’s own building models.',
    'SKETCH means an idea drawing.',
    'Depths, costs and names inside the pictures are placeholders.',
    'Nothing here has been built, speed-tested on a real design, or tried on a phone. The phone pass is paused today.',
    'The shaft waiting times and the shadow draw counts were measured with throwaway scripts on today’s code.',
    'Sizes are judgement from the code and the project’s history, not a measured plan.',
    'Separate reviewers checked the facts, sizes and pictures, and the page was fixed to match.',
  ],
  noticed: [
    'Seen while reading the code, not run and not changed:',
    'A hacked outpost is removed without freeing its map claim (src/core/hazards.ts, near line 1586).',
    'A rival that loses its crew keeps its claims.',
    'docs/17 says ice and mature soil get no bedrock bonus; the code does not appear to check.',
    'Some older notes in docs/20 still say the race closes at 100 combined launches. The game uses 70.',
  ],
};
