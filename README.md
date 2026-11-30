<div align="center">
  <img src="https://cloud.yardansh.com/mhVffC.png" alt="zinco" />
  <br />
  <p>
    A WhatsApp bot project built with the
    <a href="https://www.npmjs.com/package/zapo-js">zapo-js</a> library and the TypeScript language.
  </p>
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/Bun-%3E%3D1.4.0-000000?style=flat&logo=bun&logoColor=white" alt="Bun" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/language-TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://www.npmjs.com/package/zapo-js"><img src="https://img.shields.io/npm/v/zapo-js?label=zapo-js&color=blue" alt="zapo-js" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT" /></a>
</div>

## Quick start

```sh
git clone https://github.com/dennyatahu/zinco-ts.git
cd zinco-ts
cp .env.example .env
bun install
```

Then set `BOT_PN` in `.env` and run with `bun start`. On first run a pairing code is printed in the logs (`XXXX-XXXX`); enter it in WhatsApp on your phone to pair the device. Requires [Bun](https://bun.sh) >= 1.4.0.

## Environment

Variables are read from `.env` (see `.env.example`):

| Variable    | Default          | Description                                                                                        |
| ----------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| `BOT_PN`    | *(none)*         | **Required.** Bot phone number, digits only, 8–15 chars, format `628xxxxxxxxxx`. Exits if invalid. |
| `OWNERS`    | *(empty)*        | Comma-separated owner list. Parsed but not used yet.                                               |
| `LOG_LEVEL` | `info`           | `trace` / `debug` / `info` / `warn` / `error` / `silent`. Unknown values fall back to `info`.      |

## Project structure

```
zinco/
├── launcher.ts          # process supervisor + auto-restart (exit code 75)
├── src/
│   ├── main.ts          # entry point: wiring, shutdown, error handlers
│   ├── config.ts        # env config + data paths
│   ├── connection.ts    # reconnect / logout policy
│   ├── database.ts      # bun:sqlite schema
│   ├── client/          # WaClient + SQLite store + pairing
│   ├── store/           # contact store + synchronization
│   ├── serializers/     # message -> SerializedMessage
│   └── utils/
│       └── logger.ts    # pino logger
├── data/                # session.sqlite + database.sqlite (runtime, gitignored)
├── .env.example
├── package.json
├── tsconfig.json
└── LICENSE
```

## License

[MIT](LICENSE)
