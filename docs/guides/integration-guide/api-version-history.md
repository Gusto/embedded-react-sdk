---
title: API version by SDK release
description: Look up which Gusto Embedded API version each SDK release sends in the X-Gusto-API-Version header.
order: 1
---

The SDK calls the Gusto Embedded API through a client generated for one specific API version. Each SDK release is built on one of these clients, and it sends that API version in the `X-Gusto-API-Version` header on every request. The SDK sets this value, and you can't override it: the code that builds each request and reads each response is written for that exact API version, so a different version can return data the SDK can't read. To send a different API version, change your SDK version.

Your application's minimum API version must not be newer than the version your SDK sends. If it is, SDK requests fail with [`406 invalid_api_version`](../../getting-started/troubleshooting.md#requests-fail-with-406-invalid_api_version). Talk to your Gusto solutions architect to make sure your minimum API version is one listed here.

<!-- BEGIN GENERATED: api-version-history. Do not edit; run `npm run derive:api-versions`. -->

> **Unreleased:** the next release after 0.63.1 will send `2026-12-01`.

| SDK version      | API version sent |
| ---------------- | ---------------- |
| 0.52.0 to 0.63.1 | `2026-06-15`     |
| 0.51.0 to 0.51.2 | `2026-02-01`     |
| 0.47.0 to 0.50.0 | `2025-11-15`     |
| 0.44.1 to 0.46.3 | `2025-06-15`     |

<!-- END GENERATED: api-version-history -->
