# IPL Auction Arena

A browser-based 3D multiplayer auction-room prototype built with Three.js, Express and Socket.IO.

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`.

## Deploy
Deploy as a Node.js web service on a host that supports persistent WebSocket connections. Set the start command to `npm start` and expose the assigned port. Do not deploy as a static-only site.

## Controls
- Drag on the 3D scene to look around (touch works on phones).
- On desktop, use WASD or arrow keys to move.
- Create a room, share its six-character code, and have friends join.
- The host starts the auction; managers tap RAISE PADDLE to bid.

## Prototype notes
This is an early playable foundation, not a production AAA game. It uses fictional sample player names and simplified auction rules; it is not affiliated with or endorsed by the IPL/BCCI. Room state is in memory and resets when the server restarts. Public-room listing and multiplayer require the server to remain online. Test with a few players before relying on it.
