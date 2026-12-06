import { dashboardText } from '@/lib/i18n/dashboard-copy';
import type { Locale } from '@/lib/i18n/navigation';

const locales = ['en', 'es', 'pt-PT', 'zh-CN'];
const labels: Record<string, string[]> = {
  'Favoritos': ['Favorites','Favoritos','Favoritos','收藏'],
  'Todos': ['All','Todos','Todos','全部'],
  'Empresas': ['Companies','Empresas','Empresas','企业'],
  'Produtos': ['Products','Productos','Produtos','产品'],
  'Buscar nos favoritos': ['Search favorites','Buscar favoritos','Pesquisar favoritos','搜索收藏'],
  'Salve empresas e produtos para consultar depois.': ['Save companies and products for later.','Guarda empresas y productos para después.','Guarde empresas e produtos para consultar depois.','保存企业和产品以供日后查看。'],
  'Mais recentes': ['Newest','Más recientes','Mais recentes','最新'],
  'Mais antigos': ['Oldest','Más antiguos','Mais antigos','最早'],
  'Ordenar': ['Sort','Ordenar','Ordenar','排序'],
  'Lista': ['List','Lista','Lista','列表'],
  'Grade': ['Grid','Cuadrícula','Grelha','网格'],
  'Anterior': ['Previous','Anterior','Anterior','上一页'],
  'Próxima': ['Next','Siguiente','Seguinte','下一页'],
  'Página': ['Page','Página','Página','页'],
  'Resultados': ['Results','Resultados','Resultados','结果'],
  'Carregando favoritos': ['Loading favorites','Cargando favoritos','A carregar favoritos','正在加载收藏'],
  'Não foi possível carregar favoritos': ['Could not load favorites','No se pudieron cargar los favoritos','Não foi possível carregar os favoritos','无法加载收藏'],
  'Tentar novamente': ['Try again','Intentar de nuevo','Tentar novamente','重试'],
  'Nenhum resultado': ['No results','Sin resultados','Sem resultados','没有结果'],
  'Limpar filtros': ['Clear filters','Borrar filtros','Limpar filtros','清除筛选'],
  'Nenhum favorito ainda': ['No favorites yet','Aún no hay favoritos','Ainda sem favoritos','暂无收藏'],
  'Salve empresas e produtos que chamaram sua atenção para encontrá-los rapidamente depois.': ['Save companies and products to find them again later.','Guarda empresas y productos para encontrarlos después.','Guarde empresas e produtos para encontrá-los mais tarde.','保存企业和产品，以便日后快速查找。'],
  'Explorar empresas': ['Explore companies','Explorar empresas','Explorar empresas','探索企业'],
  'Explorar produtos': ['Explore products','Explorar productos','Explorar produtos','探索产品'],
  'Ver produto': ['View product','Ver producto','Ver produto','查看产品'],
  'Ver perfil': ['View profile','Ver perfil','Ver perfil','查看资料'],
  'Sem avaliações': ['No reviews','Sin reseñas','Sem avaliações','暂无评价'],
  'Localização não informada': ['Location unavailable','Ubicación no disponible','Localização indisponível','位置未知'],
  'Imagem indisponível': ['Image unavailable','Imagen no disponible','Imagem indisponível','图片不可用'],
  'Sob consulta': ['On request','A consultar','Sob consulta','询价'],
  'A partir de': ['From','Desde','A partir de','起'],
  'Salve e acesse seus favoritos': ['Save and access your favorites','Guarda y accede a tus favoritos','Guarde e aceda aos seus favoritos','保存并访问收藏'],
  'Faça login para consultar suas empresas e produtos solares favoritos salvos em qualquer dispositivo.': ['Sign in to access your saved companies and products on any device.','Inicia sesión para acceder a tus empresas y productos guardados desde cualquier dispositivo.','Inicie sessão para aceder às empresas e produtos guardados em qualquer dispositivo.','登录后即可在任意设备查看已收藏的企业和产品。'],
  'Acompanhe empresas verificadas e avaliações reais': ['Follow verified companies and real reviews','Sigue empresas verificadas y reseñas reales','Acompanhe empresas verificadas e avaliações reais','关注已验证企业和真实评价'],
  'Compare equipamentos e soluções para o seu telhado': ['Compare equipment and solutions','Compara equipos y soluciones','Compare equipamentos e soluções','比较设备和解决方案'],
  'Peça orçamentos com 1 clique quando estiver pronto': ['Request quotes when ready','Solicita presupuestos cuando estés listo','Peça orçamentos quando estiver pronto','准备好后请求报价'],
  'Entrar para ver meus favoritos': ['Sign in to see favorites','Entrar para ver favoritos','Entrar para ver favoritos','登录查看收藏'],
  'Criar uma conta': ['Create an account','Crear una cuenta','Criar uma conta','创建账户'],
  'Quer continuar pesquisando antes de entrar?': ['Continue exploring before signing in?','¿Quieres seguir explorando antes de entrar?','Quer continuar a pesquisar antes de entrar?','登录前继续探索？'],
};
export function favoritesText(locale: Locale, source: string): string {
  return labels[source]?.[locales.indexOf(locale)] ?? dashboardText(locale, source);
}
