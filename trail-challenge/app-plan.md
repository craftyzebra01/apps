# Outdoor navigation challenges (working title)

**Status:** Building version 1
**Updated:** December 27, 2026

## In short
An app for me and a few friends to use once we're at a forest, park or other outdoor area. It shows the area and things to do there, then guides us like a driving map. We choose which navigation tools to turn off, so finding the way becomes the challenge.

## How it will be used
1. Before leaving, save the area to the phone.
2. On arrival, open the app and see an overview with things to do.
3. Pick one, filtering by hike, bike, paddle or ski if wanted.
4. Choose how much help to have: full guide, map and compass, or compass only.
5. Navigate from checkpoint to checkpoint, turning tools on or off.
6. Tap "I'm lost" at any time to turn every tool back on.

## First version
**Included**
- One real area with about 3 challenges
- Area overview with activity filters
- Trail view: a close-up from behind me, with a triangle for me and trees along the path (approximate, not real trees)
- Flat map, one tap away
- Five switches: map, GPS position, compass, route line, directions
- Checkpoints noticed by GPS, plus written clues
- "I'm lost" button
- Works without signal once the area is saved

**Left for later**
- Map of places to go around Chicago (the first mockup)
- More areas, and friends making challenges
- Sharing results, times and photos
- Recording with the screen off: a web app can't do this

## Main screens
- **Area:** see what's here and pick a challenge
- **Navigate:** find the next checkpoint
- **Tools:** turn help on or off

## People and information
- **Who uses it:** me first, then friends by private link; no passwords
- **What it keeps:** challenges and saved areas
- **What it never sends anywhere:** anyone's location

## Practical choices
- **Where it runs:** a web app added to the iPhone Home Screen; no app store
- **Hosting:** Vercel, from the "apps" GitHub repo
- **Map:** OpenFreeMap, free with no account; check its download limits first
- **Rough cost:** $0 to start. The first version needs no online database.

## Risks to watch
- **Getting lost for real:** "I'm lost" always works, and we carry a paper map and tell someone our plan
- **Battery:** the screen stays on while navigating, so bring a power bank
- **GPS and compass drift:** keep the triangle on the nearest trail, use generous checkpoint areas and test at forks and under trees
- **Trail rules:** Cook County's forest preserves ask everyone to stay on marked trails, so every checkpoint sits on one, and I check each in person
- **Water and ice:** paddle and ski challenges come after hiking works

## Assumptions
- Everyone uses an iPhone on iOS 18.4 or later, so the screen can stay on
- Hiking is the first activity to build
- The app stays personal; Vercel's free plan doesn't allow commercial use

## Open questions
- Who makes the challenges? (Me, before building)
- What is the app called? (Me, any time)

## How we'll know it worked
Friends and I finish 3 challenges within 2 months, at least one without GPS.

## Before real people use it
- [ ] A full challenge works on a real iPhone, outdoors, in airplane mode
- [ ] "I'm lost" shows the right position
- [ ] Every checkpoint has been visited in person
- [ ] There is a backup, and a way to undo a bad change
- [ ] Friends know who to ask for help

## Progress
**Done:**
- Interview, plan and mockups (December 26 and 27, 2026)
- Step 1 built: real Harms Woods map, live position, compass, tool switches, "I'm lost", bright screen and offline saving (December 27, 2026). Tested in a simulated walk, not yet on an iPhone.
- Trail details added: tap a trail, or open the list, for its name, length, surface, direction and surroundings (December 27, 2026)
- Circles mark where each trail stretch begins and ends, with matching green circles at both ends of the chosen one (December 27, 2026)
- Trail view built from the real map, with approximate trees, plus a manual mode to try the app on any computer or phone without GPS (December 27, 2026)

**Next:** Try step 1 on a real walk at Harms Woods and note how accurate the position is, above all at forks. Try the trail view in manual mode at home first. Then add checkpoints and clues.

## Decisions
- December 26, 2026: Web app on iPhone, to avoid the app store
- December 26, 2026: Activities are filters, not an upfront choice
- December 27, 2026: Harms Woods is the first area, with Palos as the suggested second
- December 27, 2026: Navigate in a behind-you trail view, with the flat map as backup
- December 26, 2026: Dark design
- December 26, 2026: Changed the main job from finding places to go to navigation challenges once at a place

## To start or continue
Paste this into Claude Code, in the folder with this file:

> Read app-plan.md and use the app-guide skill if you have it. I'm not technical, so explain things simply. Work on what's listed under Next, one small piece at a time, and let me try each piece before moving on. Ask me before publishing, spending money or deleting anything. Keep app-plan.md up to date.
