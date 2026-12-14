# Putting Tavern Secrets online

The server is one Node.js process. It serves the game page and the WebSocket on the same port.

## Try it on your own computer

    npm install
    npm run build
    npm start

Open http://localhost:8080 in two browser windows.

## Host it

Use any host that runs a Node.js app or a Docker container, keeps a long-running process,
supports WebSockets and provides HTTPS.

- Docker: the included `Dockerfile` builds and runs the game. It listens on `PORT` (8080).
- Without Docker: build command `npm install && npm run build`, start command `npm start`.

The page switches to `wss://` by itself when it is loaded over HTTPS.

## Limits to know about

- Rooms live in memory. A restart or redeploy ends every round.
- Run exactly one instance; two instances do not share rooms.
- Anyone who has the address can create rooms (at most 100). There are no accounts or passwords.
- An empty room is removed after 90 seconds.

## Checks

    npm run test:all      # logic, server, build and browser checks
