// Loads the same WASM build the browser uses, from node_modules.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as mod from '@relate/relate-wasm';
import { isWasmTrap } from '@relate/relate-wasm/trap.js';
import { useEngine } from '../site/lib/relate.js';

const require = createRequire(import.meta.url);
let ready = false;
export function engine() {
  if (ready) return;
  mod.initSync({ module: fs.readFileSync(require.resolve('@relate/relate-wasm/relate_bg.wasm')) });
  useEngine(mod, isWasmTrap);
  ready = true;
}
export { mod };
