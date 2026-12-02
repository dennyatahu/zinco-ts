<div align="center">
  <img src="https://cloud.yardansh.com/mhVffC.png" alt="zinco" />
  <br />
  <p>WhatsApp bot built with <a href="https://www.npmjs.com/package/zapo-js">zapo-js</a> + TypeScript.</p>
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

Set `BOT_PN` in `.env`, then run `bun start`. A pairing code (`XXXX-XXXX`) appears in the logs on first run — enter it in WhatsApp. Requires [Bun](https://bun.sh) >= 1.4.0.

## Environment

Read from `.env` (see `.env.example`):

| Variable    | Default   | Description                                    |
| ----------- | --------- | ---------------------------------------------- |
| `BOT_PN`    | *(none)*  | **Required.** Bot number, digits, `628xxx`.    |
| `OWNERS`    | *(empty)* | Comma-separated owners (not used yet).         |
| `LOG_LEVEL` | `info`    | `trace`/`debug`/`info`/`warn`/`error`/`silent`. |

## Project structure

```
zinco/
├── config.ts            # env + data paths
├── src/
│   ├── main.ts          # entry point
│   ├── logger.ts        # pino logger
│   ├── connection/      # reconnect & logout
│   └── client/          # WaClient, SQLite store, pairing
├── data/                # session.sqlite (gitignored)
├── .env.example
├── package.json
├── tsconfig.json
└── LICENSE
```

## License

[MIT](LICENSE)
