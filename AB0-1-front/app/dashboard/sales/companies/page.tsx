import { permanentRedirect } from 'next/navigation';

// /companies e /accounts mostravam a mesma tela; /accounts é a rota canônica usada pelo
// menu, pela navegação mobile e pelo detalhe /accounts/[id].
export default function SalesCompaniesPage() {
  permanentRedirect('/dashboard/sales/accounts');
}
