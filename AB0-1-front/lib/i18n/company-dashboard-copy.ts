import type { Locale } from './navigation';

export type CompanyDashboardTranslations = readonly [string, string, string, string];

const TARGETS: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

export const COMPANY_DASHBOARD_COPY: Record<string, CompanyDashboardTranslations> = {
  // Core shared actions & navigation
  'Voltar ao painel': ['Back to dashboard', 'Volver al panel', 'Voltar ao painel', '返回控制台'],
  'Voltar ao Dashboard': ['Back to dashboard', 'Volver al panel', 'Voltar ao painel', '返回控制台'],
  'Recarregar': ['Reload', 'Recargar', 'Recarregar', '重新加载'],
  'Recarregar Dashboard': ['Reload Dashboard', 'Recargar panel', 'Recarregar painel', '重新加载控制台'],
  'Cancelar': ['Cancel', 'Cancelar', 'Cancelar', '取消'],
  'Salvar': ['Save', 'Guardar', 'Guardar', '保存'],
  'Salvar alterações': ['Save changes', 'Guardar cambios', 'Guardar alterações', '保存更改'],
  'Salvando...': ['Saving...', 'Guardando...', 'A guardar...', '正在保存…'],
  'Salvo': ['Saved', 'Guardado', 'Guardado', '已保存'],
  'Processando...': ['Processing...', 'Procesando...', 'A processar...', '正在处理…'],
  'Carregando...': ['Loading...', 'Cargando...', 'A carregar...', '正在加载…'],
  'Atualizar': ['Refresh', 'Actualizar', 'Atualizar', '刷新'],
  'Exportar': ['Export', 'Exportar', 'Exportar', '导出'],
  'Filtrar': ['Filter', 'Filtrar', 'Filtrar', '筛选'],
  'Buscar': ['Search', 'Buscar', 'Pesquisar', '搜索'],
  'Editar': ['Edit', 'Editar', 'Editar', '编辑'],
  'Excluir': ['Delete', 'Eliminar', 'Eliminar', '删除'],
  'Remover': ['Remove', 'Quitar', 'Remover', '移除'],
  'Adicionar': ['Add', 'Añadir', 'Adicionar', '添加'],
  'Criar': ['Create', 'Crear', 'Criar', '创建'],
  'Fechar': ['Close', 'Cerrar', 'Fechar', '关闭'],
  'Entendido': ['Got it', 'Entendido', 'Compreendido', '知道了'],
  'Continuar': ['Continue', 'Continuar', 'Continuar', '继续'],
  'Publicar': ['Publish', 'Publicar', 'Publicar', '发布'],
  'Publicando...': ['Publishing...', 'Publicando...', 'A publicar...', '正在发布…'],
  'Publicado': ['Published', 'Publicado', 'Publicado', '已发布'],
  'Pronto': ['Ready', 'Listo', 'Pronto', '就绪'],
  'Ativo': ['Active', 'Activo', 'Ativo', '活跃'],
  'Inativo': ['Inactive', 'Inactivo', 'Inativo', '停用'],
  'Pendente': ['Pending', 'Pendiente', 'Pendente', '待处理'],
  'Aprovado': ['Approved', 'Aprobado', 'Aprovado', '已批准'],
  'Rejeitado': ['Rejected', 'Rechazado', 'Rejeitado', '已拒绝'],
  'Todas': ['All', 'Todas', 'Todas', '全部'],
  'Todos': ['All', 'Todos', 'Todos', '全部'],
  'Novo': ['New', 'Nuevo', 'Novo', '新建'],
  'Nova': ['New', 'Nueva', 'Nova', '新建'],
  'Ver detalhes': ['View details', 'Ver detalles', 'Ver detalhes', '查看详情'],
  'Ver todos': ['View all', 'Ver todos', 'Ver todos', '查看全部'],
  'Fazer Upgrade': ['Upgrade', 'Mejorar plan', 'Fazer upgrade', '升级套餐'],
  'Limpar filtros': ['Clear filters', 'Limpiar filtros', 'Limpar filtros', '清除筛选'],
  'Erro desconhecido': ['Unknown error', 'Error desconocido', 'Erro desconhecido', '未知错误'],
  'Tente novamente': ['Try again', 'Inténtalo de nuevo', 'Tente novamente', '请重试'],
};

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

export function companyDashboardText(
  locale: Locale,
  source: string,
  params?: Record<string, string | number>
): string {
  const index = TARGETS.indexOf(locale);
  const translated =
    index >= 0 && Object.prototype.hasOwnProperty.call(COMPANY_DASHBOARD_COPY, source)
      ? COMPANY_DASHBOARD_COPY[source][index] || source
      : source;
  return interpolate(translated, params);
}
