# Spec 034 — Arquitetura de mensageria

## AS-IS (confirmado em `e1adf21c1`)

| Peça | Local | Observação |
|---|---|---|
| Chat global | `AB0-1-front/app/chat/ChatClient.tsx` + `app/chat/components/{ConversationList,MessageTimeline,MessageComposer,RightChatSidebar}.tsx` | Motor 1 |
| Chat da proposta | `AB0-1-front/components/reviewer/proposals/ProposalConversation.tsx` | **Motor 2**: consumer ActionCable, fetch e estado próprios (G-CHAT-03) |
| Widget flutuante | `components/chat/GlobalChatWidget.tsx`, `components/chat/floating/*` | Bloqueado via `lib/communication-surface-manager` quando há chat embutido |
| Canal | `AB0-1-back/app/channels/conversation_channel.rb` | Autoriza por `Conversation#accessible_by?` |
| Criação | `POST /api/v1/conversations` | `find_or_initialize_by(user_id, company_id)`; vincula a proposta via `link_proposal!` após `MarketplaceProposalPolicy#conversation?` |
| Mensagens | `GET/POST /api/v1/conversations/:id/messages` | O **GET chama `mark_read_for!`** (G-CHAT-06); o POST é idempotente por `client_message_id` |

## TO-BE

1. **Um motor:** `useConversationEngine(conversationId)`, extraído do `ChatClient` e consumido pelo chat global e pelo da proposta.
2. **Store normalizado:** `byConversation[conversation_id].messages`, indexado por `message_id` e por `client_message_id` (pendentes).
3. **Reconciliação:** uma resposta REST ou um evento WS com o mesmo `client_message_id` substitui a pendente. O resync (fetch, foco, reconexão) faz *merge* e nunca apaga as pendentes.
4. **Retry:** reutiliza o mesmo `client_message_id`.
5. **Conexão:** estados `connecting | connected | disconnected | rejected`; na reconexão, resync desde o último `message_id`.
6. **Efeitos explícitos:** abrir a tela só consulta. Criar conversa, vincular proposta e marcar leitura são ações explícitas. A migração é backward compatible: um parâmetro `mark_read=false` no GET vira default para novos clientes, e app mobile e inbox seguem funcionando.
7. **Modelo preservado:** uma conversa por comprador e empresa, com N propostas vinculadas; a proposta focal é contexto de UI, não atributo de cada mensagem.

## Fora de escopo

Presença online, "entregue" e "lido" sem evento real do backend.
