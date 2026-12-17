---
title: Integration guide
description: Wire the SDK into a React app — versioning, event handling, request interceptors, UI customization, composition, data sources, translation, routing, and errors.
---

The integration guide will provide general concepts for building with the Gusto Embedded React SDK. The intent of the SDK is to be flexible and customizable according to the needs of your application. The sections below detail how to accomplish some common use cases.

| Section                                                 | Description                                                                                                                                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Versioning and Dependency Management](./versioning.md) | Our versioning strategy, release types, and definition of breaking changes                                                                                                                              |
| [API version by SDK release](./api-version-history.md)  | Which Gusto Embedded API version each SDK release sends                                                                                                                                                 |
| [Event Handling](./event-handling.md)                   | How to work with SDK events, useful for: Tracking and analytics Running side effects in your app ([Event Types Reference](../../reference/events.md))                                                   |
| [Request Interceptors](./request-interceptors.md)       | How to customize request and response handling for authentication, logging, and other cross-cutting concerns                                                                                            |
| [Customizing SDK UI](./customizing-sdk-ui.md)           | How to customize the look of SDK components to visually match your application                                                                                                                          |
| [Composition](./composition.md)                         | How to customize the layout, structure, and organization of SDK components, useful for Adding or removing sections from a given step or interface Inserting your own content inside of an SDK component |
| [Providing Your Own Data](./providing-your-own-data.md) | How to supply your own data to SDK forms                                                                                                                                                                |
| [Translation](./translation.md)                         | How to customize copy within SDK components and support for internationalization                                                                                                                        |
| [Routing](./routing.md)                                 | Example of integrating the SDK with your application router                                                                                                                                             |
| [Error Handling](./error-handling.md)                   | How does SDK handle internal errors                                                                                                                                                                     |
