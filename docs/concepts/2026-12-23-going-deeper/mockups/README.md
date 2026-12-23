# How the pictures and the page were made

Throwaway scripts for the concept page. Nothing here is part of the game or its tests.
They start a Vite server on the repo and drive the installed Google Chrome (path in the scripts).

    node gfx.mjs            # today's look and the four graphics directions
    node shaft.mjs          # the pit, with and without the shaft head
    node under.mjs level,levelClose,exploded,cut,hollows,voxel
    node webp.mjs           # shots/*.png -> img/*.webp
    node build.mjs          # content.mjs + img/ -> ../index.html and ../options.md
    node pageshot.mjs ../index.html shots/page   # open it offline and screenshot it

The words are in content.mjs. Edit them there, then run build.mjs (it needs img/).
