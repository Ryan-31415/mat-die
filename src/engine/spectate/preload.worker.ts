import { createSpectateSession } from './session';
import type { SpectateConfig } from './config';

self.onmessage = (event: MessageEvent<SpectateConfig>) => {
  const session = createSpectateSession(event.data);
  let lastPublish = 0;
  const advance = () => {
    try {
      for (let i = 0; i < 60 && !session.finished; i++) session.step();
      const now = performance.now();
      if (session.finished || now - lastPublish >= 500) {
        self.postMessage({ replay: session.replay(), done: session.finished });
        lastPublish = now;
      }
      if (!session.finished) setTimeout(advance, 0);
    } catch {
      self.postMessage({ error: true });
    }
  };
  advance();
};
