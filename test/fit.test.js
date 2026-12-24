import test from 'node:test';
import assert from 'node:assert/strict';
import { fitSize } from '../site/fit.js';

test('caps the long side', () => assert.deepEqual(fitSize(4000, 2000), { width: 1024, height: 512 }));
test('keeps small images', () => assert.deepEqual(fitSize(100, 50), { width: 100, height: 50 }));
test('never returns zero', () => assert.equal(fitSize(5000, 1).height, 1));
