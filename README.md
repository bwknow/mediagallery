# SkyRiver — Automated Test Suite

This project ships with a comprehensive Jest test suite covering the file-system
parser, gallery state, components, persistence layer, and the real-disk
File System Access API integration.

## Test files

```
src/lib/__tests__/cookies.test.ts             # cookie utilities (6 tests)
src/lib/__tests__/fileSystem.test.ts          # tree walking + CRUD (7 tests)
src/lib/__tests__/fsAccess.test.ts            # File System Access API (17 tests)
src/contexts/__tests__/MediaContext.test.tsx  # provider behavior (10 tests)
src/components/__tests__/MediaCard.test.tsx   # card UI + interactions (4 tests)
src/components/__tests__/Sidebar.test.tsx     # sidebar navigation (3 tests)
```

## One-time setup

Install the test toolchain (kept out of the runtime bundle):

```bash
npm i -D jest ts-jest @types/jest jest-environment-jsdom \
        @testing-library/react @testing-library/jest-dom \
        @testing-library/user-event identity-obj-proxy babel-jest \
        @babel/preset-env @babel/preset-react @babel/preset-typescript
```

Add to `package.json`:

```json
"scripts": {
  "test": "jest",
  "test:watch": "jest --watch",
  "test:coverage": "jest --coverage"
},
"jest": {
  "testEnvironment": "jsdom",
  "moduleNameMapper": {
    "^@/(.*)$": "<rootDir>/src/$1",
    "\\.(css|less|scss)$": "identity-obj-proxy"
  },
  "transform": {
    "^.+\\.(ts|tsx|js|jsx)$": ["babel-jest"]
  },
  "setupFilesAfterEach": ["@testing-library/jest-dom"]
}
```

Create `babel.config.js`:

```js
module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
    "@babel/preset-typescript",
  ],
};
```

## Run

```bash
npm test                # run once
npm run test:watch      # watch mode
npm run test:coverage   # coverage report
```

## Coverage targets

| Area                                                                                        | Cases        |
| ------------------------------------------------------------------------------------------- | ------------ |
| Cookie round-trip / fallback / delete                                                       | 6            |
| File-system tree walking + CRUD + YouTube parser                                            | 7            |
| File System Access API (classify, permissions, walker, write/delete/rename, URL revocation) | 17           |
| Context (favorites, ratings, comments, search, filters, theme, CRUD)                        | 10           |
| MediaCard (render, click → preview, favorite, rating)                                       | 4            |
| Sidebar (brand, folder list, settings callback)                                             | 3            |
| **Total**                                                                                   | **47 tests** |

## Notes on the File System Access API tests

`fsAccess.test.ts` uses fully mocked `FileSystemDirectoryHandle` /
`FileSystemFileHandle` objects (the real APIs are not available in jsdom).
Each test exercises a specific code path:

- `classify()` — extension → media-type mapping (image/video/null)
- `isFsAccessSupported()` — capability detection with and without
  `window.showDirectoryPicker`
- `verifyPermission()` — granted, prompt → request → grant, denied, and
  legacy handles missing the permission API
- `buildTreeFromHandle()` — recursive directory walk, handle-map population,
  skipping unsupported extensions
- `writeFileToDir()` — `getFileHandle({ create: true })` + writable stream
  lifecycle and permission-denied path
- `deleteFileFromDir()` — `removeEntry` propagation
- `renameFileInDir()` — native `move()` fast path, copy + delete fallback,
  same-name no-op
- `revokeAllUrls()` — object-URL cleanup on disconnect
