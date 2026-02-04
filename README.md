# Norbit API Specification

> **Norbit** (Norwegian Obituary) – OpenAPI 3.0 specification for the provider integration API used to publish obituaries and memorial notices.

[![CI](https://github.com/polaris-media/norbit-spec/actions/workflows/ci.yml/badge.svg)](https://github.com/polaris-media/norbit-spec/actions/workflows/ci.yml)

## Scope

This repository contains the **source of truth** for the Norbit API contract:

| Path | Description |
|------|-------------|
| `openapi/swagger.yaml` | OpenAPI 3.0 specification |
| `openapi/examples/*.json` | Validated request/response examples |

API consumers and providers **lock their integrations** to tagged releases (e.g., `v1.2.3`) to guarantee compatibility.

---

## Quick Start

```bash
# Install dependencies
npm ci

# Validate spec and examples
npm test

# Strict validation (fails on example validation errors)
npm run test:strict

# Watch mode (re-validate on save)
npm run validate:watch

# Preview API docs locally
npm run preview
```

---

## Semantic Versioning

We follow [Semantic Versioning 2.0.0](https://semver.org/):

| Change Type | Version Bump | Examples |
|-------------|--------------|----------|
| **MAJOR** | `X.0.0` | Remove endpoint, rename required field, change auth scheme |
| **MINOR** | `x.Y.0` | Add optional field, new endpoint, deprecate (not remove) |
| **PATCH** | `x.y.Z` | Fix typo in description, clarify docs, update examples |

### Breaking vs Non-Breaking

- **Breaking** (MAJOR): Any change that would cause existing valid requests to fail or existing parsers to break.
- **Non-breaking** (MINOR): Additive changes that maintain backward compatibility.
- **Documentation** (PATCH): Changes that don't affect the contract semantics.

---

## Contribution Workflow

### 1. Create a Branch

```bash
git checkout -b feat/add-memorial-endpoint
```

Use [Conventional Commits](https://www.conventionalcommits.org/) prefixes:

| Prefix | Meaning | Version Impact |
|--------|---------|----------------|
| `feat:` | New feature | MINOR |
| `fix:` | Bug fix | PATCH |
| `docs:` | Documentation only | PATCH |
| `feat!:` or `BREAKING CHANGE:` | Breaking change | MAJOR |

### 2. Make Changes

Edit `openapi/swagger.yaml` and/or add examples in `openapi/examples/`.

### 3. Validate Locally

```bash
npm test
```

This runs:
- OpenAPI schema validation
- Example file validation against the spec

### 4. Open a Pull Request

- Ensure CI passes (same validation as local)
- Request review from at least one maintainer
- Squash-merge with a conventional commit message

### 5. Release

Maintainers tag releases:

```bash
# After merging to main
git checkout main && git pull
npm version minor -m "chore(release): %s"
git push --follow-tags
```

This creates a Git tag (e.g., `v1.2.0`) that consumers can reference.

---

## Locking to a Spec Version

API consumers should pin to an exact version in their dependencies or CI:

```yaml
# Example: GitHub Action in consumer repo
- uses: actions/checkout@v4
  with:
    repository: polaris-media/norbit-spec
    ref: v1.2.3  # ← locked version
    path: spec
```

```json
// package.json (if using as npm dependency)
{
  "devDependencies": {
    "norbit-spec": "github:polaris-media/norbit-spec#v1.2.3"
  }
}
```

---

## Tooling

| Tool | Purpose |
|------|---------|
| [@redocly/cli](https://redocly.com/docs/cli/) | OpenAPI linting & validation |
| [ajv-cli](https://github.com/ajv-validator/ajv-cli) | JSON Schema validation for examples |

See [package.json](./package.json) for the full configuration.

---

## Directory Structure

```
norbit-spec/
├── .github/
│   └── workflows/
│       └── ci.yml           # GitHub Actions CI
├── openapi/
│   ├── swagger.yaml         # OpenAPI 3.0 spec
│   └── examples/            # JSON request/response examples
├── CHANGELOG.md             # Version history
├── package.json             # npm scripts & dependencies
└── README.md                # This file
```

---

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for the complete version history.

---

## License

Licensed under the [Apache License 2.0](./LICENSE).

