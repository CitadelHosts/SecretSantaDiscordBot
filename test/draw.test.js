import test from 'node:test';
import assert from 'node:assert/strict';
import { draw } from '../draw.js';

test('everyone gives once, receives once, and never draws themselves', () => {
  for (let n = 3; n <= 30; n++) {
    const ids = Array.from({ length: n }, (_, i) => `user${i}`);
    for (let run = 0; run < 50; run++) {
      const pairs = draw(ids);
      assert.equal(pairs.length, n);
      assert.deepEqual(new Set(pairs.map(([g]) => g)), new Set(ids));
      assert.deepEqual(new Set(pairs.map(([, r]) => r)), new Set(ids));
      for (const [g, r] of pairs) assert.notEqual(g, r);
    }
  }
});
