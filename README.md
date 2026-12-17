# Kout (كوت)

The best-looking, best-sounding, most authentically Kuwaiti online Kout ever made: Kout bo 4 and Kout bo 6, instantly playable from a link on phone and desktop, part of BAWES Universe.

- Rules, variants, competitor study and stack decision: [`docs/research.md`](docs/research.md)
- Stack: TypeScript + Vite + PixiJS v8 client, TypeScript SpacetimeDB module on Maincloud (server-authoritative dealing and rules, hidden hands, server-side bots).

## Workflow
- `feat/integration` is the trunk. Nobody pushes to `main` directly.
- Releases are built on `astra/<release>` branches and opened as PRs into `feat/integration`.
- PRs merge with `--no-ff` once CI is green and the build has been reviewed with real runs, screenshots and video.
- Release evidence (screenshots, video) lives in `docs/evidence/<release>/`.
