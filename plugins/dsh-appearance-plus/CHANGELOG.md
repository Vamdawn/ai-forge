# Changelog

English | [简体中文](CHANGELOG.zh-CN.md)

## [Unreleased]

## [0.2.0] - 2026-12-28

### Changed

- Support DSH `^0.4.0-rc.1` so the Host loads the Appearance Plus settings page and applies existing font and background preferences after the upgrade.

## [0.1.1] - 2026-11-17

### Added

- Publish a Simplified Chinese README (`README.zh-CN.md`) next to the English one, and ship it in the package.
- Publish a Simplified Chinese changelog (`CHANGELOG.zh-CN.md`) next to the English one, and ship it in the package.

### Changed

- Rename the English settings page to **Appearance Plus**.
- Rewrite the README around install, usage, configuration, limitations, and development; the dated validation record is no longer part of it.

## [0.1.0] - 2026-10-15

### Added

- Add `@vamdawn/dsh-appearance-plus` with an **Appearance+** page in the official Web and Desktop settings panel. Customize the interface font, code font, and window background without editing host stylesheets.
- Search installed system fonts and one optional extra folder by family name. Extra-folder fonts load from their original files through the host's authenticated file route, and each failed font keeps the last working family.
- Set a PNG, JPEG, or WebP background image by absolute path, with cover, contain, or tile placement and an adjustable overlay that follows the light or dark palette. Missing, oversized, or unsupported images show a localized error and keep the previous background.
- Choose the background image or extra font folder through the native macOS dialog, or enter the path manually on any platform.
- Store settings in the profile's `cordis.patch.yml`, so edits in the settings page and in the file stay in sync. Disabling the plugin removes every token override, style, and font it added.
- Provide Chinese and English copy, strict Host and Client type checks, automated tests against the built plugin, and the MIT license notice in the distribution.
