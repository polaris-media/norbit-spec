# Changelog

All notable changes to the Obituary Public API specification will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial project structure with OpenAPI validation tooling
- GitHub Actions CI pipeline for automated validation
- Example JSON files for DeathNotice and ThanksNotice requests
- Developer documentation

---

## [0.1.0] - 2026-02-04

### Added
- Initial OpenAPI 3.0 specification for Obituary Public API
- Core schemas: `Obituary`, `Agency`, `Media`, `Deceased`, `Ceremony`, `ContentBlock`, etc.
- Support for `DeathNotice` and `ThanksNotice` ad types
- OAuth2 client credentials authentication
- Production, Staging, and Local development server configurations

### Endpoints
- `POST /v1/obituaries` - Create or update obituary
- `GET /v1/obituaries/{id}` - Retrieve obituary by ID

---

## Version History Quick Reference

| Version | Date | Summary |
|---------|------|---------|
| [0.1.0] | 2026-02-04 | Initial release |

---

## Upgrade Guide

### Migrating to v1.0.0 (future)

_This section will document breaking changes and migration steps when v1.0.0 is released._

---

## Release Process

1. Update this CHANGELOG with the new version section
2. Run `npm version <major|minor|patch> -m "chore(release): %s"`
3. Push with tags: `git push --follow-tags`
4. GitHub Actions will create a release automatically

[Unreleased]: https://github.com/polaris-media/norbit-spec/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/polaris-media/norbit-spec/releases/tag/v0.1.0
