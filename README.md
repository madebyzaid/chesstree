# chesstree

A chess repertoire viewer that shows your PGN as an expandable tree, with a board beside it. Built with React, TypeScript and Vite.

## Features

- Import and export PGN
- Forced move sequences grouped into one box, with branches you can expand and collapse
- Horizontal or vertical layout, with pan and zoom
- Board view of the selected move and a preview on hover
- Right-click a move to add an annotation symbol or a note
- Light and dark themes

## Getting started

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the tests |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build |

## Controls

| Input | Action |
| --- | --- |
| Drag | Pan |
| Scroll or pinch | Zoom |
| Arrow keys | Move through the tree |
| `F` or `0` | Fit the tree to the screen |
| `Esc` | Close the menu or settings |
