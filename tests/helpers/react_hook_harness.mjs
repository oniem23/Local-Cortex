// Minimal synchronous hook/effect harness. It deliberately does not emulate React DOM.
// Tests must explicitly render, flush effects and simulate cleanup; browser proof is separate.
let state = [],
  cursor = 0,
  effects = [],
  pending = [];
export const reset = () => {
  state = [];
  cursor = 0;
  effects = [];
  pending = [];
};
export const begin = () => {
  cursor = 0;
  pending = [];
};
export function useState(initial) {
  const index = cursor++;
  if (!(index in state)) state[index] = typeof initial === "function" ? initial() : initial;
  return [
    state[index],
    (next) => {
      state[index] = typeof next === "function" ? next(state[index]) : next;
    },
  ];
}
export function useRef(initial) {
  const index = cursor++;
  return (state[index] ||= { current: initial });
}
export function useEffect(callback, deps) {
  const index = cursor++,
    old = effects[index];
  if (!old || !deps || !old.deps || deps.some((value, j) => value !== old.deps[j]))
    pending.push(index);
  effects[index] = { callback, deps, cleanup: old?.cleanup };
}
export function flush() {
  for (const index of pending) {
    effects[index].cleanup?.();
    effects[index].cleanup = effects[index].callback();
  }
  pending = [];
}
export function cleanup() {
  for (const effect of effects) effect?.cleanup?.();
}
export function strictSetup() {
  for (const effect of effects) if (effect) effect.cleanup = effect.callback();
}

let idSequence = 0;
export function useId() {
  const value = useRef(null);
  if (value.current === null) value.current = `synthetic-hook-${++idSequence}`;
  return value.current;
}
