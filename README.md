# Nana Won't Stop

Nana reads your public GitHub activity and knits it into one sweater. The sweater has no end, no neck hole and too many sleeves. If you ask her to stop, she makes it longer.

Built for Fly.io Hack-mas 2026, for The Ugliest Sweater Award.

## What she does

Every six hours, or when someone opens the page after that long, Nana wakes up on her Sprite and:

1. Reads your public GitHub events through the Sprites GitHub connector.
2. Picks the three things most worth knitting. The rest become stripes.
3. Chooses the colours, the creatures and the words, and adds them to the sweater.
4. Writes you a note.

She also holds grudges. Commit something called "temporary fix" and she leaves a hole, then checks once a day and brings it up again. She forgives you when a later commit in the same repository says you removed, replaced or finished something.

| You did this | She knits |
| --- | --- |
| Wrote "temporary", "hack", "TODO" or "WIP" | Holes, and a grudge |
| Committed between midnight and five | Bats |
| Committed on a weekend | Reindeer |
| Fixed a bug | Bugs |
| Wrote "hotfix" or "prod" | Fire |
| Reverted something | Ghosts |
| Published a release | Presents |
| Merged a pull request | Snowmen |
| Opened an issue | Cats |
| Anything she did not understand | Geese |

## How it uses Sprites

- **Connector.** `src/connector.mjs` asks the gateway which connectors this Sprite may use, then calls GitHub through it. There is no GitHub token in the code, the environment or the disk.
- **Disk.** The whole sweater, the grudges and the notes are one JSON file on the Sprite's disk, so they are still there after it sleeps.
- **Sleep.** Nana does nothing while nobody is looking. Opening the page wakes the Sprite and she catches up.

Nana chooses what to knit with rules, not with a model. If you also connect OpenRouter and set `NANA_MODEL`, a model rewords her notes. Its text is checked before use, and her own words are the fallback.

## Try it without a Sprite

See the [sample page](https://lucianowelle.github.io/nana-wont-stop/). It shows a made-up week and says so. Or, with Node 20 or later:

```sh
npm start          # then open http://localhost:8080/?sample
npm test
```

There are no packages to install.

## Put it on a Sprite

You need [flyctl](https://docs.fly.io) 0.5.34 or later, signed in with `fly auth login`. Replace `my-org` with your organization's slug.

1. In the Fly.io dashboard, open Sprites, then Connectors, and add GitHub. Set its access policy so it covers a Sprite called `nana`.
2. Create the Sprite and get the code:

   ```sh
   fly sprites create -o my-org nana --skip-console
   fly sprites exec -o my-org -s nana --timeout 5m -- git clone https://github.com/Lucianowelle/nana-wont-stop /home/sprite/nana
   ```

3. Start Nana, and keep her started:

   ```sh
   fly sprites services register -o my-org -s nana http --port 8080 -- node /home/sprite/nana/server.mjs
   ```

4. Open the page to everyone, then see its address:

   ```sh
   fly sprites config update -o my-org nana --url-auth public
   fly sprites info -o my-org nana
   ```

These commands are for Sprites 2.

## Settings

All optional, read from the environment.

| Name | What it does | Default |
| --- | --- | --- |
| `NANA_TZ` | Your time zone, for bats and reindeer, such as `America/Argentina/Buenos_Aires` | `UTC` |
| `NANA_GITHUB_LOGIN` | Whose public activity to knit | The connected account |
| `NANA_EVERY_HOURS` | How often she looks | `6` |
| `NANA_MODEL` | OpenRouter model for wording her notes | Off |
| `NANA_FILE` | Where the sweater is kept | `data/sweater.json` |
| `PORT` | Port to listen on | `8080` |

Anyone who opens a public page can read the public commit messages Nana quotes, and can press the three buttons. Private activity is never used.

## Credits

Written during Hack-mas with Claude. Code is MIT licensed. All the artwork is drawn by the code. The typeface is Grandstander, under the SIL Open Font License, loaded from jsDelivr.
