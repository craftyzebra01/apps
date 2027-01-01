# Court lanes

A top-down volleyball court. Drag the ball and players to see which hitting
lanes the block leaves open and which of those no defender covers. Nothing is saved.

- `lib/court.mjs`: positions and geometry, in metres. The net is at y = 9 and the defending team is above it.
- `app/Court.js`: the screen.

The Outside, Middle and Opposite buttons load the positions in `SETUPS` and keep each
defender's reach. Reset returns to the chosen setup with default reach.

`npm test` checks the geometry, `npm run dev` starts it locally. No environment variables needed.

The hitting area is the part of the defending side the hitter can reach. The app splits
it into block, defenders and open. Hard shots stop at the block. Soft shots (tips and
rolls) go over it and land within 5 m of the ball. Angles and ranges are estimates, and
heights are not modelled.
