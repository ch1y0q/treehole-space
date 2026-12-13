import { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Trash2, X } from 'lucide-react';
import type { TreeHoleClient } from '@treehole/api';

import { useProfile } from '../../forum-data';
import { formatDateTime, formatRelativeTime } from '../../shared/date';
import { EmptyState, LoadingState, RequestError } from '../../shared/ui/async-state';
import { Button } from '../../shared/ui/button';
import { useConfirm } from '../../shared/ui/confirm-sheet';
import { ToggleField } from '../../shared/ui/form-controls';
import { useToast } from '../../shared/ui/toast';
import {
  HISTORY_LIMIT,
  historyKey,
  readHistory,
  updateHistory,
  type ReadingHistory,
} from './reading-history';

export function HistoryPage({ client }: { readonly client: TreeHoleClient }) {
  const profile = useProfile(client);
  if (profile.isPending) return <LoadingState label="正在加载浏览历史…" />;
  if (profile.isError) return <RequestError error={profile.error} />;
  if (!profile.data.id) return <EmptyState label="无法确认当前账号，已暂停记录。" />;
  return <HistoryList key={profile.data.id} userId={profile.data.id} />;
}

function HistoryList({ userId }: { readonly userId: string }) {
  const [history, setHistory] = useState<ReadingHistory | null>(null);
  const confirm = useConfirm();
  const toast = useToast();

  useLayoutEffect(() => {
    // A Back navigation can flush the last scroll as the thread unmounts.
    // Read after that cleanup, before the first paint of the list.
    setHistory(readHistory(userId));
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === historyKey(userId)) setHistory(readHistory(userId));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [userId]);

  function change(update: (current: ReadingHistory) => ReadingHistory) {
    const next = updateHistory(userId, update);
    if (next) setHistory(next);
    else toast('保存失败，请检查浏览器的本地存储设置。');
  }

  async function clearHistory() {
    const ok = await confirm({
      title: '清空浏览历史？',
      description: '将删除此浏览器中当前账号的全部浏览记录和楼层进度。',
      confirmLabel: '清空',
      tone: 'danger',
    });
    if (ok) change((current) => ({ ...current, entries: [] }));
  }

  if (!history) return <EmptyState label="无法访问本地存储，请检查浏览器设置。" />;

  return (
    <section className="space-y-4 pt-3 lg:pt-0">
      <header className="flex items-center justify-between gap-3">
        <h2 className="m-0 flex items-baseline gap-2">
          <span className="sr-only text-[22px] font-semibold tracking-tight text-ink lg:not-sr-only">
            浏览历史
          </span>
          <span className="text-sm tabular-nums text-ink-muted">
            {history.entries.length} 个主题
          </span>
        </h2>
        {history.entries.length > 0 ? (
          <Button variant="ghost" size="sm" type="button" onClick={clearHistory}>
            <Trash2 size={14} aria-hidden="true" />
            清空历史
          </Button>
        ) : null}
      </header>

      <div className="rounded-xl bg-surface-muted/60 px-4">
        <ToggleField
          label="记录浏览历史和阅读进度"
          description={
            history.paused
              ? '已暂停记录，之前的历史仍可查看。'
              : `仅在此浏览器保存最近 ${HISTORY_LIMIT} 个主题，按账号分开记录。`
          }
          checked={!history.paused}
          onChange={(checked) => change((current) => ({ ...current, paused: !checked }))}
        />
      </div>

      {history.entries.length === 0 ? (
        <EmptyState label="暂无浏览记录。" />
      ) : (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {history.entries.map(({ threadId, title, floor, visitedAt }) => {
            const time = new Date(visitedAt).toISOString();
            const path = '/thread/' + threadId;
            return (
              <li key={threadId} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    to={path}
                    className="line-clamp-2 break-words text-[15px] font-semibold leading-6 text-ink hover:text-brand"
                  >
                    {title || '主题 #' + threadId}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-ink-subtle">
                    <span className="font-mono">#{threadId}</span>
                    <time dateTime={time} title={formatDateTime(time)}>
                      {formatRelativeTime(time)}
                    </time>
                    {floor ? (
                      <Link
                        to={path + '?floor=' + floor}
                        className="inline-flex min-h-8 items-center gap-1 font-medium text-brand hover:text-brand-strong"
                      >
                        <BookOpen size={14} aria-hidden="true" />
                        从第 {floor} 楼继续读
                      </Link>
                    ) : null}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  type="button"
                  className="size-10 p-0"
                  aria-label={`移除主题 #${threadId} 的浏览记录`}
                  title="移除浏览记录"
                  onClick={() =>
                    change((current) => ({
                      ...current,
                      entries: current.entries.filter((item) => item.threadId !== threadId),
                    }))
                  }
                >
                  <X size={16} aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
