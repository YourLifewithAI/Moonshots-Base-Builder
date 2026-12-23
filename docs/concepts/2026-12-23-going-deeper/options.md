# Going deeper: options for Moonshots

December 23, 2026. Options only. Nothing here is built. No game code changed. The pictures are in [index.html](index.html) (open it by double-click).

## What I recommend

- **Look:** Rich Cel: today’s style with richer ground and depth. Add sun shadows only if you still want them after step one.
- **Underground:** Deep Levels: dig a pit to its floor, stand a shaft head there, then dig tunnels and rooms below.
- **Progression:** Depth techs inside the eight eras. Some open only when you find the thing.
- **Rivals:** A depth race first, buried prizes later. Rivals stay at a distance.
- **Build:** Seven stages, each one playable. About 31–53 pull requests.

## Choices for you

1. **May the sun cast real shadows?** This reopens September’s choice of soft blob shadows and no shadow map. It also draws more than today’s limits allow. *My pick: Not yet. Build step one, look at it, then decide.*
2. **Which way underground?** Deep Levels, The Cut, Sounded Hollows or Free Dig. *My pick: Deep Levels.*
3. **Where can a shaft start?** On a finished pit floor (a long wait at the south pole), beside a pit 4 m deep, or anywhere. *My pick: On a pit floor, as you pictured it. At the south pole, let it stand beside a 4 m pit.*
4. **Where does depth sit in progression?** Inside the eight eras, or a second act after First Light. *My pick: Inside the eight eras.*
5. **How close do rivals get?** Keep them at a distance, or put a neighbour on your map. *My pick: At a distance. Look again once the underground is fun.*

## Today

What the game is now, and what limits each idea.

- The ground has one height for each spot. There can be no cave, tunnel or floor under a floor without a new layer.
- Pits grow wide more than deep. Most stop at 4–5 m on the plains and 10–15 m in the highlands. A dug-out or hemmed-in pit can go 6 m deeper, with two researches (eras 4 and 7).
- Nothing can be built in an open pit.
- The lava tube site is a crater plus special rules. Its flare shelter is a rule, not a cave.
- Rivals live at other sites, more than 2,000 km away. They run the real game off screen.
- The game draws soft blob shadows under buildings. It has no sun shadows.
- The drawing budget is tight: 73–75 of 80 draw calls at close zoom, 96–101 of 105 zoomed out.

## 1. Graphics

Four directions. All keep the fixed camera. The first keeps today’s style; the other three differ clearly. The mock-ups are the real game scene redrawn with new materials, so the layout is true. Their speed has not been measured.

**My pick:** Rich Cel, in two steps. Step one is ground and depth, and changes no rules. Step two is sun shadows: decide after you have seen step one. Borrow Survey Console’s lines for seeing through the ground.

### G1 · Rich Cel (recommended)

- **What it is:** Today’s colours, ink lines and flat light steps. Added: ground with craters and grain, darker and cooler pit floors, then sun shadows.
- **What it adds:** Depth you can read at a glance. Buildings sit on the ground. The game still looks like itself.
- **About the shadows:** The game draws the sun high, so most shadows are about as long as the building is tall. Near dawn and dusk they are about twice that. By day the sun never stops, so shadows would be redrawn in small hops: about every 8 seconds at normal speed, every second at 10×.
- **Cost to build:** Medium: 4–8 pull requests. Step one (1–3): ground detail and depth shading. Step two (3–5, likely near 5): a shadow layer for ground and buildings.
- **Main risk:** Hopping or shimmering shadow edges. In September you asked for graphics that are stable. Shadows may also disagree with the solar panels: the game shades a panel only behind high ground, using a lower sun. Guard: an off switch. If it reads badly, keep step one only.

What it changes or breaks:

- Saves: No change.
- Tests: The “no shadow map” test must change. Shadows draw things twice: with only buildings casting, about 19 more draw calls. That breaks both limits (92 of 80 close, 116 of 105 zoomed out) and the triangle limit, so they must rise.
- Rivals: No change.
- Phone: Shadows off by default.
- Speed: A little on every frame for ground detail; more on frames that redraw shadows.

### G2 · Hard Vacuum

- **What it is:** Realistic materials, one harsh sun, black shadows, darkening in corners, a little glow. This reopens the cel style and the no-effects rule.
- **What it adds:** It looks like the Moon in photographs.
- **Cost to build:** Large: 10–15 pull requests. Every material redone, plus full-screen effects.
- **Main risk:** It undoes September’s choice of simple and stable. Black shadows hide things you need to see.

What it changes or breaks:

- Saves: No change.
- Tests: Breaks the one-renderer rule (no effects passes, no shadow map, no tone mapping). Safe mode needs rework.
- Rivals: No change.
- Phone: Hardest of the four. Would likely need a lighter second look.
- Speed: Several full-screen passes each frame.

### G3 · Tabletop Diorama

- **What it is:** Your site as a model on a slab. The cut sides show what is underground. Soft light, soft focus at top and bottom. This reopens the cel style and the no-effects rule.
- **What it adds:** Depth becomes part of the world. A screenshot is easy to recognise.
- **Cost to build:** Large: 9–15 pull requests: cut faces, new light, soft focus, a wider model view. The picture trims the map to a block around the base. The real map is 1 km wide, so you would seldom see its edges.
- **Main risk:** Pretty, but soft focus and soft light make small things harder to read.

What it changes or breaks:

- Saves: No change.
- Tests: Breaks the one-renderer rule: effects passes, a shadow map and tone mapping.
- Rivals: No change.
- Phone: Soft focus costs battery and blurs the edges.
- Speed: Shadows, plus two or more extra full-screen passes.

### G4 · Survey Console

- **What it is:** A mission-control drawing: contour lines, a survey grid, buildings as outlines.
- **What it adds:** Pit depth reads exactly: one contour line for each metre. It can double as a see-through view for the underground.
- **Cost to build:** As an extra view: small, 2–3 pull requests. As the main look: medium, 5–8.
- **Main risk:** Cold. As the main look it drops the cel style and the charm of the little buildings.

What it changes or breaks:

- Saves: No change.
- Tests: New view tests. As the main look, the picture tests are rewritten.
- Rivals: No change.
- Phone: Cheap to draw; thin lines may flicker on small screens.
- Speed: Likely the cheapest of the four.

## 2. Mining, tunnels and underground bases

All four start the same way. A pit digs through the loose ground until it has a floor at full depth. Then you build a shaft head on it. Today nothing can be built in a pit, so this needs two small rule changes: a shaft head may stand on a flat pit floor, and Reclaim may not bury it. The first three add the underground as a new layer; digging and the shape of the ground stay as they are. U1 and U3 keep today’s camera angle.

**My pick:** Deep Levels. Add Sounded Hollows’ natural voids as things you find, and The Cut’s side strip as the depth selector.

| How long until a shaft can start | One digger | Three diggers |
|---|---|---|
| Plains (mare) | 5–6 lunar days | about 3 |
| Lava tube site | 7–8 | 3–4 |
| South pole, ice pit | 10–12, or never if the ice runs out first | about 6 |
| South pole, plain ground | 50 or more | 18–32 |

A lunar day is 12 minutes at normal speed. These are best cases from a run of the game without a screen: free power and parts, no wear, open ground. A new hub has two bays, so a third digger needs a second hub or an upgrade. When a floor first fits, a plains pit is about 40–45 m across and 4–5 m deep. A highland pit at the pole is about 75–95 m across and 11–15 m deep.

|   | Dig your own tunnels? | Build size | On a phone | Stability risk |
|---|---|---|---|---|
| U1 Deep Levels | Yes, on three floors | Very large | Good | Medium |
| U2 The Cut | Only longer galleries | Large | Best | Low |
| U3 Sounded Hollows | Only straight links | Large | Good | Low |
| U4 Free Dig | Yes, anywhere | Largest | Hard | High |

### U1 · Deep Levels (recommended)

- **How you dig:** The shaft stops at fixed floors, about 20, 45 and 80 m down. On a floor you drag tunnels like roads and mark rooms like zones. Builders dig them over time. The rock goes up the shaft.
- **What you find:** Rich ilmenite layers. Old soil trapped between lava flows, holding gas from the solar wind. Natural voids that become free rooms. Lumps of metal from old impacts. Plenty of plain rock.
- **Costs and risks:** Power down the shaft, parts for drill heads, metal for lining, oxygen for rooms people use. A wide room with no pillar can drop its roof. Breaking into a void loses air unless a bulkhead is shut. Small moonquakes. The shaft takes one load at a time.
- **What you get for it:** Flare shelter for the rooms below, as the lava tube has today. Arrays and launch gear stay on top. No micrometeorite damage. Steady temperature. No new scar on the surface. Room when the surface is full.
- **How you see and control it:** Buttons, or the [ and ] keys, switch between the surface and each floor. Same camera angle. A side strip shows how deep you are. Rock stays dark until you sound it or dig near it.
- **Living there:** Homes, farm vault, data hall, workshop, store and a sealed refuge are rooms you fit with buildings you already know. Lamps replace the sun.
- **What it adds:** The tunnels and sub-surface base you asked for.
- **Cost to build:** Very large: about 18–30 pull requests, over three stages. This is the least certain size on the page.
- **Main risk:** Size. It is a second building game under the first. Build one floor, play it, then decide on more.

What it changes or breaks:

- Saves: A new underground block with its own version flag. Old saves load with nothing dug.
- Tests: Many new ones. Surface tests should keep passing; the phone layout and building art tests are the likely exceptions. Rooms are kept in their own list, and a new test checks that a room leaves the surface alone.
- Rivals: Counted depth and rooms only. Never drawn.
- Phone: One floor at a time, tapped like roads. More buttons to fit.
- Speed: Only one floor is drawn, as repeated blocks.

### U2 · The Cut

- **How you dig:** Deepen the shaft, then lengthen galleries left and right. Rooms are slots on a gallery.
- **What you find:** Layers you can see: loose ground, basalt, ore flows, old soil, voids.
- **Costs and risks:** Power, lining and air. Fewer risks: a gallery has a safe length.
- **How you see and control it:** A second view, side on. Click a slot to build. This reopens the fixed isometric camera.
- **Living there:** A row of rooms, one building in each.
- **What it adds:** The clearest picture of depth there is.
- **Cost to build:** Large: 8–12 pull requests.
- **Main risk:** It feels like a menu of slots, not like digging. It does not give you real excavation.

What it changes or breaks:

- Saves: A small new block.
- Tests: New view tests.
- Rivals: Easy: a count.
- Phone: The best of the four.
- Speed: Cheap.

### U3 · Sounded Hollows

- **How you dig:** Surveys find tubes, chambers and ore under your site. You buy straight drifts between them and fit modules inside.
- **What you find:** Chambers, a tube, ore lenses, and echoes not yet sounded. Different for each map seed.
- **Costs and risks:** Drifts cost metal and power by the metre. A chamber can turn out cracked and need lining first.
- **How you see and control it:** A see-through view of the ground, drawn in survey lines.
- **Living there:** Each chamber holds a set of modules: homes, farm or data.
- **What it adds:** Discovery. It builds on the surveys the game already has.
- **Cost to build:** Large: 8–12 pull requests.
- **Main risk:** Little to design yourself. Sites may start to feel the same.

What it changes or breaks:

- Saves: The seed plus what you have found and built.
- Tests: New tests.
- Rivals: Easiest: a list of links.
- Phone: Good.
- Speed: Cheap.

### U4 · Free Dig

- **How you dig:** Any block, any direction, in full 3D.
- **What you find:** Anything, anywhere.
- **Costs and risks:** Needs real rules for supports, collapse and air.
- **How you see and control it:** Slicing through the block. The camera needs new controls, which reopens the fixed camera.
- **Living there:** Any shape you carve.
- **What it adds:** The most freedom.
- **Cost to build:** Very large: 30 or more pull requests, and hard to estimate.
- **Main risk:** It puts stability at risk. I do not recommend it.

What it changes or breaks:

- Saves: A large new block.
- Tests: Placement, roads, pits, camera and clicking tests all move.
- Rivals: Need a stand-in for everything.
- Phone: Hard.
- Speed: The heaviest load.

## 3. Progression

Today there are 8 eras and 168 techs. An era opens with 4 techs from the era before, or 2 techs and a deed. From era 3 you also need the last Colony or Automation pick. Your first collector launch is First Light.

**My pick:** Depth techs in the eight eras, with a few that open when you find something.

### P1 · Depth techs in the eight eras (recommended)

- **How it plays:** About 12 new techs from era 3 to era 8, placed in the rows the tech pages already have. Era gates stay as they are.
- **Colony and Automation:** Each pick gains an underground side. Colony builds crew vaults that lift morale. Automation builds airless machine halls that cost less.
- **What it adds:** The underground arrives in mid-game, while choices still matter.
- **Cost to build:** Small to medium: 2–4 pull requests.
- **Main risk:** Cheap new techs would open eras faster. Price them at the middle cost of their era.

What it changes or breaks:

- Saves: New techs simply appear in old saves.
- Tests: Three tests expect exactly 168 techs. Each tech needs a benefit, a drawback and a visual line; most that change a building also need a model part. No new row fits: the era 6 and 7 pages already have the most the tests allow.
- Rivals: They research unlisted techs too, after their lists. They must be told to skip underground ones they cannot use.
- Phone: Longer tech pages.
- Speed: No change.

### P2 · A depth gauge: a second ladder

- **How it plays:** Each floor opens when you have dug far enough and researched its key tech. Deep techs show only once you are deep.
- **Colony and Automation:** No change. Depth is earned by digging, not picked.
- **What it adds:** Digging itself moves you forward.
- **Cost to build:** Medium: 6–8 pull requests.
- **Main risk:** Two ladders to balance, and waiting while drills run.

What it changes or breaks:

- Saves: New gauge values.
- Tests: Era gate and tech page tests.
- Rivals: They must fill the gauge too.
- Phone: One more meter on screen.
- Speed: No change.

### P3 · Finds open cards

- **How it plays:** What lies under your site decides which deep techs appear. The game already does this in a small way: three hidden breakthroughs appear only after a survey, and 53 insights give discounts for deeds.
- **Colony and Automation:** A find opens its card for both.
- **What it adds:** Each site plays differently. A reason to tunnel sideways.
- **Cost to build:** Small: 1–2 pull requests on top of P1. Used on its own, in place of P1: 2–4.
- **Main risk:** Bad luck feels unfair. Guarantee one good find on each floor.

What it changes or breaks:

- Saves: A list of what you found.
- Tests: Copy the breakthrough tests.
- Rivals: Finds come from the seed; they choose by rule.
- Phone: No change.
- Speed: No change.

### P4 · The Deep: a second act

- **How it plays:** The eight eras stay. After First Light a new act opens underground: a deep city, a buried mass driver, long goals.
- **Colony and Automation:** The second act can follow your pick: a crew city for Colony, a machine deep for Automation.
- **What it adds:** Something to do after winning. The roadmap already says play after victory is shallow.
- **Cost to build:** Large: 10–15 pull requests, on top of the underground itself.
- **Main risk:** Many players stop at First Light and never see the underground.

What it changes or breaks:

- Saves: New act state.
- Tests: Victory and era tests.
- Rivals: Decide whether the race ends before or during the act.
- Phone: No change.
- Speed: Bigger late bases, where rivals already cost the most.

## 4. Competing with other factions

Today two rivals run the full game off screen at the other two sites. You see a Race panel, map claims and news. Contact is light: one-owner claims, shared solar flares, a shared finish line, and one Commons tech that earns data when a rival has a disaster. The race closes when the three programs reach 70 launches between them, and most launches wins. You ruled out trade, pacts and sabotage. The three home sites are 80–104° apart on the Moon, more than 2,000 km, so tunnels can never meet.

**My pick:** The depth race first. Deep claims after it. Both keep rivals at a distance.

### C1 · Depth race (light) (recommended)

- **How it plays:** Public firsts: first shaft, first second floor, first underground crew or data hall, first deep find. Each gives a small one-time bonus. The Race panel shows how deep each rival is.
- **Rivals underground:** They dig on paper. Depth and rooms advance from their real stocks and power. Nothing is drawn.
- **What it adds:** A race inside the race, from mid-game.
- **Cost to build:** Small: 2–3 pull requests.
- **Main risk:** Bonuses tip a balance that already leans: in 36 simulated games the Foundry took 47% and the Commons 17%. Scoring firsts in the final verdict would reopen “most launches wins”.

What it changes or breaks:

- Saves: Each rival’s depth and a list of firsts.
- Tests: Rival repeatability, save size and the 3 ms per step limit.
- Rivals: One new rule for how they dig.
- Phone: One more column.
- Speed: Near zero if only counted.

### C2 · Deep claims (medium) (recommended)

- **How it plays:** The Moon map has four buried prospects. Today you can claim two: Shoemaker ice and the SPA mass. Lamont and the Procellarum tubes only pay data. Give those two something to dig up, then make all four prizes. Only a base with a deep floor can work one. One owner each. The map shows how close each rival is.
- **Rivals underground:** They dig to the depth they need. A new rule must keep one claim slot free for a prize, or they fill their slots with nearer sites.
- **What it adds:** Something worth racing for, fed by underground play, with no contact.
- **Cost to build:** Medium: 4–6 pull requests.
- **Main risk:** It comes late. Surveying these needs era 7 research today, and claims already start late (Moon days 7–18). In one test run only one rival got that research before the race closed, and it claimed none of the four. The depth rule has to open them earlier.

What it changes or breaks:

- Saves: Claims are already saved.
- Tests: Claim, survey and rival tests.
- Rivals: A new claim rule and a prize slot.
- Phone: Map screen only.
- Speed: No change.

### C3 · Contracts from Earth (medium)

- **How it plays:** Earth posts timed orders to all three programs. The first to deliver takes the prize.
- **Rivals underground:** Same orders. Some ask for underground things, such as a working data hall on floor 2.
- **What it adds:** Pressure, and a reason to change plans.
- **Cost to build:** Medium: 4–7 pull requests.
- **Main risk:** It feels like chores.

What it changes or breaks:

- Saves: Open orders.
- Tests: New tests.
- Rivals: Need rules for chasing an order.
- Phone: One card.
- Speed: No change.

### C4 · A neighbour on your map (bold)

- **How it plays:** One rival lands on your own map and you watch it grow. A rich seam runs under you both. When tunnels meet you wall it off, or, going further, share power or air.
- **Rivals underground:** For real: they tunnel toward the same seam, floor by floor.
- **What it adds:** A neighbour you can see.
- **Cost to build:** Very large: 20–30 pull requests.
- **Main risk:** Speed and scope. It reopens a settled point: sharing is trade, which you ruled out. It also needs rivals on real ground, which the factions plan did not cover.

What it changes or breaks:

- Saves: A second base with its own ground.
- Tests: Rival, placement, traffic and budget tests.
- Rivals: Must place, travel and be drawn for real.
- Phone: Much more to draw.
- Speed: The heaviest of the rival options.

## Combinations that work together

| Combination | Look | Underground | Progression | Rivals | Size |
|---|---|---|---|---|---|
| A · Recommended | Rich Cel | Deep Levels | Depth techs + finds | Depth race, then deep claims | 31–53 PRs |
| B · Lean, kind to phones | Today’s look + ground detail + see-through lines | Sounded Hollows | Finds open cards | Depth race (no floors to race down) | 15–25 PRs |
| C · Bold | Tabletop Diorama | Deep Levels | Second act | Neighbour on your map | 57–90 PRs |

- **A.** Keeps the look you chose, gives real tunnels, and keeps rivals cheap.
- **B.** About half the work. You give up digging your own tunnels. The race scores the first shaft, drift, crew or data hall, and find.
- **C.** The biggest change. It reopens several September choices and risks speed on phones. Digging would open before First Light, so the neighbour has something to dig for; the second act then adds the deep city.

## Build order

This is the order for combination A. Each stage ends with a game you can play.

| Stage | What you get | Size |
|---|---|---|
| 1 · Ground and depth | Craters, grain and darker pit floors. Same game, better looking. | 1–3 PRs |
| 2 · Shadows (only if you say yes) | Sun shadows, with a setting to turn them off. Draw limits raised. | 3–5 PRs |
| 3 · Shaft and floor 1 | One new research opens a shaft head on a pit floor. Tunnels, a shelter habitat and a data hall, saved. Those rooms are safe from flares. Rivals ignore it all. | 9–13 PRs |
| 4 · Life underground | Finds, roof and air risks, farm vault, workshop, refuge. | 5–8 PRs |
| 5 · Depth techs | The depth techs, the two Colony and Automation sides, cards opened by finds. Balance pass. | 3–6 PRs |
| 6 · Deeper and contested | Floors 2 and 3. The depth race with rivals. | 6–12 PRs |
| 7 · Deep claims | Buried prizes on the Moon map. Full balance pass. | 4–6 PRs |

- A pull request (PR) is one reviewed batch of changes. Small is 1–3, medium 4–8, large 9–15, very large 16 or more.
- For scale: the factions work was 17 pull requests (#75–#91), merged in about 17 hours on September 30 and October 1. At that pace, A is about 1.5 to 2.5 days of non-stop agent work. The underground is more of a chain, so allow more. Your time to play each stage is extra.
- A full test run takes about 1.1 hours, or about 3 on a busy machine.
- Stop after any stage. Play stage 3 to test the controls. Decide whether to go on after stage 4, when floor 1 has finds and risks.

## About the pictures and numbers

- REAL means a screenshot of today’s game (main, commit 090697b, map seed 42).
- MOCK-UP means it is not in the game. The graphics mock-ups redraw the real scene with new materials. The underground mock-ups are new scenes that use the game’s own building models.
- SKETCH means an idea drawing.
- Depths, costs and names inside the pictures are placeholders.
- Nothing here has been built, speed-tested on a real design, or tried on a phone. The phone pass is paused today.
- The shaft waiting times and the shadow draw counts were measured with throwaway scripts on today’s code.
- Sizes are judgement from the code and the project’s history, not a measured plan.
- Separate reviewers checked the facts, sizes and pictures, and the page was fixed to match.

Seen while reading the code, not run and not changed:

- A hacked outpost is removed without freeing its map claim (src/core/hazards.ts, near line 1586).
- A rival that loses its crew keeps its claims.
- docs/17 says ice and mature soil get no bedrock bonus; the code does not appear to check.
- Some older notes in docs/20 still say the race closes at 100 combined launches. The game uses 70.
