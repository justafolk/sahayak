# Coding Standards

## TypeScript & Module System

- **Strict mode**: `tsconfig.json` enables `"strict": true`, `esModuleInterop`, `isolatedModules`, and `forceConsistentCasingInFileNames`.
- **Workspaces**:
  - `server/tsconfig.json` uses `NodeNext` module resolution targeting Node 20+.
  - `web/tsconfig.json` uses `Bundler` module resolution with `react-jsx`.

## Linting & Formatting

- **ESLint** (`eslint.config.mjs`): Flat config combining `@eslint/js`, `typescript-eslint`, `eslint-plugin-sonarjs`, `eslint-plugin-unused-imports`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, and `eslint-plugin-jsx-a11y`.
- **Advisory mode**: Harness-added rules (`sonarjs/cognitive-complexity` at `15`, `sonarjs/max-switch-cases` at `30`, `sonarjs/no-commented-code`, `no-console`, `max-lines` at `400`, `complexity` at `15`, `max-depth` at `4`, `unused-imports/no-unused-imports`) are configured at `warn` severity.
- **Prettier** (`.prettierrc`): `semi: true`, `singleQuote: true`, `trailingComma: "all"`, `printWidth: 100`.

## Domain Conventions

- **Data-driven scripts**: `ScriptedBrain` flows and lines live in `server/src/agent/scripts/*.json` (`en`, `hi`, `mr`), not hardcoded in TypeScript branches.
- **Grounding**: Every substantive agent reply must carry `kb_card_id` citations.
- **Marathi review**: Mark machine-authored Marathi (`mr`) lines in `README.md` for native review.
