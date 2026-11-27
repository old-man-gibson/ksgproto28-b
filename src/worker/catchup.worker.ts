/**
 * Offline catch-up in a Web Worker. It calls `catchUpRun`, the function the
 * tests call, over the same system list the page uses. State goes in and
 * comes out as a save envelope, with the ticks run, the holder that stopped
 * the run and the bonus bank at that stop for the offline summary
 * (`src/ui/offline.ts`). There is no other hand-over step.
 */
import { catchUpRun } from '../kernel';
import { systems } from '../systems';
import { bankAtHold } from '../ui/offline';
import type { CatchUpReply, CatchUpRequest } from './messages';

const reply = (message: CatchUpReply) => self.postMessage(message);

self.onmessage = (event: MessageEvent<CatchUpRequest>) => {
  try {
    const result = catchUpRun({
      systems,
      ...event.data,
      onProgress: (done) => reply({ kind: 'progress', done }),
      atHold: bankAtHold,
    });
    reply({ kind: 'done', result });
  } catch (err) {
    reply({ kind: 'error', error: (err as Error).message });
  }
};
