---
title: API version by SDK release
description: Look up which Gusto Embedded API version each SDK release sends in the X-Gusto-API-Version header.
order: 1
---

Each SDK release sends one Gusto Embedded API version in the `X-Gusto-API-Version` header on every request. The SDK sets this value. You can't change it without changing your SDK version.

Use the table below to find the API version your SDK sends. For example, before you raise your application's minimum API version, check that it isn't newer than the version your SDK sends. If it is, SDK requests fail with `406 invalid_api_version`. See [Troubleshooting](../../getting-started/troubleshooting.md#requests-fail-with-406-invalid_api_version).

## Find your SDK version

Use either of these:

- **`package.json`:** the `@gusto/embedded-react-sdk` entry. If it's a range such as `^0.62.0`, run `npm ls @gusto/embedded-react-sdk` to see the installed version.
- **`X-Gusto-SDK-Version` header:** sent on every SDK request, for example `@gusto/embedded-react-sdk 0.62.0`. Releases before 0.55.7 don't send it.

## API version by SDK release

Newest releases first. The table starts at 0.44.1. Earlier releases aren't listed. If you use one, upgrade to a listed release.

<!-- BEGIN GENERATED: api-version-history. Do not edit; run `npm run derive:api-versions`. -->

| SDK version      | API version sent |
| ---------------- | ---------------- |
| 0.52.0 and later | `2026-06-15`     |
| 0.51.0 to 0.51.2 | `2026-02-01`     |
| 0.47.0 to 0.50.0 | `2025-11-15`     |
| 0.44.1 to 0.46.3 | `2025-06-15`     |

<!-- END GENERATED: api-version-history -->
