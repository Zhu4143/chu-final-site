import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The gesture checks of the 2026-11-08 handoff (checks/*.mjs), pointed at src/viewer/gesture/.
// Each is a standalone script that exits non-zero on failure. Tests that drove the minified r15
// bundle by its internal names were left out; the inspector wiring is covered in the browser.
const folder = fileURLToPath(new URL('./gesture-checks/', import.meta.url));
for (const file of readdirSync(folder).filter(name => name.endsWith('.mjs')).sort()) {
  test(`handoff check ${file}`, () => {
    const result = spawnSync(process.execPath, [file], { cwd: folder, encoding: 'utf8' });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  });
}
