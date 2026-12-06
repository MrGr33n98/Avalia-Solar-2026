import { mergeNativeMessages, type NativeMessage } from './native-messages';
const msg: NativeMessage = { id: -1, client_message_id: 'key', body: 'Oi', sender_type: 'Company', created_at: '2026-12-05T12:00:00Z', status: 'failed' };
describe('native inbox reconciliation', () => {
 it('preserves failed messages during resync', () => expect(mergeNativeMessages([msg], [])).toEqual([msg]));
 it('reconciles repeated ACK with same client id', () => {
   const ack: NativeMessage = { ...msg, id: 42, status: 'sent' };
   expect(mergeNativeMessages(mergeNativeMessages([msg], [ack]), [ack])).toEqual([ack]);
 });
 it('keeps confirmed message against stale optimistic retry', () => {
   const ack: NativeMessage = { ...msg, id: 42, status: 'sent' };
   expect(mergeNativeMessages([ack], [msg])).toEqual([ack]);
 });
});
