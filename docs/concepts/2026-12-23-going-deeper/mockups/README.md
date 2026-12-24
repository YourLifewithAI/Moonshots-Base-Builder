# How the pictures and the page were made

Throwaway scripts for the concept page. Nothing here is part of the game or its tests.
They start a Vite server on the repo and drive the installed Google Chrome (path in the scripts).

    node gfx.mjs            # today's look and the four graphics directions
    node gfx.mjs today@close,richCel,richCel@close,richCelFlat@close,vacuum@close   # the close views
    node shaft.mjs          # the pit, with and without the shaft head
    node under.mjs level,levelClose,exploded,cut,hollows,voxel
    node webp.mjs           # shots/*.png -> img/*.webp (the crops are listed in it)
    node build.mjs          # content.mjs + img/ -> ../index.html and ../options.md
    node pageshot.mjs ../index.html shots/page   # open it offline and screenshot it

PORT=nnnn picks another port for gfx.mjs and under.mjs, so two can run at once.

The words are in content.mjs. Edit them there, then run build.mjs (it needs img/).

## Round two (`../round-2.html`)

The words are in content2.mjs; `node webp2.mjs` then `node build2.mjs` make the page, and
`node pageshot.mjs ../round-2.html shots/page` screenshots it. The other `r2-*` scripts draw one
picture each (their first lines say how); some expect the unchanged game served on port 5312.
`bench.mjs` and `bench/` are the speed test.
`r2-oxygen.mjs` measures the south pole's oxygen and writes `r2-oxygen.txt`. `r2-timing-runs.txt` is
where each scripted run behind the timing figures ended.

## Look around (`look-viewer/`)

Run `npx vite --port 5325` in the project folder and open
`http://127.0.0.1:5325/docs/concepts/2026-12-23-going-deeper/mockups/look-viewer/index.html`.
Keys 1 to 6 switch looks over the same base. "Middle" is Rich Cel under a low sun; it has not been
speed-tested, and neither has "Lite + glow". Night and pit light are rough guesses.

