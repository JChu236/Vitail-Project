import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const source = fs.readFileSync(new URL('../src/components/SwipeWalkRecord.js', import.meta.url), 'utf8');
const code = require('@babel/core').transformSync(source, { babelrc: false, configFile: false, plugins: [
  [require('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }],
  require('@babel/plugin-transform-modules-commonjs'),
] }).code;

function mount({ disabled = false, platform = 'ios' } = {}) {
  let handlers, deleted = 0;
  class Value { constructor(value) { this.value = value; } setValue(value) { this.value = value; } stopAnimation() {} }
  const rn = {
    Animated: { Value, View: 'Animated.View', timing: (value, config) => ({ start: () => value.setValue(config.toValue) }) },
    PanResponder: { create: (config) => { handlers = config; return { panHandlers: config }; } },
    Platform: { OS: platform }, Pressable: 'Pressable', Text: 'Text', View: 'View', StyleSheet: { create: (styles) => styles },
  };
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require: (name) => {
    if (name === 'react') return { useMemo: (fn) => fn(), useRef: (current) => ({ current }) };
    if (name === 'react-native') return rn;
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
    throw new Error(name);
  } });
  const tree = module.exports.default({ children: 'Walk card', disabled, onDelete: () => deleted++ });
  const [remove, foreground] = tree.props.children;
  return { handlers, remove, foreground, get offset() { return foreground.props.style.transform[0].translateX.value; }, get deleted() { return deleted; } };
}

test('left swipe reveals Delete, right swipe closes it, vertical scrolling stays unclaimed', () => {
  const row = mount(); const g = (dx, dy = 0, vx = 0) => ({ dx, dy, vx });
  assert.equal(row.handlers.onMoveShouldSetPanResponder(null, g(5)), false);
  assert.equal(row.handlers.onMoveShouldSetPanResponder(null, g(-15, 40)), false);
  assert.equal(row.handlers.onMoveShouldSetPanResponder(null, g(-60, 3)), true);
  row.handlers.onPanResponderGrant(); row.handlers.onPanResponderMove(null, g(-200));
  assert.equal(row.offset, -88);
  row.handlers.onPanResponderRelease(null, g(-60)); assert.equal(row.offset, -88);
  row.remove.props.onPress(); assert.equal(row.deleted, 1);
  row.handlers.onPanResponderGrant(); row.handlers.onPanResponderRelease(null, g(70));
  assert.equal(row.offset, 0);
  row.handlers.onPanResponderGrant(); row.handlers.onPanResponderMove(null, g(-20));
  row.handlers.onPanResponderTerminate(); assert.equal(row.offset, 0);
});

test('desktop actions and accessibility reveal deletion; busy rows cannot capture gestures', () => {
  const row = mount({ platform: 'web' });
  const menu = row.foreground.props.children[1];
  menu.props.onPress(); assert.equal(row.offset, -88);
  menu.props.onPress(); assert.equal(row.offset, 0);
  row.foreground.props.onAccessibilityAction({ nativeEvent: { actionName: 'delete' } });
  assert.equal(row.deleted, 1);
  const busy = mount({ disabled: true, platform: 'web' });
  assert.equal(busy.remove.props.disabled, true);
  assert.equal(busy.foreground.props.children[1].props.disabled, true);
  assert.equal(busy.handlers.onMoveShouldSetPanResponder(null, { dx: -80, dy: 0 }), false);
  busy.foreground.props.onAccessibilityAction({ nativeEvent: { actionName: 'delete' } });
  assert.equal(busy.deleted, 0);
});
