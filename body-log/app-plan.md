# Body log

**Status:** Building version 1
**Updated:** December 29, 2026

## In short
A quick personal tracker for weight, daily calories and body measurements. One screen to log, one table to see and edit every day, one page of trends.

## How it will be used
1. Open it from the iPhone home screen.
2. Enter weight and total calories, then save.
3. On measuring days, open Measurements and add waist, arms and legs.
4. Check or fix any day in the table.
5. See the trend for each number.

## First version
**Included**
- Log, Table, Trends and Targets screens
- Targets screen: one per number, plus daily and weekly calories (Monday to Sunday)
- Editing from the table, with undo
- Backup and restore; works offline once installed

**Left for later**
- Separate left and right arm or leg: doubles the typing
- Food search: existing apps do this well

## People and information
- **Who uses it:** only the owner, no sign-in
- **What it keeps:** health numbers, stored only in the browser on that phone

## Practical choices
- **Where it runs:** a website added to the iPhone home screen; no app store
- **Built with:** one plain web page (`public/index.html`), served by Next.js like the other apps
- **Rough cost:** expected to be free on a hosting free tier (to check)

## Risks to watch
- Clearing browser data, or losing the phone, erases the numbers: copy a backup regularly
- The preview and the installed app do not share numbers: move them with Backup and Restore

## Assumptions
- Pounds and inches
- One number each for waist/stomach, arms and legs

## How we'll know it worked
Weight and calories logged on at least 25 of the first 30 days.

## Before real use
- [ ] Main job works on the real iPhone
- [ ] Numbers survive closing and reopening
- [ ] A backup has been copied and restored once

## Progress
**Done:** first version built and tested on a phone-sized screen (Dec 29, 2026)
**Next:** merge the pull request, then add it to the iPhone home screen

## Decisions
- Dec 29, 2026: build rather than use an existing app, for one simple screen without ads or subscriptions
- Dec 29, 2026: calories are one total per day
- Dec 29, 2026: targets added; weeks run Monday to Sunday
- Dec 29, 2026: dark design only, and weight is a plain box like the other numbers
- Dec 29, 2026: added an editable table of every day

## To start or continue
> Read app-plan.md and continue my app. Explain things simply, work on what's under Next, and ask me before publishing, spending money or deleting anything.
