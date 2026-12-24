// Words and tables for round two (build2.mjs renders them). "TBD" marks a number not yet filled in.
const p = (text) => ({ type: 'p', text });
const pick = (text) => ({ type: 'pick', text });
const h3 = (text) => ({ type: 'h3', text });
const list = (...items) => ({ type: 'list', items });
const table = (head, rows, note) => ({ type: 'table', head, rows, note });
const figs = (...f) => ({ type: 'figs', figs: f });
const real = (img, cap) => ({ img, cap, kind: 'REAL' });
const mock = (img, cap) => ({ img, cap, kind: 'MOCK-UP' });
const chart = (img, cap) => ({ img, cap, kind: 'CHART' });

const look = {
  id: 'look', short: 'Look', title: 'Settled: Rich Cel, with sun shadows',
  blocks: [
    p('**You chose Rich Cel (December 23), with real sun shadows, desktop first.** The shadows are cheap on this PC, about 1 ms a frame or less. These are the numbers that were on the table.'),
    table(['Drawn like this', 'Milliseconds a frame (2400 × 1350)', 'At 4K'], [
      ['Today’s game', '0.5', '0.9'],
      ['**Rich Cel with sun shadows**', '2.3', '5.1'],
      ['Hard Vacuum Lite', '3.6', '8.3'],
      ['Hard Vacuum, full', '7.5', '19.2'],
    ], 'Smaller is faster; 60 frames a second allows 16.7. Three runs on this PC only (an RTX 2070 Super). No phone was measured. Without a graphics chip every look is slow, today’s included, and the new ones are 3 to 7 times slower still, so the game would keep today’s drawing as the fallback.'),
    figs(mock('look-compare', 'The same base and camera. Top left is today’s game; the other three are mock-ups.')),
    list(
      '**Shadows of moving rovers** are not built. A rover’s shadow would need a simple blob under it.',
      '**Phone:** set aside while the desktop version comes first. The speed test is still in the repo for later.',
    ),
  ],
};

const screen = {
  id: 'screen', short: 'The screen', title: 'The top-left corner, and when resources arrive',
  blocks: [
    p('You were right: it is not clear. These are the faults I found.'),
    list(
      '**Names do not show until you ask.** A click or tap on a box already opens a panel with its name, and for a resource who makes and uses it. The boxes themselves carry no names.',
      '**The power box misleads.** It reads “+142 /257 kW” when you are **115 kW short**. It looks like a surplus.',
      '**Warnings miss things.** A box can look normal while a farm is about to stop for lack of water. In the pictured base the farm would stop in about 1:15 and the water would be gone in about 6:15 (worked out, not watched). The run-out warning counts only what the crew drink. A warning should give both times.',
      '**On a phone held sideways** most boxes are off the screen: 2 of 13 show fully at the start, none of 16 late on.',
      '**Elsewhere:** the weather box is symbols only, the launch line is jargon and wraps to three lines, “Map expanded — T4 subsurface” means little, and the “+6 more” alerts line is very faint. I would fix these with the names and warnings.',
    ),
    figs(
      real('ui-today', 'Today’s screen, in a test base filled by test shortcuts so every resource shows (the clock still says Day 1, Era 2).'),
      mock('ui-mock', 'Names, four groups, change per minute, and a plain “out in” warning. Its “Water out in 2:43” is wrong: see the warnings note above.'),
    ),
    figs(
      mock('ui-card', 'Tap a resource: who makes it and who uses it (today’s panel shows both) and what needs it (new).'),
      mock('ui-phone-bar', 'A phone: the swarm, up to two warnings, metals or power in the spare places, and “All” for the rest.'),
      mock('ui-phone-all', 'The same phone with “All” open.'),
    ),
    p('**Size:** the full panel is 5–6 pull requests (PRs, reviewed batches of changes). Names and honest warnings alone are 1–2. The open panel covers more of the screen than today’s boxes (8% against 3% on a desktop) and folds to less (2%).'),
    h3('Too many resources, or bad timing?'),
    p('Partly as you thought: it is timing more than the number of resources. A scripted player played 19 games on the real game code, each only as far as the first launch; 8 got there. **The thing you wait for most is research data**: in the three charted games, queued research was waiting for data, or the labs were off or dark, for 85–91% of the time. That mostly shows something was always queued. The better sign is the test below: faster research data shortens a game, and unlocking a resource earlier barely does. No result argued for removing a resource.'),
    figs(chart('timing', 'When each resource can be made, when it is first asked for, and where it runs short. Three games. The data bar also counts time the labs were off or dark.')),
    table(['Change', 'What it does', 'Tried?'], [
      ['Labs and data centres make data 1.5× faster', 'The 4 games that finished both ways reached first launch 25–45 minutes sooner (of 3½–4 hours), one run each', 'Yes'],
      ['Parts can be made from landing', 'Ends an early stall. Three robot games got up to 6 minutes shorter and one that had not finished now did. The crewed pole game no longer launched within 4 hours', 'Yes'],
      ['Show a resource only once it matters', 'A robot game would show 6 resources at the start instead of 10, research data included', 'No'],
      ['Say “research is waiting for data”', 'Names the real wait, with the time to the next unlock', 'No'],
    ]),
    p('**One fault in today’s game: a south pole crew can run out of oxygen.** The first smelter comes with one digger and then makes only 41 to 53% of what seven people breathe, so the starting tank is empty after 23 to 29 minutes at normal speed. A second digger gets it most of the way (68 to 86%), so the tank still runs down, more slowly. Molten Regolith Electrolysis fixes it; but it is an Era 2 research, and Era 2 opened after about 35 minutes in the scripted games, when the tank is already empty. A second smelter was enough on two of three maps. So the fix in step 2 has to carry the crew until that research is done, and keep up as the crew grows. In the earlier scripted games two of the three south pole crews died for lack of oxygen (not re-checked; one of the two had recovered and ran out later, as its crew grew). The figures above come from three maps with power, food and water topped up; the script and results are saved in the repo with this page.'),
    pick('do the names and warnings first, then the new panel, then faster labs and earlier parts. Keep all the resources.'),
  ],
};

const under = {
  id: 'under', short: 'Underground', title: 'Underground: dig any shape',
  blocks: [
    p('A floor is a grid of 4 m squares, like the surface. You draw tunnels and rooms square by square: long galleries, big halls, any shape. One floor shows at a time. Floors 1 to 4 can reach anywhere under your 1 km map; the two deepest could run to about 3 km.'),
    figs(mock('floor-plan', 'One floor, drawn freely: two shafts, long galleries, rooms, a junction room and finds.')),
    h3('How far down'),
    table(['Floor', 'Depth', 'What you gain', 'What gets harder', 'How you beat it'], [
      ['1 · The Basement', '30 m', 'Shelter from flares, steady warmth, room to sprawl', 'Air and power must come down the shaft', 'Junction rooms'],
      ['2 · The Cold Cellar', '60 m', 'Old buried soil holding water and oxygen; rich ore', 'Roofs need pillars; rockfalls', 'Rock bolting'],
      ['3 · The Lava Rooms', '120 m', 'Natural caves: big rooms for free', 'Caves leak air; long hauls', 'Bulkheads, conveyors, a second shaft'],
      ['4 · Deep Rock', '250 m', 'Huge halls; metal lumps from old impacts', 'Slow lift; moonquakes', 'Smelting below, quake warnings'],
      ['5 · The Hollowing', '500 m', 'Whole blocks stripped to feed the swarm', 'Heat cannot escape; power hunger', 'Heat loops, gravity battery, reactors'],
      ['6 · Core Business', '1,000 m', 'A launch gun down the shaft: the biggest launches', 'All of the above, and rescue is far', 'Many junctions and two shafts'],
    ], 'All names, depths and numbers are placeholders. My first page put floor 1 at 20 m. That was wrong: a pit can reach 21 m, so floor 1 starts at 30 m.'),
    p('**Distance is the strategy.** Ore has to travel to a shaft, so far digs are slow: at 100 m an excavator brings in two thirds as much each minute as beside the shaft, at 200 m half, at 400 m under a third. Nothing is lost; the trips are longer. A junction room gives air, power and refuge for 160 m of tunnel. You beat distance with more junctions, a second shaft, conveyors, or a smelter underground.'),
    h3('A shaft anywhere'),
    p('The shaft head is a normal 8 × 8 m building. No pit is needed. It follows the usual building rules, plus these:'),
    list(
      'A clear 4 m strip all round. A road only on the door side.',
      'Pits keep 24 m away. Other shafts 40 m. The Lander, the propellant plant and the mass driver keep their distance.',
      'Right under the shaft there is only a small lift station (12 × 12 m).',
      'You cannot demolish a shaft while it is the only way to a floor you dug.',
    ),
    h3('Depth techs, two in every era'),
    table(['Era', 'First', 'Second'], [
      ['1 First Landing', 'Core Drilling: see what lies under a spot', 'Ground Sounding: drones map floor 1'],
      ['2 Early Construction', 'Shaft Sinking: opens floor 1', 'Junction Rooms: air and power below'],
      ['3 Robotic Fabrication', 'Rock Bolting: wider rooms, floor 2', 'Belt Galleries: cheaper hauling'],
      ['4 Chip Fabrication', 'Bulkhead Doors ◆', 'Underground Smelting ◆'],
      ['5 Lunar Compute', 'Deep Lifts: floors 3 and 4', 'Lamp Farms ◆'],
      ['6 Human Habitation', 'Seismic Arrays ◆', 'Cavern Halls ◆'],
      ['7 Swarm Industry', 'Gravity Battery: floor 5', 'Coilgun Shaft ◆: floor 6'],
      ['8 Dyson Swarm', 'Moon Peeling: strip whole floors', 'Core Tap: the floor 6 bonus'],
    ], '◆ = a card that stays hidden until a find underground or a survey above opens it. A spy can also copy it from a rival who has it. The game already hides a tech until a discovery adds it, so this part is cheap. I would pay for these techs mostly with goods and finds, not research data, so eras do not get longer.'),
  ],
};

const dig = {
  id: 'dig', short: 'Digging styles', title: 'Three ways to take the Moon apart',
  blocks: [
    p('Everyone starts with today’s open pits. At Era 3 you choose how you dig. Rivals keep their habit: the Foundry only strips and never tunnels, the Commons tunnel, the Vanguard takes the best bits.'),
    table(['', 'Big Bite (strip mine)', 'Burrow (tunnels)', 'Cream Skimmers (small rich pits)'], [
      ['Looks like', 'Wide terraced bowls side by side, one giant digger', 'Shaft heads and barely a mark', 'Neat little pits and survey flags'],
      ['Good at', 'Bulk rock; holds the most ground', 'Richer the deeper you go; shelter; steady power', 'First to good ore, first claims, first launch'],
      ['Bad at', 'Eats its own land; crews hate the view; raids take most', 'Slow and costly to start; holds little ground', 'Runs out; holds its land weakly; weak late'],
      ['Feeds swarm share by', 'More launches, and ground held', 'Bigger launches: depth and a steady grid', 'Bigger launches: technology'],
    ]),
    figs(
      mock('strip-base', 'Big Bite beside your base. The pits were dug by the game itself; the giant digger and tall heaps are added.'),
      mock('globe-strip', 'The same style seen from space, on a painted globe: strip scars drawn far larger than life.'),
    ),
    p('**A warning from the numbers.** In the 36 simulated games run when factions were added (about September 30), the Foundry won 47%, the Vanguard 36%, the Commons 17%. Giving the leader the bulk style and the weakest a slow start could widen that. The balance games must be run again.'),
    p('**The catch:** you asked for a faction that never tunnels, and that is the Foundry. But the Foundry is the faction selected to start with. If you keep it, your rivals are the Vanguard and the Commons. No rival only strips, and you still choose your own style, so the never-tunnelling faction is gone from that game.'),
    pick('three styles. For you I would make the Era 3 choice a **habit** (a bonus and a cost), not a lock: after choosing Big Bite you can still sink a shaft, without the Burrow bonuses, and a pit never digs over a tunnel. A stricter version, where Big Bite gets no underground at all, is easier to balance but closes off the underground you asked for. Build Big Bite first of the three (step 8): it needs no underground.'),
  ],
};

const moon = {
  id: 'moon', short: 'The Moon', title: 'The Moon: who holds what, and a real globe',
  blocks: [
    p('The map becomes a board of 32 areas in faction colours. A **beacon** (a cheap marker, one per area for each faction) counts 1 point in an area, an **outpost** 3. If you are in an area and also have something in two areas next to it, add 1. Most points holds it. A tie pays nobody. Your home area is always yours. Each area you hold pays a little and makes your launches bigger.'),
    p('**What that means for what you hold.** Say you hold an area with one beacon and no neighbour point. One rival beacon there ties it, so it stops paying; if they also have the neighbour point, they take it. A beacon cannot touch an area where you have an outpost, unless the rival has an outpost there too. So out-building mostly threatens areas you hold by beacon, not your outposts.'),
    figs(mock('map-mock', 'The new Moon map, with made-up game state on day 28: near side, far side and south pole, share of the swarm on top.')),
    figs(
      real('map-today', 'Today’s map: a flat diagram. Faction colour shows on claimed places, plus a faint patch showing how far each rival can reach. It shows no territory.'),
      mock('globe-near', 'A globe painted by code from 68 real seas and craters, with faction colours.'),
    ),
    p('**The globe is its own view,** a tab beside the map. It turns and zooms. It does not zoom down into your base: at full view one desktop pixel is about 4 km, so your 1 km building site is a quarter of a pixel. Places and bases are pins, and strip mines are drawn oversized and marked so. Digs show as scars on its face, not as notches in its outline.'),
    p('**The Moon is painted by code**, so nothing needs downloading. If it does not look right to you, NASA’s free maps (about 0.1 to 0.5 MB, with credit) could replace it; I would ask you first.'),
    p('**Your call (choice 8).** You asked for a real globe. Above, I made it a later, extra tab and kept the flat map as the board without asking you. My pick is still the tab first; say if the globe should be the board. Either way the whole Moon shows from the start, with place details hidden until surveyed. With the flat map as the board: about 9 PRs for areas and beacons, 3–4 for a first globe.'),
  ],
};

const share = {
  id: 'share', short: 'Swarm share', title: 'How the race for the swarm is won',
  blocks: [
    p('Today every launch is the same size, so only the number of launches counts. I propose that **a launch has a size** (the screen calls a launch a volley), shown on one line: “Your launch: 144 collectors (tech +10, ground +14, grid +20)”. The race still ends after 70 launches in all; whoever has put up the most collectors wins. As today, a very close finish (within 5% of all collectors) counts as a shared swarm.'),
    table(['Part of a launch', 'Collectors', 'Most'], [
      ['A plain launch', '100', ''],
      ['Technology: each swarm research (the floor 6 launch gun is one)', '+5', '+30'],
      ['Ground: each Moon area you hold', '+2', '+28'],
      ['Steady grid: no brownout in the last lunar day (12 minutes at normal speed)', '+20', '+20'],
      ['Depth: each floor you mine, floors 2 to 5', '+5', '+20'],
      ['Politics', 'later', ''],
    ], 'Placeholders, not balance tested. A brake: while you hold more than 45% of the swarm, your bonuses count half (“crowded orbit”).'),
  ],
};

const taking = {
  id: 'taking', short: 'Taking', title: 'Taking: spies, theft and land, and no damage',
  blocks: [
    p('One rule covers every kind, so you learn it once: **look, pay, wait, the target is warned, the target answers or lets it happen.** No taking comes without a warning. The game pauses on it. Winning land by out-building (section 5) is not a taking: it brings no warning, only a line in the message feed. So the Off switch and the once-a-lunar-day limit below do not cover it either.'),
    table(['Taking', 'What moves', 'Opens'], [
      ['Look (spy)', 'Nothing. You see their stock, research and land for one lunar day', 'Era 3'],
      ['Copy a tech', 'They keep it. The tech opens for you, with half its research data already paid', 'Era 4'],
      ['Skim a stockpile', 'Up to 60 metal or silicon, or a few chips or foils', 'Era 4'],
      ['Reroute a launch', 'Half of their next launch counts for you instead', 'After your first launch'],
      ['Move in', 'A weakly held area changes colour; a neglected outpost changes owner', 'Era 4, with beacons'],
      ['Raid', 'Their-colour rovers drive in, load up at your yard and leave: at most 120 metal, 120 silicon, 8 chips, 5 foils. You can watch', 'Era 5'],
    ], 'Water, oxygen, food, stored power, crew, spare parts, buildings and your home area can never be taken.'),
    figs(mock('taking-card', 'The warning. Here you play the Vanguard and the Foundry is a rival: what they want, the clock, and your answers.')),
    p('**Your answers.** A free one: pause one thing for four minutes (building against a theft or raid, research against a copy, launching against a reroute, survey flights against a land grab). A paid one: 5 chips to change the locks, which stops it.'),
    p('**So it stays a side game:** each side may try one taking a lunar day (12 minutes at normal speed), and you lose at most once a lunar day. The first time a rival tries each kind, nothing is taken. A menu switch sets rival taking to Off, Few or Normal. Rivals follow the same steps and pay from real stock. Against you there are no dice; when you take from a rival, a dice roll decides whether they were watching. If they were, they answer just as you would. The screen shows your chance of slipping past (about 50 to 70 in 100) before you pay.'),
    pick('start with Look and Skim, both ways (3–4 PRs), and see whether warnings are fun or a nag. For goods and launches the free answer should **halve** the loss; for land and tech it stops it; the paid one stops anything. (The other option: the free answer stops everything and only costs you time. Today’s hazards work that way, so halving is stricter than you are used to.) All of it is 10–15 PRs.'),
    p('**5 chips is cheap once you have a Chip Fab** (Era 4): one makes 36 a lunar day before upgrades, so 5 is under two minutes of its work. Paying would then beat halving for raids and large skims. Before that chips are scarce, and against a skim of a few chips halving costs less. If halving should matter all game, the price has to grow with the size of the taking.'),
    p('**This reverses a rule you set on September 30:** rivalry indirect only, with no trade, pacts or sabotage. Theft and rerouting a launch are sabotage. There is still no combat, trade or damage.'),
  ],
};

const order = {
  id: 'order', short: 'Build order', title: 'Build order: a playable game after every step',
  blocks: [
    table(['Step', 'What you get', 'Size (PRs)'], [
      ['1 · Ground and depth (first part done)', 'Darker pit floors now; craters and ground grain next', '1–3'],
      ['2 · Screen and pacing', 'Names and honest warnings, the new panel, faster labs, earlier parts, the pole’s oxygen', '6–8'],
      ['3 · Sun shadows', 'Real sun shadows in Rich Cel, with a setting to turn them off', '3–5'],
      ['4 · Shaft and floor 1', 'Free tunnels and rooms, junctions, hauling, saved', '10–14'],
      ['5 · Floors 2 and 3', 'Finds, roof and air risks, the depth techs', '15–23'],
      ['6 · The Moon as a board', 'Areas, beacons, faction colours', 'about 9'],
      ['7 · Race and first taking', 'Launch sizes, Look and Skim', '8–12'],
      ['8 · Digging styles', 'Big Bite first, then the other two', '11–19'],
      ['9 · Globe', 'The real Moon, turning, with scars', '5–6'],
      ['10 · More taking', 'Copy, reroute, move in, raids', '7–11'],
      ['11 · Deeper', 'Floors 4–6 and the depth race', '6–9'],
    ], 'About 80–120 PRs in all, against 31–53 on my first page: you have asked for much more. At the pace of the factions work (17 PRs in 17 hours with several agents), that is roughly three and a half to five days of non-stop building, probably more, plus your time to play. You can stop after any step. A deeper tech or bonus shows up only when its floor exists. Sizes are my judgement, not a measured plan.'),
    h3('Stage 1 so far'),
    p('Pit floors and lower steps are now darker, so a pit reads as going down. It is saved on your PC only, in a separate branch (**stage1/ground-and-depth**); nothing is published.'),
    figs(real('stage1', 'Left: the game today. Right: the new branch, not yet in the game. Screen buttons hidden. A deep pit at the south pole above, a shallow one on the mare below.')),
  ],
};

export const page = {
  title: 'Moonshots: going deeper, round two',
  status: 'December 23, updated after you chose the look. Options and pictures. A picture marked **REAL** is a screenshot of the running game. A **MOCK-UP** is not in the game: its new features and their numbers are made up (frame times printed on a picture are measured). Click or tap a picture to see it bigger.',
  said: [
    '**Look: settled.** Rich Cel with real sun shadows. Desktop first; phone work can wait.',
    '**Resources:** more a timing problem than too many; keep them all. The top-left corner does need names and warnings.',
    '**Everything here can be built:** about 80–120 pull requests (batches of changes) in all, with a playable game after each step.',
    '**Stage 1** (ground and depth): the first part is done, on your PC only: deeper pit floors are now darker. It is not in the game you play yet. Craters and ground grain are next.',
  ],
  choicesNote: '**Only 7 needs an answer now.** 1 is decided. 2 to 6 and 8 can wait until you have played the earlier steps.',
  choices: [
    { q: 'Which look?', done: 'Rich Cel with sun shadows, desktop first.', at: 'look' },
    { q: 'How deep at first?', pick: 'plan six floors, build three first.', at: 'under' },
    { q: 'If you choose strip mining, may you still dig tunnels?', pick: 'yes. Your style gives a bonus and a cost; any style can sink a shaft. One catch: if you keep the Foundry, which is selected to start with, the faction that never tunnels is gone from that game.', at: 'dig' },
    { q: 'Should holding Moon areas make your launches bigger?', pick: 'yes, so the map helps decide the race. (No: areas only pay resources.)', at: 'moon' },
    { q: 'May a rival win your Moon area just by out-building you, with no warning?', pick: 'yes, with a line in the message feed. But the Off switch for rival taking and its once-a-lunar-day limit (12 minutes) would not cover it, and one rival beacon can stop the pay of an area you hold by beacon. Today no rival can take a claim from you, so this stretches your September “indirect only” rule. (No: your areas change hands only after a warning.)', at: 'taking' },
    { q: 'How hard may rivals take from you?', pick: 'the free answer halves lost goods and launches and stops the rest; 5 chips stops anything. Note that 5 chips is cheap once you have a Chip Fab, so against raids and big skims paying would beat halving. This reverses your September rule (no sabotage).', at: 'taking' },
    { q: 'What comes after stage 1?', pick: 'the screen and pacing fixes, then sun shadows, then the underground.', at: 'order' },
    { q: 'Is the globe the board you play on, or a view beside the flat map?', pick: 'a view beside the flat map at first. You asked for a real globe, so say if it should be the board.', at: 'moon' },
  ],
  sections: [look, screen, under, dig, moon, share, taking, order],
  footer: 'Mock-ups are drawn over the running game or painted by code; their buttons do nothing. Timing figures come from a scripted player, not a person. Nothing was tried on a real phone. No game code is changed by this page.',
};
