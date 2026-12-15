import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { EMPTY_INPUT } from '@/engine/input';
import { useKeyboard } from './useKeyboard';

it('ignores auto-repeat after losing focus and accepts a fresh press', () => {
  const { result, unmount } = renderHook(useKeyboard);
  const wake = vi.fn();
  const unsubscribe = result.current.subscribe(wake);
  const press = (repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'ArrowLeft', repeat, cancelable: true,
  }));

  act(() => { press(); });
  expect(result.current.read(Infinity).arrowLeft).toBe(true);
  expect(wake).toHaveBeenCalledTimes(1);
  act(() => {
    window.dispatchEvent(new Event('blur'));
    press(true);
  });
  expect(result.current.read(Infinity)).toBe(EMPTY_INPUT);
  expect(wake).toHaveBeenCalledTimes(1);

  act(() => { press(); });
  expect(result.current.read(Infinity).arrowLeft).toBe(true);
  expect(wake).toHaveBeenCalledTimes(2);
  unsubscribe();
  unmount();
});
