// Design tokens live in tailwind.theme.js, which src/styles/index.css loads via @config.
// (A new path lets an already-running dev server pick up the theme without a restart.)
// This file re-exports it so editors and tooling that look for tailwind.config.js see the same theme.
export { default } from './tailwind.theme.js';
