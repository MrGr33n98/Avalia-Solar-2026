import ForbiddenPageClient from './ForbiddenPageClient';

export const metadata = {
  title: 'Acesso Não Autorizado | Avalia Solar',
  description: 'Sua conta não possui permissão para acessar esta superfície de produto.',
};


export default function ForbiddenPage() {
  return <ForbiddenPageClient />;
}
