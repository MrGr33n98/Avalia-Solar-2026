export type NativeMessage = {
  id: number; client_message_id?: string | null; body: string;
  sender_type: 'Company' | 'User' | 'Bot' | 'System'; sender_name?: string | null;
  created_at: string; attachments?: Array<{ id: number; filename: string; url: string; content_type: string }>;
  status?: 'sending' | 'sent' | 'read' | 'failed';
};
/** Merge pages, resyncs and optimistic messages without losing pending failures. */
export function mergeNativeMessages(current: NativeMessage[], incoming: NativeMessage[]): NativeMessage[] {
  const result = [...current];
  for (const next of incoming) {
    const index = result.findIndex(m => m.id === next.id || (!!next.client_message_id && m.client_message_id === next.client_message_id));
    if (index < 0) result.push(next);
    else {
      const old = result[index];
      // A delayed snapshot must not downgrade a confirmed server message.
      if (old.id > 0 && next.id < 0) continue;
      result[index] = { ...old, ...next, status: old.status === 'read' && next.status === 'sent' ? 'read' : next.status };
    }
  }
  return result.sort((a,b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id);
}
