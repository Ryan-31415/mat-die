import type { Recording } from '@/hooks/ai/ml/records';

export const MAX_RECORD_MIB = 64;

export interface Summary {
  match: string;
  mode: Recording['mode'];
  characters: Recording['characters'];
  bytes: number;
  end: Recording['end'];
}

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('mat-die-training-v1', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('rounds', { keyPath: ['match', 'round', 'part'] }).createIndex('match', 'match');
      request.result.createObjectStore('matches', { keyPath: 'match' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  });
}

async function transaction<T>(write: boolean, run: (rounds: IDBObjectStore, matches: IDBObjectStore, result: (value: T) => void) => void) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['rounds', 'matches'], write ? 'readwrite' : 'readonly');
      let value: T;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(tx.error);
      run(tx.objectStore('rounds'), tx.objectStore('matches'), v => { value = v; });
    });
  } finally { db.close(); }
}

// A chunk and its summary commit together. add() never replaces an earlier chunk.
export function saveChunk(record: Recording) {
  const bytes = new Blob([JSON.stringify(record) + '\n']).size;
  return transaction<boolean>(true, (rounds, matches, result) => {
    // A read-write transaction serializes quota checks across tabs. Read
    // compact summaries only, never an older match's observation stream.
    const lookup = matches.getAll();
    lookup.onsuccess = () => {
      const list: Summary[] = lookup.result;
      if (list.reduce((n, m) => n + m.bytes, bytes) > MAX_RECORD_MIB * 1024 ** 2) return result(false);
      const previous = list.find(m => m.match === record.match);
      rounds.add(record);
      matches.put({ match: record.match, mode: record.mode, characters: record.characters,
        end: record.end, bytes: bytes + (previous?.bytes ?? 0) } satisfies Summary);
      result(true);
    };
  }).then(saved => {
    if (!saved) throw new DOMException('Recording budget exceeded', 'QuotaExceededError');
  });
}

export const listMatches = () => transaction<Summary[]>(false, (_, matches, result) => {
  const lookup = matches.getAll();
  lookup.onsuccess = () => result(lookup.result);
});

export const removeMatch = (match: string) => transaction<void>(true, (rounds, matches) => {
  const cursor = rounds.index('match').openKeyCursor(IDBKeyRange.only(match));
  cursor.onsuccess = () => {
    if (!cursor.result) return;
    rounds.delete(cursor.result.primaryKey);
    cursor.result.continue();
  };
  matches.delete(match);
});

export async function exportMatches(ids: string[]) {
  const lines: BlobPart[] = [];
  for (const id of ids) {
    await transaction<void>(false, rounds => {
      const cursor = rounds.index('match').openCursor(IDBKeyRange.only(id));
      cursor.onsuccess = () => {
        if (!cursor.result) return;
        lines.push(JSON.stringify(cursor.result.value) + '\n');
        cursor.result.continue();
      };
    });
  }
  const url = URL.createObjectURL(new Blob(lines, { type: 'application/x-ndjson' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mat-die-training-' + Date.now() + '.jsonl';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
