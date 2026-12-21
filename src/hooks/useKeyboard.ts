import { KEY_BINDINGS } from '@/game/controls';
import { useEffect,useState } from 'react';
import { createInputBuffer } from '@/engine/input';

export type { KeyboardState } from '@/engine/input';

export function useKeyboard() {
  const [keyboard] = useState(() => {
    const buffer = createInputBuffer();
    const listeners = new Set<() => void>();
    return {
      ...buffer,
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
      notify() {
        listeners.forEach(listener => listener());
      },
    };
  });

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const key = KEY_BINDINGS.get(event.key.toLowerCase());
      if (!key) return;
      const down = event.type === 'keydown';
      if (down) event.preventDefault();
      if (down && event.repeat) return;
      if (keyboard.push(key, down, performance.now())) keyboard.notify();
    };
    window.addEventListener('keydown', handle);
    window.addEventListener('keyup', handle);
    window.addEventListener('blur', keyboard.clear);
    return () => {
      window.removeEventListener('keydown', handle);
      window.removeEventListener('keyup', handle);
      window.removeEventListener('blur', keyboard.clear);
    };
  }, [keyboard]);

  return keyboard;
}
