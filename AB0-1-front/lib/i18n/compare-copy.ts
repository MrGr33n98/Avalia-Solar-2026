import type { Locale } from './navigation';

const TARGETS: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
export const COMPARE_COPY: Record<string, readonly string[]> = {
  "Institucional": ["Institutional","Institucional","Institucional","机构信息"],
  "Ampliar imagem": ["Enlarge image","Ampliar imagen","Ampliar imagem","放大图片"],
  "Explorar este atributo": ["Explore this attribute","Explorar este atributo","Explorar este atributo","探索此属性"],
  "Família técnica": ["Technical family","Familia técnica","Família técnica","技术类别"],
  "Todas as famílias": ["All families","Todas las familias","Todas as famílias","所有类别"],
  "Painéis solares": ["Solar panels","Paneles solares","Painéis solares","太阳能组件"],
  "Inversores": ["Inverters","Inversores","Inversores","逆变器"],
  "Baterias": ["Batteries","Baterías","Baterias","电池"],
  "Wallbox": ["Wallbox","Wallbox","Wallbox","壁挂式充电桩"],
  "Carregadores rápidos": ["Fast chargers","Cargadores rápidos","Carregadores rápidos","快速充电桩"],
  "Software OCPP": ["OCPP software","Software OCPP","Software OCPP","OCPP 软件"],
  "Filtro técnico indisponível": ["Technical filter unavailable","Filtro técnico no disponible","Filtro técnico indisponível","技术筛选不可用"],
  "Esta família técnica não está habilitada neste ambiente. A consulta não foi aplicada.": ["This technical family is not enabled here. The query was not applied.","Esta familia técnica no está habilitada aquí. La consulta no se aplicó.","Esta família técnica não está ativa neste ambiente. A consulta não foi aplicada.","此环境尚未启用该技术类别，查询未应用。"],
  "Evidência revogada": ["Revoked evidence","Evidencia revocada","Evidência revogada","证据已撤销"],
  "Evidência divergente": ["Conflicting evidence","Evidencia contradictoria","Evidência divergente","证据存在冲突"],
  "Catálogo": ["Catalog","Catálogo","Catálogo","目录"],
  "Produtos favoritos": ["Favorite products","Productos favoritos","Produtos favoritos","收藏产品"],
  "Entre para descobrir seus produtos favoritos.": ["Sign in to explore your favorite products.","Inicia sesión para explorar tus productos favoritos.","Inicie sessão para explorar os seus produtos favoritos.","登录以浏览收藏的产品。"],
  "Entrar": ["Sign in","Iniciar sesión","Iniciar sessão","登录"],
  "Não foi possível carregar favoritos.": ["Could not load favorites.","No se pudieron cargar los favoritos.","Não foi possível carregar os favoritos.","无法加载收藏。"],
  "Produto não está mais disponível no catálogo.": ["Product is no longer available in the catalog.","El producto ya no está disponible en el catálogo.","O produto já não está disponível no catálogo.","产品已不在目录中。"],
  "Não foi possível carregar o produto.": ["Could not load the product.","No se pudo cargar el producto.","Não foi possível carregar o produto.","无法加载产品。"],
  "Nenhum favorito disponível nesta página.": ["No favorites available on this page.","No hay favoritos disponibles en esta página.","Nenhum favorito disponível nesta página.","此页没有可用收藏。"],
  "Anterior": ["Previous","Anterior","Anterior","上一页"],
  "Próximo": ["Next","Siguiente","Seguinte","下一页"],
  "Seleção limpa": ["Selection cleared","Selección borrada","Seleção limpa","已清除选择"],
  "Desfazer": ["Undo","Deshacer","Anular","撤销"],
  "Capacidade e armazenamento": ["Capacity and storage","Capacidad y almacenamiento","Capacidade e armazenamento","容量与储能"],
  "Critérios técnicos": ["Technical criteria","Criterios técnicos","Critérios técnicos","技术指标"],
  "Origem das alternativas": ["Alternative source","Origen de alternativas","Origem das alternativas","备选来源"],
  "Mesma categoria": ["Same category","Misma categoría","Mesma categoria","同类别"],
  "Mesma marca": ["Same brand","Misma marca","Mesma marca","同品牌"],
  "Outros produtos da mesma marca. A compatibilidade não foi confirmada.": ["Other products from the same brand. Compatibility has not been confirmed.","Otros productos de la misma marca. No se ha confirmado la compatibilidad.","Outros produtos da mesma marca. A compatibilidade não foi confirmada.","同品牌的其他产品，兼容性尚未确认。"],
  "Atributos declarados em comum": ["Shared reported attributes","Atributos declarados en común","Atributos declarados em comum","共同申报属性"],
  "Características principais": ["Key specifications","Características principales","Características principais","主要规格"],
  "Imagem {count}": ["Image {count}","Imagen {count}","Imagem {count}","图片 {count}"],
  "Produtos da mesma categoria, marca ou empresa. A compatibilidade não foi confirmada.": ["Products in the same category, brand or company. Compatibility has not been confirmed.","Productos de la misma categoría, marca o empresa. No se ha confirmado la compatibilidad.","Produtos da mesma categoria, marca ou empresa. A compatibilidade não foi confirmada.","同类别、品牌或企业的产品，兼容性尚未确认。"],
  "Empresas relacionadas": ["Related companies","Empresas relacionadas","Empresas relacionadas","关联企业"],
  "Nenhuma empresa relacionada informada.": ["No related companies listed.","No se han indicado empresas relacionadas.","Nenhuma empresa relacionada indicada.","暂无关联企业。"],
  "Minimizar": ["Minimize","Minimizar","Minimizar","最小化"],
  "Gerenciar seleção": ["Manage selection","Gestionar selección","Gerir seleção","管理选择"],
  "Imagem indisponível": ["Image unavailable","Imagen no disponible","Imagem indisponível","图片不可用"],
  "Nenhuma diferença validada.": ["No validated differences.","No hay diferencias verificadas.","Nenhuma diferença validada.","暂无已验证的差异。"],
  "Especificações técnicas ainda não informadas para esta seleção.": ["Technical specifications have not been provided for this selection.","No se han indicado especificaciones técnicas para esta selección.","Ainda não foram indicadas especificações técnicas para esta seleção.","此选择尚无技术规格。"],
  "Não se aplica": ["Not applicable","No aplica","Não aplicável","不适用"],
  "Famílias técnicas diferentes: consulte os critérios aplicáveis a cada equipamento.": ["Different technical families: review the criteria applicable to each product.","Familias técnicas distintas: consulta los criterios aplicables a cada equipo.","Famílias técnicas diferentes: consulte os critérios aplicáveis a cada equipamento.","技术类别不同，请查看各设备适用的指标。"],
  "Família técnica ainda não confirmada para todos os equipamentos.": ["The technical family is not confirmed for all products.","La familia técnica no está confirmada para todos los equipos.","Família técnica ainda não confirmada para todos os equipamentos.","部分设备的技术类别尚未确认。"],
  "Visão geral": ["Overview","Vista general","Visão geral","概览"],
  "Buscar fabricante ou modelo": ["Search manufacturer or model","Buscar fabricante o modelo","Pesquisar fabricante ou modelo","搜索制造商或型号"],
  "Buscar": ["Search","Buscar","Pesquisar","搜索"],
  "Substituir produto": ["Replace product","Sustituir producto","Substituir produto","替换产品"],
  "Empresa associada ao produto": ["Company associated with the product","Empresa asociada al producto","Empresa associada ao produto","关联企业"],
  "Produto ativo no catálogo": ["Active catalog product","Producto activo en el catálogo","Produto ativo no catálogo","目录中的有效产品"],
  "Fornecedores autorizados ainda não informados.": ["No authorized suppliers listed yet.","Aún no se han indicado proveedores autorizados.","Ainda não foram indicados fornecedores autorizados.","暂无授权供应商信息。"],
  "Produtos da mesma categoria ou empresa. A compatibilidade não foi confirmada.": ["Products in the same category or from the same company. Compatibility has not been confirmed.","Productos de la misma categoría o empresa. No se ha confirmado la compatibilidad.","Produtos da mesma categoria ou empresa. A compatibilidade não foi confirmada.","同类别或同企业产品，兼容性尚未确认。"],
  "Comparar produtos": ["Compare products","Comparar productos","Comparar produtos","比较产品"],
  "Comparação completa": ["Full comparison","Comparación completa","Comparação completa","完整比较"],
  "Consulte os critérios técnicos lado a lado.": ["View technical criteria side by side.","Consulta los criterios técnicos en paralelo.","Consulte os critérios técnicos lado a lado.","并排查看技术指标。"],
  "Explorar produtos": ["Explore products","Explorar productos","Explorar produtos","浏览产品"],
  "Selecione de dois a quatro produtos ativos no catálogo.": ["Select two to four active products from the catalog.","Selecciona de dos a cuatro productos activos del catálogo.","Selecione dois a quatro produtos ativos no catálogo.","从目录中选择 2 至 4 个在售产品。"],
  "Comparar": ["Compare","Comparar","Comparar","比较"],
  "{count} de 4 produtos": ["{count} of 4 products","{count} de 4 productos","{count} de 4 produtos","已选 {count}/4 件产品"],
  "Comparar {name}": ["Compare {name}","Comparar {name}","Comparar {name}","比较 {name}"],
  "{count} produtos selecionados · Dados técnicos sem ranking patrocinado.": ["{count} products selected · Technical data without sponsored ranking.","{count} productos seleccionados · Datos técnicos sin clasificación patrocinada.","{count} produtos selecionados · Dados técnicos sem classificação patrocinada.","已选 {count} 件产品 · 技术数据不受赞助排名影响。"],
  "Selecione pelo menos dois produtos.": ["Select at least two products.","Selecciona al menos dos productos.","Selecione pelo menos dois produtos.","请至少选择两件产品。"],
  "Não foi possível carregar a comparação.": ["Could not load the comparison.","No se pudo cargar la comparación.","Não foi possível carregar a comparação.","无法加载比较。"],
  "Carregando comparação...": ["Loading comparison...","Cargando comparación...","A carregar comparação...","正在加载比较…"],
  "Mostrar critérios sem valores": ["Show criteria without values","Mostrar criterios sin valores","Mostrar critérios sem valores","显示无数值的指标"],
  "Todos os critérios": ["All criteria","Todos los criterios","Todos os critérios","所有指标"],
  "Diferenças validadas": ["Validated differences","Diferencias validadas","Diferenças validadas","已验证的差异"],
  "O que importa para você?": ["What matters to you?","¿Qué te importa más?","O que é importante para si?","您最关注什么？"],
  "Sem preferência": ["No preference","Sin preferencia","Sem preferência","无偏好"],
  "Potência e eficiência": ["Power and efficiency","Potencia y eficiencia","Potência e eficiência","功率与效率"],
  "Garantias e durabilidade": ["Warranties and durability","Garantías y durabilidad","Garantias e durabilidade","质保与耐久性"],
  "Garantia e durabilidade": ["Warranty and durability","Garantía y durabilidad","Garantia e durabilidade","质保与耐久性"],
  "Dimensões e peso": ["Dimensions and weight","Dimensiones y peso","Dimensões e peso","尺寸与重量"],
  "Dimensões e construção": ["Dimensions and construction","Dimensiones y construcción","Dimensões e construção","尺寸与结构"],
  "Desempenho térmico": ["Thermal performance","Rendimiento térmico","Desempenho térmico","热性能"],
  "Conectividade e proteção": ["Connectivity and protection","Conectividad y protección","Conectividade e proteção","连接与防护"],
  "Características elétricas": ["Electrical specifications","Características eléctricas","Características elétricas","电气参数"],
  "Outras especificações": ["Other specifications","Otras especificaciones","Outras especificações","其他规格"],
  "Tecnologia": ["Technology","Tecnología","Tecnologia","技术"],
  "Condições de medição não comprovadas": ["Unverified measurement conditions","Condiciones de medición no verificadas","Condições de medição não comprovadas","测量条件未经核实"],
  "Especificação ausente em algum produto": ["Specification missing for one or more products","Especificación ausente en algún producto","Especificação em falta num ou mais produtos","部分产品缺少该规格"],
  "Unidade não comprovada": ["Unverified unit","Unidad no verificada","Unidade não comprovada","单位未经核实"],
  "Unidades diferentes": ["Different units","Unidades diferentes","Unidades diferentes","单位不同"],
  "Valor desconhecido": ["Unknown value","Valor desconocido","Valor desconhecido","未知数值"],
  "Consultar ficha técnica": ["See datasheet","Consultar ficha técnica","Consultar ficha técnica","查看技术资料"],
  "Os critérios relevantes aparecem primeiro. Os dados e a comparabilidade não mudam.": ["Relevant criteria appear first. Data and comparability do not change.","Los criterios relevantes aparecen primero. Los datos y la comparabilidad no cambian.","Os critérios relevantes aparecem primeiro. Os dados e a comparabilidade não mudam.","相关指标优先显示，数据和可比性不变。"],
  "Valores informados sem evidência suficiente são apresentados apenas para consulta, sem conclusão de superioridade.": ["Reported values without sufficient evidence are for reference only, without a superiority conclusion.","Los valores sin evidencia suficiente se muestran solo como referencia, sin concluir superioridad.","Os valores sem evidência suficiente são apresentados apenas para consulta, sem concluir superioridade.","证据不足的数据仅供参考，不用于判断优劣。"],
  "Nenhum critério disponível neste modo.": ["No criteria available in this mode.","No hay criterios disponibles en este modo.","Nenhum critério disponível neste modo.","此模式下没有可用指标。"],
  "Fonte verificada": ["Verified source","Fuente verificada","Fonte verificada","已核实来源"],
  "Visualizar PDF": ["View PDF","Ver PDF","Visualizar PDF","查看 PDF"],
  "Pontos de garantia documentados": ["Documented warranty milestones","Hitos de garantía documentados","Pontos de garantia documentados","有文件支持的质保节点"],
  "Apenas pontos comprovados; sem projeção anual.": ["Verified milestones only; no annual projection.","Solo puntos comprobados; sin proyección anual.","Apenas pontos comprovados; sem projeção anual.","仅显示已核实节点，不进行年度推算。"],
  "Visualizador de datasheet": ["Datasheet viewer","Visor de ficha técnica","Visualizador de ficha técnica","数据表查看器"],
  "Visualização do datasheet": ["Datasheet preview","Vista previa de la ficha técnica","Pré-visualização da ficha técnica","数据表预览"],
  "Fechar documento": ["Close document","Cerrar documento","Fechar documento","关闭文档"],
  "Abrir PDF em nova aba": ["Open PDF in new tab","Abrir PDF en una pestaña nueva","Abrir PDF num novo separador","在新标签页打开 PDF"],
  "Se o navegador bloquear a visualização, abra a fonte em nova aba.": ["If the browser blocks the preview, open the source in a new tab.","Si el navegador bloquea la vista previa, abre la fuente en una pestaña nueva.","Se o navegador bloquear a visualização, abra a fonte num novo separador.","若浏览器阻止预览，请在新标签页打开来源。"],
  "Fornecedores dos produtos": ["Product suppliers","Proveedores de productos","Fornecedores dos produtos","产品供应商"],
  "Nenhum fornecedor autorizado informado.": ["No authorized supplier provided.","No se ha indicado ningún proveedor autorizado.","Nenhum fornecedor autorizado indicado.","暂无授权供应商信息。"],
  "Confirme disponibilidade e condições diretamente com o fornecedor.": ["Confirm availability and terms with the supplier.","Confirma la disponibilidad y las condiciones con el proveedor.","Confirme a disponibilidade e as condições com o fornecedor.","请直接与供应商确认供货及条件。"],
  "Encontrar fornecedores": ["Find suppliers","Encontrar proveedores","Encontrar fornecedores","查找供应商"],
  "Link copiado.": ["Link copied.","Enlace copiado.","Ligação copiada.","链接已复制。"],
  "Abra a comparação completa para copiar o endereço.": ["Open the full comparison to copy its URL.","Abre la comparación completa para copiar el enlace.","Abra a comparação completa para copiar o endereço.","打开完整比较以复制网址。"],
  "Explorar alternativas": ["Explore alternatives","Explorar alternativas","Explorar alternativas","探索其他选择"],
  "Selecione um equipamento": ["Select a product","Selecciona un equipo","Selecione um equipamento","选择设备"],
  "Outros produtos da mesma categoria. Não representa equivalência técnica, estoque ou compatibilidade.": ["Other products in the same category. This does not establish technical equivalence, stock or compatibility.","Otros productos de la misma categoría. No implica equivalencia técnica, existencias ni compatibilidad.","Outros produtos da mesma categoria. Não implica equivalência técnica, stock ou compatibilidade.","同类别其他产品，不代表技术等效、库存或兼容性。"],
  "Carregando alternativas...": ["Loading alternatives...","Cargando alternativas...","A carregar alternativas...","正在加载其他选择…"],
  "Não foi possível carregar alternativas.": ["Could not load alternatives.","No se pudieron cargar las alternativas.","Não foi possível carregar alternativas.","无法加载其他选择。"],
  "Nenhum outro produto retornado nesta consulta.": ["No other product returned by this query.","No se encontraron otros productos en esta consulta.","Nenhum outro produto devolvido nesta consulta.","本次查询未返回其他产品。"],
  "Adicionar à comparação": ["Add to comparison","Añadir a la comparación","Adicionar à comparação","加入比较"],
  "Explorar categoria completa": ["Explore full category","Explorar toda la categoría","Explorar categoria completa","浏览完整类别"],
  "Salvar comparação": ["Save comparison","Guardar comparación","Guardar comparação","保存比较"],
  "Comparações salvas": ["Saved comparisons","Comparaciones guardadas","Comparações guardadas","已保存的比较"],
  "Minhas comparações": ["My comparisons","Mis comparaciones","As minhas comparações","我的比较"],
  "Comparação salva na sua conta.": ["Comparison saved to your account.","Comparación guardada en tu cuenta.","Comparação guardada na sua conta.","比较已保存到您的账户。"],
  "Não foi possível salvar. Tente novamente.": ["Could not save. Try again.","No se pudo guardar. Inténtalo de nuevo.","Não foi possível guardar. Tente novamente.","无法保存，请重试。"],
  "Não foi possível carregar comparações salvas.": ["Could not load saved comparisons.","No se pudieron cargar las comparaciones guardadas.","Não foi possível carregar as comparações guardadas.","无法加载已保存的比较。"],
  "Não foi possível remover a comparação.": ["Could not remove the comparison.","No se pudo eliminar la comparación.","Não foi possível remover a comparação.","无法删除比较。"],
  "Nenhuma comparação salva nesta página.": ["No saved comparisons on this page.","No hay comparaciones guardadas en esta página.","Nenhuma comparação guardada nesta página.","此页面暂无已保存的比较。"],
  "{count} produtos": ["{count} products","{count} productos","{count} produtos","{count} 件产品"],
  "{count} indisponíveis": ["{count} unavailable","{count} no disponibles","{count} indisponíveis","{count} 件不可用"],
  "{year} anos": ["{year} years","{year} años","{year} anos","{year} 年"],
  "Remover {name}": ["Remove {name}","Eliminar {name}","Remover {name}","移除 {name}"],
  "Solicitar orçamento": ["Request a quote","Solicitar presupuesto","Pedir orçamento","申请报价"],
  "Ver produto": ["View product","Ver producto","Ver produto","查看产品"],
  "Fechar": ["Close","Cerrar","Fechar","关闭"],
  "Remover": ["Remove","Eliminar","Remover","移除"],
  "Excluir": ["Delete","Eliminar","Eliminar","删除"],
  "Abrir": ["Open","Abrir","Abrir","打开"],
  "Personalizar prioridades": ["Customize priorities","Personalizar prioridades","Personalizar prioridades","自定义优先事项"],
  "Escolha até três grupos. A ordem muda, não a pontuação das empresas.": ["Choose up to three groups. This changes their order, not company scores.","Elige hasta tres grupos. Cambia el orden, no la puntuación de las empresas.","Escolha até três grupos. A ordem muda, não a classificação das empresas.","最多选择三组。仅调整顺序，不改变企业评分。"],
  "Seções exploradas: {count} de {max}": ["Sections explored: {count} of {max}","Secciones exploradas: {count} de {max}","Secções exploradas: {count} de {max}","已查看 {count}/{max} 个部分"],
  "{count} diferenças · {known}/{max} completos": ["{count} differences · {known}/{max} complete","{count} diferencias · {known}/{max} completos","{count} diferenças · {known}/{max} completos","{count} 项差异 · {known}/{max} 项完整"],
  "Próximo critério": ["Next criterion","Siguiente criterio","Próximo critério","下一项标准"],
  "Ver resumo da comparação": ["View comparison summary","Ver resumen de la comparación","Ver resumo da comparação","查看比较摘要"],
  "Substituir empresa": ["Replace company","Sustituir empresa","Substituir empresa","替换企业"],
  "Escolha uma empresa para substituir.": ["Choose a company to replace.","Elige una empresa para sustituir.","Escolha uma empresa para substituir.","选择要替换的企业。"],
  "Comparação": ["Comparison","Comparación","Comparação","比较"],
  "Resumo": ["Summary","Resumen","Resumo","摘要"],
  "Diferenças": ["Differences","Diferencias","Diferenças","差异"],
  "Modo de comparação": ["Comparison mode","Modo de comparación","Modo de comparação","比较模式"],
  "Explore os critérios": ["Explore the criteria","Explora los criterios","Explore os critérios","探索比较标准"],
  "Toque em um critério para ver os detalhes.": ["Select a criterion to see details.","Selecciona un criterio para ver los detalles.","Selecione um critério para ver os detalhes.","选择标准查看详情。"],
  "Critérios explorados": ["Criteria explored","Criterios explorados","Critérios explorados","已查看标准"],
  "Resumo da comparação": ["Comparison summary","Resumen de la comparación","Resumo da comparação","比较摘要"],
  "Sem avaliações": ["No reviews","Sin reseñas","Sem avaliações","暂无评价"],
  "Apenas diferenças entre valores informados. Dados ausentes não contam como diferença.": ["Only differences between reported values. Missing data does not count as a difference.","Solo diferencias entre valores informados. Los datos ausentes no cuentan como diferencia.","Apenas diferenças entre valores comunicados. Os dados em falta não contam como diferença.","仅显示已提供数值之间的差异，缺失数据不计为差异。"],
  "Diferenças identificadas nos dados disponíveis, sem ranking automático.": ["Differences identified in available data, without automatic ranking.","Diferencias identificadas en los datos disponibles, sin clasificación automática.","Diferenças identificadas nos dados disponíveis, sem classificação automática.","基于可用数据识别的差异，不进行自动排名。"],
  "Nenhuma diferença identificada entre os valores informados.": ["No differences identified between reported values.","No se identificaron diferencias entre los valores informados.","Não foram identificadas diferenças entre os valores comunicados.","已提供的数值之间未发现差异。"],
  "Diferenças identificadas": ["Differences identified","Diferencias identificadas","Diferenças identificadas","已识别差异"],
  "Dados ausentes não contam como diferença.": ["Missing data does not count as a difference.","Los datos ausentes no cuentan como diferencia.","Os dados em falta não contam como diferença.","缺失数据不计为差异。"],
  "Comparador": [
    "Comparison",
    "Comparador",
    "Comparador",
    "比较工具"
  ],
  "Início": [
    "Home",
    "Inicio",
    "Início",
    "首页"
  ],
  "Comparar empresas": [
    "Compare companies",
    "Comparar empresas",
    "Comparar empresas",
    "比较企业"
  ],
  "Comparador de empresas": [
    "Company comparison",
    "Comparador de empresas",
    "Comparador de empresas",
    "企业比较"
  ],
  "Compare avaliações, confiança e serviços de até duas empresas.": [
    "Compare reviews, trust and services of up to two companies.",
    "Compara reseñas, confianza y servicios de hasta dos empresas.",
    "Compare avaliações, confiança e serviços de até duas empresas.",
    "比较最多两家企业的评价、信誉与服务。"
  ],
  "Compare reputação, notas, garantias, cobertura e condições comerciais lado a lado para tomar a melhor decisão para o seu projeto solar.": [
    "Compare reputation, ratings, warranties, coverage and commercial terms side by side for your solar project.",
    "Compara reputación, puntuaciones, garantías, cobertura y condiciones comerciales para tu proyecto solar.",
    "Compare reputação, classificações, garantias, cobertura e condições comerciais lado a lado para o seu projeto solar.",
    "并排比较信誉、评分、质保、服务范围和商业条件，为太阳能项目作出选择。"
  ],
  "Comparação lado a lado": [
    "Side-by-side comparison",
    "Comparación en paralelo",
    "Comparação lado a lado",
    "并排比较"
  ],
  "{count} de {max} empresas selecionadas": [
    "{count} of {max} companies selected",
    "{count} de {max} empresas seleccionadas",
    "{count} de {max} empresas selecionadas",
    "已选择 {count}/{max} 家企业"
  ],
  "{count} de {max}": [
    "{count} of {max}",
    "{count} de {max}",
    "{count} de {max}",
    "{count}/{max}"
  ],
  "Compartilhar comparação": [
    "Share comparison",
    "Compartir comparación",
    "Partilhar comparação",
    "分享比较"
  ],
  "Compartilhar": [
    "Share",
    "Compartir",
    "Partilhar",
    "分享"
  ],
  "Descoberta de empresas": [
    "Company discovery",
    "Descubrimiento de empresas",
    "Descoberta de empresas",
    "发现企业"
  ],
  "Carregando comparação": [
    "Loading comparison",
    "Cargando comparación",
    "A carregar comparação",
    "正在加载比较"
  ],
  "Carregando...": [
    "Loading...",
    "Cargando...",
    "A carregar...",
    "加载中…"
  ],
  "Não foi possível carregar as empresas para comparação.": [
    "Could not load companies for comparison.",
    "No se pudieron cargar las empresas para comparar.",
    "Não foi possível carregar as empresas para comparação.",
    "无法加载待比较的企业。"
  ],
  "Tentar novamente": [
    "Try again",
    "Reintentar",
    "Tentar novamente",
    "重试"
  ],
  "Escolha empresas para comparar": [
    "Choose companies to compare",
    "Elige empresas para comparar",
    "Escolha empresas para comparar",
    "选择要比较的企业"
  ],
  "Selecione empresas através da busca ou das recomendações para visualizar o comparativo completo.": [
    "Select companies through search or recommendations to see the full comparison.",
    "Selecciona empresas mediante la búsqueda o las recomendaciones para ver la comparación completa.",
    "Selecione empresas através da pesquisa ou das recomendações para ver a comparação completa.",
    "通过搜索或推荐选择企业，查看完整比较。"
  ],
  "Ver empresas cadastradas": [
    "Browse listed companies",
    "Ver empresas registradas",
    "Ver empresas registadas",
    "浏览已收录企业"
  ],
  "Empresas selecionadas": [
    "Selected companies",
    "Empresas seleccionadas",
    "Empresas selecionadas",
    "已选企业"
  ],
  "Limpar": ["Clear", "Limpiar", "Limpar", "清空"],
  "Limpar comparação": [
    "Clear comparison",
    "Limpiar comparación",
    "Limpar comparação",
    "清空比较"
  ],
  "Local não informado": [
    "Location not provided",
    "Ubicación no indicada",
    "Localização não indicada",
    "未提供所在地"
  ],
  "Remover {name} da comparação": [
    "Remove {name} from comparison",
    "Quitar {name} de la comparación",
    "Remover {name} da comparação",
    "从比较中移除 {name}"
  ],
  "Adicionar empresa {index} à comparação": [
    "Add company {index} to comparison",
    "Añadir empresa {index} a la comparación",
    "Adicionar empresa {index} à comparação",
    "添加第 {index} 家企业"
  ],
  "Empresa {index}": [
    "Company {index}",
    "Empresa {index}",
    "Empresa {index}",
    "企业 {index}"
  ],
  "Adicionar empresa": [
    "Add company",
    "Añadir empresa",
    "Adicionar empresa",
    "添加企业"
  ],
  "Busque e selecione até {max} empresas para comparar lado a lado.": [
    "Search and select up to {max} companies to compare side by side.",
    "Busca y selecciona hasta {max} empresas para comparar en paralelo.",
    "Pesquise e selecione até {max} empresas para comparar lado a lado.",
    "搜索并选择最多 {max} 家企业进行并排比较。"
  ],
  "Buscar empresa ou cidade": [
    "Search company or city",
    "Buscar empresa o ciudad",
    "Pesquisar empresa ou cidade",
    "搜索企业或城市"
  ],
  "Buscar empresa ou cidade...": [
    "Search company or city...",
    "Buscar empresa o ciudad...",
    "Pesquisar empresa ou cidade...",
    "搜索企业或城市…"
  ],
  "Limite de empresas atingido ({max}).": [
    "Company limit reached ({max}).",
    "Límite de empresas alcanzado ({max}).",
    "Limite de empresas atingido ({max}).",
    "已达到企业数量上限（{max}）。"
  ],
  "Remova uma empresa para adicionar outra.": [
    "Remove a company to add another.",
    "Quita una empresa para añadir otra.",
    "Remova uma empresa para adicionar outra.",
    "移除一家企业后再添加。"
  ],
  "Não foi possível buscar empresas agora.": [
    "Could not search companies right now.",
    "No se pudieron buscar empresas ahora.",
    "Não foi possível pesquisar empresas de momento.",
    "暂时无法搜索企业。"
  ],
  "Nenhuma empresa encontrada.": [
    "No companies found.",
    "No se encontraron empresas.",
    "Nenhuma empresa encontrada.",
    "未找到企业。"
  ],
  "Dica Avalia Solar": [
    "Avalia Solar tip",
    "Consejo de Avalia Solar",
    "Dica Avalia Solar",
    "Avalia Solar 提示"
  ],
  "Empresas verificadas passam por validação de dados cadastrais e documentos societários, garantindo mais segurança para o seu projeto.": [
    "Verified companies undergo checks of registration data and corporate documents for greater confidence in your project.",
    "Las empresas verificadas pasan por controles de datos registrales y documentos societarios para mayor confianza en tu proyecto.",
    "As empresas verificadas passam por validação de dados de registo e documentos societários, para maior confiança no seu projeto.",
    "已认证企业经过注册信息与企业文件核验，为您的项目提供更多参考。"
  ],
  "Saiba mais sobre verificação": [
    "Learn about verification",
    "Más información sobre la verificación",
    "Saiba mais sobre a verificação",
    "了解认证"
  ],
  "Próximo passo seguro": [
    "A confident next step",
    "Un siguiente paso con confianza",
    "Próximo passo seguro",
    "安心迈出下一步"
  ],
  "Faça a escolha certa para o seu": [
    "Make the right choice for your",
    "Elige bien para tu",
    "Faça a escolha certa para o seu",
    "为您的"
  ],
  "projeto solar": [
    "solar project",
    "proyecto solar",
    "projeto solar",
    "太阳能项目作出选择"
  ],
  "Empresas verificadas": [
    "Verified companies",
    "Empresas verificadas",
    "Empresas verificadas",
    "已认证企业"
  ],
  "Comparação sem compromisso": [
    "No-obligation comparison",
    "Comparación sin compromiso",
    "Comparação sem compromisso",
    "无义务比较"
  ],
  "Pedir orçamento gratuito": [
    "Request a free quote",
    "Solicitar presupuesto gratuito",
    "Pedir orçamento gratuito",
    "申请免费报价"
  ],
  "Empresa substituída com sucesso.": [
    "Company replaced successfully.",
    "Empresa sustituida correctamente.",
    "Empresa substituída com sucesso.",
    "企业已成功替换。"
  ],
  "Comparação Avalia Solar": [
    "Avalia Solar comparison",
    "Comparación Avalia Solar",
    "Comparação Avalia Solar",
    "Avalia Solar 比较"
  ],
  "Link da comparação copiado.": [
    "Comparison link copied.",
    "Enlace de comparación copiado.",
    "Ligação da comparação copiada.",
    "比较链接已复制。"
  ],
  "Não foi possível compartilhar a comparação.": [
    "Could not share comparison.",
    "No se pudo compartir la comparación.",
    "Não foi possível partilhar a comparação.",
    "无法分享比较。"
  ],
  "No celular, compare até {max} empresas lado a lado.": [
    "On mobile, compare up to {max} companies side by side.",
    "En el móvil, compara hasta {max} empresas en paralelo.",
    "No telemóvel, compare até {max} empresas lado a lado.",
    "在手机上最多并排比较 {max} 家企业。"
  ],
  "Você pode comparar até {max} empresas.": [
    "You can compare up to {max} companies.",
    "Puedes comparar hasta {max} empresas.",
    "Pode comparar até {max} empresas.",
    "最多可比较 {max} 家企业。"
  ],
  "Tabela de comparação lado a lado": [
    "Side-by-side comparison table",
    "Tabla de comparación en paralelo",
    "Tabela de comparação lado a lado",
    "并排比较表"
  ],
  "Arraste para o lado para ver mais empresas": [
    "Swipe sideways to see more companies",
    "Desliza para ver más empresas",
    "Deslize para ver mais empresas",
    "横向滑动查看更多企业"
  ],
  "Critérios das empresas selecionadas para comparação": [
    "Criteria for selected companies",
    "Criterios de las empresas seleccionadas",
    "Critérios das empresas selecionadas",
    "所选企业的比较指标"
  ],
  "Critério": [
    "Criterion",
    "Criterio",
    "Critério",
    "指标"
  ],
  "Próximo passo": [
    "Next step",
    "Siguiente paso",
    "Próximo passo",
    "下一步"
  ],
  "Ver perfil completo": [
    "View full profile",
    "Ver perfil completo",
    "Ver perfil completo",
    "查看完整资料"
  ],
  "Avaliação geral": [
    "Overall rating",
    "Valoración general",
    "Avaliação geral",
    "综合评价"
  ],
  "Nota geral": [
    "Overall score",
    "Puntuación general",
    "Classificação geral",
    "综合评分"
  ],
  "Total de avaliações": [
    "Total reviews",
    "Total de reseñas",
    "Total de avaliações",
    "评价总数"
  ],
  "Recomendação": [
    "Recommendation",
    "Recomendación",
    "Recomendação",
    "推荐率"
  ],
  "Confiança": [
    "Trust",
    "Confianza",
    "Confiança",
    "信誉"
  ],
  "Empresa verificada": [
    "Verified company",
    "Empresa verificada",
    "Empresa verificada",
    "已认证企业"
  ],
  "CNPJ verificado": [
    "Verified CNPJ",
    "CNPJ verificado",
    "CNPJ verificado",
    "已核验 CNPJ"
  ],
  "Documentos verificados": [
    "Verified documents",
    "Documentos verificados",
    "Documentos verificados",
    "已核验文件"
  ],
  "Endereço verificado": [
    "Verified address",
    "Dirección verificada",
    "Morada verificada",
    "已核验地址"
  ],
  "Atendimento e Orçamento": [
    "Support and quotes",
    "Atención y presupuestos",
    "Atendimento e orçamento",
    "服务与报价"
  ],
  "Prazo do orçamento": [
    "Quote turnaround",
    "Plazo del presupuesto",
    "Prazo do orçamento",
    "报价时限"
  ],
  "Visita técnica": [
    "Technical visit",
    "Visita técnica",
    "Visita técnica",
    "技术上门"
  ],
  "Tempo médio de resposta": [
    "Average response time",
    "Tiempo medio de respuesta",
    "Tempo médio de resposta",
    "平均响应时间"
  ],
  "Atendimento por WhatsApp": [
    "WhatsApp support",
    "Atención por WhatsApp",
    "Atendimento por WhatsApp",
    "WhatsApp 服务"
  ],
  "Atuação": [
    "Operations",
    "Operaciones",
    "Atuação",
    "业务范围"
  ],
  "Cidade base": [
    "Base city",
    "Ciudad base",
    "Cidade base",
    "所在城市"
  ],
  "Cobertura": [
    "Coverage",
    "Cobertura",
    "Cobertura",
    "覆盖范围"
  ],
  "Anos de experiência": [
    "Years of experience",
    "Años de experiencia",
    "Anos de experiência",
    "从业年限"
  ],
  "Projetos realizados": [
    "Completed projects",
    "Proyectos realizados",
    "Projetos realizados",
    "已完成项目"
  ],
  "Comercial e Execução": [
    "Commercial and execution",
    "Comercial y ejecución",
    "Comercial e execução",
    "商务与实施"
  ],
  "Financiamento": [
    "Financing",
    "Financiación",
    "Financiamento",
    "融资"
  ],
  "Formas de pagamento": [
    "Payment methods",
    "Formas de pago",
    "Métodos de pagamento",
    "付款方式"
  ],
  "Instalação no pacote": [
    "Installation in package",
    "Instalación incluida en paquete",
    "Instalação no pacote",
    "套餐安装"
  ],
  "Equipe de instalação": [
    "Installation team",
    "Equipo de instalación",
    "Equipa de instalação",
    "安装团队"
  ],
  "Acompanhamento do sistema": [
    "System monitoring",
    "Seguimiento del sistema",
    "Monitorização do sistema",
    "系统监测"
  ],
  "Garantia": [
    "Warranty",
    "Garantía",
    "Garantia",
    "质保"
  ],
  "Suporte pós-venda": [
    "After-sales support",
    "Soporte posventa",
    "Apoio pós-venda",
    "售后支持"
  ],
  "Especialidades": [
    "Specialties",
    "Especialidades",
    "Especialidades",
    "专业领域"
  ],
  "Energia solar residencial": [
    "Residential solar",
    "Solar residencial",
    "Energia solar residencial",
    "住宅太阳能"
  ],
  "Energia solar comercial": [
    "Commercial solar",
    "Solar comercial",
    "Energia solar comercial",
    "商业太阳能"
  ],
  "Mobilidade elétrica": [
    "Electric mobility",
    "Movilidad eléctrica",
    "Mobilidade elétrica",
    "电动出行"
  ],
  "Wallbox / carregadores": [
    "Wallbox / chargers",
    "Wallbox / cargadores",
    "Wallbox / carregadores",
    "壁挂式充电桩"
  ],
  "Bateria / armazenamento": [
    "Battery / storage",
    "Batería / almacenamiento",
    "Bateria / armazenamento",
    "电池与储能"
  ],
  "Não informado": [
    "Not provided",
    "No indicado",
    "Não indicado",
    "未提供"
  ],
  "Sim": [
    "Yes",
    "Sí",
    "Sim",
    "是"
  ],
  "Não": [
    "No",
    "No",
    "Não",
    "否"
  ],
  "Até 24h": [
    "Within 24h",
    "Hasta 24 h",
    "Até 24 h",
    "24小时内"
  ],
  "Até 3 dias": [
    "Within 3 days",
    "Hasta 3 días",
    "Até 3 dias",
    "3天内"
  ],
  "Consultar": [
    "Ask provider",
    "Consultar",
    "Consultar",
    "请咨询"
  ],
  "Gratuita": [
    "Free",
    "Gratuita",
    "Gratuita",
    "免费"
  ],
  "Paga": [
    "Paid",
    "De pago",
    "Paga",
    "收费"
  ],
  "Não oferece": [
    "Not offered",
    "No ofrece",
    "Não oferece",
    "不提供"
  ],
  "Inclusa": [
    "Included",
    "Incluida",
    "Incluída",
    "已包含"
  ],
  "Contratada à parte": [
    "Contracted separately",
    "Contratada por separado",
    "Contratada à parte",
    "另行签约"
  ],
  "Própria": [
    "In-house",
    "Propio",
    "Própria",
    "自有团队"
  ],
  "Terceirizada": [
    "Outsourced",
    "Subcontratado",
    "Subcontratada",
    "外包团队"
  ],
  "Mista": [
    "Mixed",
    "Mixto",
    "Mista",
    "混合团队"
  ],
  "Pelo aplicativo": [
    "Via app",
    "Por aplicación",
    "Pela aplicação",
    "通过应用"
  ],
  "Portal web": [
    "Web portal",
    "Portal web",
    "Portal web",
    "网页门户"
  ],
  "Manual": [
    "Manual",
    "Manual",
    "Manual",
    "手动"
  ],
  "Disponível": [
    "Available",
    "Disponible",
    "Disponível",
    "可用"
  ],
  "Oferece suporte": [
    "Support offered",
    "Ofrece soporte",
    "Oferece apoio",
    "提供支持"
  ],
  " anos": [
    " years",
    " años",
    " anos",
    " 年"
  ],
  "Empresas recomendadas": [
    "Recommended companies",
    "Empresas recomendadas",
    "Empresas recomendadas",
    "推荐企业"
  ],
  "Ver mais": [
    "See more",
    "Ver más",
    "Ver mais",
    "查看更多"
  ],
  "Baseadas na sua cidade, categoria e empresas selecionadas.": [
    "Based on your city, category and selected companies.",
    "Según tu ciudad, categoría y empresas seleccionadas.",
    "Com base na sua cidade, categoria e empresas selecionadas.",
    "根据您的城市、分类和所选企业推荐。"
  ],
  "Não foi possível carregar recomendações.": [
    "Could not load recommendations.",
    "No se pudieron cargar las recomendaciones.",
    "Não foi possível carregar recomendações.",
    "无法加载推荐。"
  ],
  "Nenhuma recomendação disponível agora.": [
    "No recommendations available right now.",
    "No hay recomendaciones disponibles ahora.",
    "Sem recomendações disponíveis de momento.",
    "暂时没有推荐。"
  ],
  "Energia Solar": [
    "Solar energy",
    "Energía solar",
    "Energia solar",
    "太阳能"
  ],
  "Substituir {name} por {replacement}": [
    "Replace {name} with {replacement}",
    "Sustituir {name} por {replacement}",
    "Substituir {name} por {replacement}",
    "将 {name} 替换为 {replacement}"
  ],
  "empresa recomendada": [
    "recommended company",
    "empresa recomendada",
    "empresa recomendada",
    "推荐企业"
  ],
  "Substituir por {name}": [
    "Replace with {name}",
    "Sustituir por {name}",
    "Substituir por {name}",
    "替换为 {name}"
  ],
  "Adicionar {name}": [
    "Add {name}",
    "Añadir {name}",
    "Adicionar {name}",
    "添加 {name}"
  ],
  "Substituir": [
    "Replace",
    "Sustituir",
    "Substituir",
    "替换"
  ],
  "Adicionar": [
    "Add",
    "Añadir",
    "Adicionar",
    "添加"
  ],
  "Substituir qual empresa?": [
    "Which company should be replaced?",
    "¿Qué empresa quieres sustituir?",
    "Qual empresa pretende substituir?",
    "要替换哪家企业？"
  ],
  "Escolha uma empresa para remover da comparação.": [
    "Choose a company to remove from comparison.",
    "Elige una empresa para quitar de la comparación.",
    "Escolha uma empresa para remover da comparação.",
    "选择一家要从比较中移除的企业。"
  ],
  "Melhor match para sua comparação": [
    "Best match for your comparison",
    "Mejor coincidencia para tu comparación",
    "Melhor correspondência para a sua comparação",
    "最符合当前比较的企业"
  ],
  "parece ser a opção mais aderente com base nos dados disponíveis de {factors}.": [
    "appears to be the closest match based on available data for {factors}.",
    "parece ser la opción más adecuada según los datos disponibles de {factors}.",
    "parece ser a opção mais adequada com base nos dados disponíveis de {factors}.",
    "根据现有的 {factors} 数据，似乎是最符合需求的选项。"
  ],
  "nota": [
    "rating",
    "puntuación",
    "classificação",
    "评分"
  ],
  "verificação": [
    "verification",
    "verificación",
    "verificação",
    "认证"
  ],
  "avaliações": [
    "reviews",
    "reseñas",
    "avaliações",
    "评价"
  ],
  "cobertura": [
    "coverage",
    "cobertura",
    "cobertura",
    "覆盖范围"
  ],
  "tempo de resposta": [
    "response time",
    "tiempo de respuesta",
    "tempo de resposta",
    "响应时间"
  ],
  "Ver perfil": [
    "View profile",
    "Ver perfil",
    "Ver perfil",
    "查看资料"
  ],
  "{years} ano": [
    "{years} year",
    "{years} año",
    "{years} ano",
    "{years} 年"
  ],
  "{years} anos": [
    "{years} years",
    "{years} años",
    "{years} anos",
    "{years} 年"
  ],
  "{duration} (declarada pela empresa)": [
    "{duration} (company-declared)",
    "{duration} (declarada por la empresa)",
    "{duration} (declarada pela empresa)",
    "{duration}（企业申报）"
  ],
  "{duration} (não confirmada)": [
    "{duration} (unconfirmed)",
    "{duration} (no confirmada)",
    "{duration} (não confirmada)",
    "{duration}（未确认）"
  ]
};

// Translate only UI-owned text; never use this function on free-text company data.
export function compareText(locale: Locale, source: string, values: Record<string, string | number> = {}): string {
  const index = TARGETS.indexOf(locale);
  const translated = index < 0 ? source : COMPARE_COPY[source]?.[index] || source;
  return translated.replace(/\{(\w+)\}/g, (match, key: string) => Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match);
}

export function compareNumber(locale: Locale, value: number, fractionDigits?: number): string {
  return new Intl.NumberFormat(locale, fractionDigits === undefined ? {} : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value);
}

/** Localize only the canonical warranty presentation, never arbitrary provider text. */
export function compareWarrantyLabel(locale: Locale, canonical: string | null): string | null {
  if (locale === 'pt-BR' || !canonical) return canonical;
  const match = canonical.match(/^([0-9]+(?:\.[0-9]+)?) anos? \((declarada pela empresa|não confirmada)\)$/);
  if (!match) return canonical;
  const years = Number(match[1]);
  const duration = compareText(locale, years === 1 ? '{years} ano' : '{years} anos', { years: compareNumber(locale, years) });
  return compareText(locale, match[2] === 'declarada pela empresa' ? '{duration} (declarada pela empresa)' : '{duration} (não confirmada)', { duration });
}
