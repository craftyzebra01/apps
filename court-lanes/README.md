# Court lanes

A top-down volleyball court. Drag the ball and players to see which hitting
lanes the block leaves open and which of those no defender covers. Nothing is saved.

- `lib/court.mjs`: positions and geometry, in metres. The net is at y = 9 and the defending team is above it.
- `app/Court.js`: the screen.

`npm test` checks the geometry, `npm run dev` starts it locally. No environment variables needed.

Lanes are flat: heights, tips, rolls and shots over the block are not modelled yet.
