import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Runs src/hooks/useStableValue.js with stand-ins for React's useRef/useState,
// rendering the same "component" several times.
const source = (await readFile(new URL('../src/hooks/useStableValue.js', import.meta.url), 'utf8'))
  .replace(/^import\b[\s\S]*?;\r?\n/gm, '')
  .replace(/export function/g, 'function');

function harness() {
  const slots = [];
  let index = 0;
  const context = {
    useRef(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = { current: initial };
      return slots[slot];
    },
    useState(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = typeof initial === 'function' ? initial() : initial;
      return [slots[slot]];
    },
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return (hook, arg) => {
    index = 0;
    return context[hook](arg);
  };
}

test('a context value stays the same object until a field changes', () => {
  const render = harness();
  const records = [{ id: 'a' }];
  const first = render('useStableValue', { total: 10, records });
  assert.equal(render('useStableValue', { total: 10, records }), first, 'same contents: same object');
  const changed = render('useStableValue', { total: 12, records });
  assert.notEqual(changed, first);
  assert.equal(changed.total, 12);
  assert.notEqual(
    render('useStableValue', { total: 12, records: [...records] }),
    changed,
    'a new list counts as a change',
  );
  assert.notEqual(render('useStableValue', { total: 12, records, extra: 1 }).extra, undefined, 'new fields count');
});

test('actions keep their identity but run the latest version', () => {
  const render = harness();
  const first = render('useStableActions', { greet: (name) => `hi ${name}` });
  const second = render('useStableActions', { greet: (name) => `hello ${name}` });
  assert.equal(second, first);
  assert.equal(second.greet, first.greet);
  assert.equal(first.greet('Milo'), 'hello Milo');
});
