# Trail Challenge

A phone web app for finding your way around an outdoor area with as much or as little help as you like. The first area is Harms Woods, near Skokie, Illinois.

- `app/`: the screens
- `lib/area.js`: the area's name, map bounds and compass correction
- `lib/tiles.js`: map data and offline saving (OpenFreeMap)
- `app-plan.md`: the plan, decisions and what's next

Run `npm install`, then `npm run dev`. Run `npm test` for the distance and heading checks.

No environment variables are needed. Your position stays on your phone unless you choose to share it.
