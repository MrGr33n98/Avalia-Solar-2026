/**
 * Reconciliação de mensagens entre REST, WebSocket e estado otimista (Spec 034, G-CHAT-04).
 *
 * Regras:
 * - Uma mensagem do servidor é identificada por `id`; a otimista, por `client_message_id`.
 * - Resync (fetch, volta de foco, reconexão) faz merge e NUNCA descarta pendentes/falhas locais.
 * - Recibo de leitura só vale para os IDs informados pelo servidor e para mensagens próprias.
 */
export interface ReconcilableMessage {
  id: string | number;
  client_message_id?: string | null;
  sender: 'company' | 'user';
  sendStatus?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  read?: boolean;
  read_at?: string | null;
}

const isLocalOnly = (message: ReconcilableMessage) =>
  message.sendStatus === 'sending' || message.sendStatus === 'failed';

function sameMessage(a: ReconcilableMessage, b: ReconcilableMessage) {
  if (a.id === b.id) return true;
  return Boolean(a.client_message_id && a.client_message_id === b.client_message_id);
}

/** Insere ou atualiza uma mensagem vinda do servidor (ACK REST ou evento WS). */
export function upsertMessage<T extends ReconcilableMessage>(current: T[], incoming: T): T[] {
  const index = current.findIndex((message) => sameMessage(message, incoming));
  if (index === -1) return [...current, incoming];
  const next = current.slice();
  next[index] = { ...current[index], ...incoming };
  return next;
}

/**
 * Merge do histórico do servidor com o estado local: o servidor é a verdade para as mensagens
 * que ele conhece; pendentes e falhas locais sem correspondente permanecem no fim.
 */
export function mergeServerHistory<T extends ReconcilableMessage>(current: T[], server: T[]): T[] {
  const merged = server.map((serverMessage) => {
    const local = current.find((message) => sameMessage(message, serverMessage));
    return local ? { ...local, ...serverMessage } : serverMessage;
  });
  const pending = current.filter(
    (message) => isLocalOnly(message) && !server.some((serverMessage) => sameMessage(message, serverMessage))
  );
  return [...merged, ...pending];
}

/** Aplica recibo de leitura somente aos IDs confirmados e às mensagens do próprio comprador. */
export function applyReadReceipt<T extends ReconcilableMessage>(
  current: T[],
  messageIds: Array<string | number> | undefined,
  readAt: string | null | undefined
): T[] {
  if (!messageIds?.length) return current;
  const ids = new Set(messageIds.map(String));
  return current.map((message) =>
    message.sender === 'user' && ids.has(String(message.id))
      ? { ...message, read: true, read_at: readAt ?? null, sendStatus: 'read' }
      : message
  );
}

/** Distância (px) do fim da timeline abaixo da qual consideramos o usuário "no fim". */
export const NEAR_BOTTOM_PX = 120;

export function isNearBottom(element: Pick<HTMLElement, 'scrollHeight' | 'scrollTop' | 'clientHeight'>) {
  return element.scrollHeight - element.scrollTop - element.clientHeight <= NEAR_BOTTOM_PX;
}
