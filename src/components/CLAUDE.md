# Storybook

Storybook (`npm run storybook`, port 6006) is for purely presentational components that need no data loading — typically the UI primitives. Don't add stories for components that fetch data or depend on API state; develop and verify those in the SDK dev app (`npm run sdk-app`). Cover the relevant visual states (default, empty, edge cases).
