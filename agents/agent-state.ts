import type { FileMemoryStore } from '@future-agi/omega-memory' with { 'resolution-mode': 'import' };

export async function loadAgentState<T>(
  store: FileMemoryStore,
  key: string,
  agentId: string,
  fallback: T
): Promise<T> {
  const record = (await store.list()).find(item => item.agentId === agentId && item.tags.includes(key));
  return record ? JSON.parse(record.content) as T : fallback;
}

export async function saveAgentState(
  store: FileMemoryStore,
  key: string,
  agentId: string,
  content: string
): Promise<void> {
  const record = (await store.list()).find(item => item.agentId === agentId && item.tags.includes(key));
  if (record) {
    await store.update(record.id, { content });
    return;
  }
  await store.put({
    scope: 'agent',
    agentId,
    tags: [key],
    importance: 0.5,
    content
  });
}
