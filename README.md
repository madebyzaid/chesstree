# chesstree

A chess repertoire viewer that shows your PGN as an expandable tree, with a board beside it. Built with React, TypeScript and Vite.

## Features

- Import and export PGN
- Forced move sequences grouped into one box, with branches you can expand and collapse
- Tree with pan and zoom, a resizable board and arrow buttons under it
- Board view of the selected move and a preview on hover
- Right-click a move to add an annotation symbol or a note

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

## Desktop app

Built with [Tauri](https://tauri.app). Needs Rust and the [Tauri system requirements](https://tauri.app/start/prerequisites/).

```bash
npm run tauri dev     # run
npm run tauri build   # make an installer
```

`Ctrl+O` opens a `.pgn`, `Ctrl+S` saves, `Ctrl+Shift+S` saves as. An open file stays in step both ways: edits are saved automatically and outside changes are reloaded. Files with several games are not auto-saved. Earlier versions are kept next to the file as `.1.bak` to `.3.bak`.

## Engine

Desktop only. In Settings, choose your [Stockfish](https://stockfishchess.org/download/) executable, then press the play button under the board. You get the evaluation, the top lines and blue arrows; the engine name, search limit, lines, threads and hash are in Settings. A move already in your repertoire keeps its green arrow.
