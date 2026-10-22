import { useRef, useState } from 'react';

// Helpers so a context only redraws the screens that use it when something in
// it actually changed. React redraws every user of a context whenever its value
// is a new object, even one with the same contents.

// The same object as last time if every field is still the same (===).
export function useStableValue(value) {
  const previous = useRef(value);
  const old = previous.current;
  const keys = Object.keys(value);
  const same = old !== value && keys.length === Object.keys(old).length
    && keys.every((key) => Object.is(old[key], value[key]));
  if (!same) previous.current = value;
  return previous.current;
}

// Functions that never change identity but always run the latest version, for
// actions like startWalk or createClaim (which read the current state when called).
export function useStableActions(actions) {
  const latest = useRef(actions);
  latest.current = actions;
  const [stable] = useState(() => Object.fromEntries(
    Object.keys(actions).map((name) => [name, (...args) => latest.current[name](...args)]),
  ));
  return stable;
}
