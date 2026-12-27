# IPL Auction Arena

A browser-based first-person 3D multiplayer IPL auction game built with Three.js, Express and Socket.IO. The current upgrade branch replaces fictional demo players with real IPL player records, adds a 3D auctioneer, live franchise tables, custom auction rules and lower-cost mobile rendering.

## Run in GitHub Codespaces

1. Open the repository in Codespaces.
2. Run \`npm install\`.
3. Run \`npm start\`.
4. Open the forwarded port shown by Codespaces (normally port 3000).

Node.js 18+ is required because the server uses the built-in \`fetch\` API.

## Multiplayer

- Create a room and share its six-character code.
- Up to ten managers can select different franchises.
- The room host starts and can pass a lot.
- All bids and auction state are validated by the Socket.IO server.
- The auctioneer announces player calls, bids, SOLD and UNSOLD results; browser speech synthesis is used when available.
- The ten franchise tables show their purse and squad count.

## Custom auction settings

Room hosts can configure:
- Team purse in crore.
- Base price and bid increment in crore.
- Lot timer.
- Squad limit.
- Maximum overseas-player count.
- Player season and player role filters.

The default auction pool is shuffled. The custom base price is a game setting; it is not represented as the historical IPL base price.

## Player data and IDs

The server loads player data at startup from the independently maintained [iplt20players.com IPL auction dataset](https://iplt20players.com/data), which is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The structured dataset contains 621 player profiles and 2,237 player-season records for 2018–2027. It includes source player IDs, Cricsheet IDs, ESPNcricinfo IDs, roles, countries and available season records.

When available, the server also merges names from the site's all-time IPL player directory (covering player profiles from 2008 onward) and matches them to the [Cricsheet people register](https://cricsheet.org/register/) for Cricsheet / ESPNcricinfo identifiers. Directory-only entries can have incomplete role, country or statistical metadata; their IDs use the Cricsheet identifier when matched, otherwise a stable profile-slug ID. The source directory is fetched at server startup, so the final pool count depends on that source being reachable and its page structure remaining compatible.

This is a player-profile pool, not a complete official auction registration list. Historical unsold / registered-only players who have no player profile in the sources may be absent. Do not treat custom base prices as actual past auction base prices.

## Performance

- Mobile renderer disables real-time shadows and caps pixel ratio at 1x.
- Desktop pixel ratio is capped at 1.35x.
- Rendering is throttled to roughly 30 FPS on mobile and 60 FPS on desktop.
- The arena uses a reduced-light, low-poly auctioneer and simplified franchise furniture to reduce GPU load.

## Controls

- Drag on the 3D scene to look around (touch works on phones).
- On desktop, use WASD or arrow keys to move.
- Tap **RAISE PADDLE** to bid.
- Host controls: **START AUCTION** and **PASS LOT**.

## Deployment

Deploy as a Node.js web service that supports persistent WebSocket connections. Set the start command to \`npm start\` and expose the assigned port. Do not deploy as a static-only site.

## Current limitations

- Room state is held in memory and resets when the server restarts.
- Public room listing is server-instance-local; multi-instance deployments need shared state (for example Redis).
- The player data source must be reachable when the server starts.
- The auctioneer is a procedural 3D character, not a scanned/licensed real-person likeness.
- This is an independent fan-made prototype and is not affiliated with or endorsed by the IPL, BCCI or any franchise.
