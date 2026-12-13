import { model } from '@treehole/proto';

const storageKey = 'treehole.reply-sort';

export function initialReplySort(floor: string): model.Sort {
  // The floor cursor and its surrounding context use ascending order.
  if (floor !== '0') return model.Sort.SORTASC;
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === String(model.Sort.SORTASC)) return model.Sort.SORTASC;
    if (saved === String(model.Sort.SORTPOPULAR)) return model.Sort.SORTPOPULAR;
  } catch {
    // Browsing still works when storage is unavailable.
  }
  return model.Sort.SORTDESC;
}

export function rememberReplySort(sort: model.Sort) {
  try {
    window.localStorage.setItem(storageKey, String(sort));
  } catch {
    // The current thread keeps its in-memory selection.
  }
}
