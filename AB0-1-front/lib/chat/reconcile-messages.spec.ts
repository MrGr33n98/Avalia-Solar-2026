import {
  applyReadReceipt,
  isNearBottom,
  mergeServerHistory,
  upsertMessage,
  type ReconcilableMessage,
} from './reconcile-messages';

type Msg = ReconcilableMessage & { text: string };

const server = (id: number, text: string, extra: Partial<Msg> = {}): Msg => ({
  id,
  text,
  sender: 'company',
  sendStatus: 'sent',
  ...extra,
});

// Spec 034 — G-CHAT-04
describe('mergeServerHistory', () => {
  it('preserva mensagens pendentes e com falha que o servidor ainda não conhece', () => {
    const local: Msg[] = [
      server(1, 'oi'),
      { id: 'temp-1', client_message_id: 'c-1', sender: 'user', text: 'pendente', sendStatus: 'sending' },
      { id: 'temp-2', client_message_id: 'c-2', sender: 'user', text: 'falhou', sendStatus: 'failed' },
    ];
    const merged = mergeServerHistory(local, [server(1, 'oi'), server(2, 'nova da empresa')]);
    expect(merged.map((m) => m.text)).toEqual(['oi', 'nova da empresa', 'pendente', 'falhou']);
  });

  it('substitui a otimista quando o servidor devolve o mesmo client_message_id', () => {
    const local: Msg[] = [
      { id: 'temp-1', client_message_id: 'c-1', sender: 'user', text: 'olá', sendStatus: 'sending' },
    ];
    const merged = mergeServerHistory(local, [
      server(10, 'olá', { client_message_id: 'c-1', sender: 'user' }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toEqual(expect.objectContaining({ id: 10, sendStatus: 'sent' }));
  });

  it('não mantém mensagens já confirmadas que sumiram do servidor', () => {
    const merged = mergeServerHistory([server(1, 'antiga')], [server(2, 'atual')]);
    expect(merged.map((m) => m.id)).toEqual([2]);
  });
});

describe('upsertMessage', () => {
  it('não duplica quando ACK REST e evento WS chegam para a mesma mensagem', () => {
    let state: Msg[] = [
      { id: 'temp-1', client_message_id: 'c-1', sender: 'user', text: 'x', sendStatus: 'sending' },
    ];
    state = upsertMessage(state, server(5, 'x', { client_message_id: 'c-1', sender: 'user' }));
    state = upsertMessage(state, server(5, 'x', { client_message_id: 'c-1', sender: 'user' }));
    expect(state).toHaveLength(1);
    expect(state[0].id).toBe(5);
  });

  it('acrescenta mensagens novas no fim', () => {
    expect(upsertMessage([server(1, 'a')], server(2, 'b')).map((m) => m.id)).toEqual([1, 2]);
  });
});

describe('applyReadReceipt', () => {
  const state: Msg[] = [
    server(1, 'empresa'),
    server(2, 'minha', { sender: 'user' }),
    server(3, 'minha 2', { sender: 'user' }),
  ];

  it('marca como lidas apenas as mensagens próprias com ID confirmado', () => {
    const next = applyReadReceipt(state, [1, 2], '2026-12-01T10:00:00Z');
    expect(next[0].sendStatus).toBe('sent');
    expect(next[1]).toEqual(expect.objectContaining({ sendStatus: 'read', read: true }));
    expect(next[2].sendStatus).toBe('sent');
  });

  it('ignora recibos sem IDs (não presume leitura de tudo)', () => {
    expect(applyReadReceipt(state, [], '2026-12-01T10:00:00Z')).toBe(state);
    expect(applyReadReceipt(state, undefined, null)).toBe(state);
  });
});

describe('isNearBottom', () => {
  it('detecta quando o usuário está no fim ou lendo mensagens antigas', () => {
    expect(isNearBottom({ scrollHeight: 2000, scrollTop: 1500, clientHeight: 450 })).toBe(true);
    expect(isNearBottom({ scrollHeight: 2000, scrollTop: 200, clientHeight: 450 })).toBe(false);
  });
});
