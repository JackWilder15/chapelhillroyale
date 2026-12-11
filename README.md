# Chapel Hill Royale

A cartoon battle royale on a map of Chapel Hill, played in the browser.

- `public/` – the game itself (plain HTML + JavaScript, three.js bundled in `public/vendor/`). Cloudflare Pages serves this folder.
- `server/` – (coming next) the multiplayer server: Cloudflare Workers + Durable Objects, one room per match.

## Run it locally

Any static file server works, e.g.:

    npx serve public

Then open the printed address.

## Deploying

Pushes to `main` deploy the live site. Other branches get their own preview link, so changes are tested there before they go live.

Map data © OpenStreetMap contributors. Not affiliated with or endorsed by UNC.
