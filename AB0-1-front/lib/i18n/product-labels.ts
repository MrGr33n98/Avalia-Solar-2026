import type { Locale } from './navigation';

const ptBR = {
  back: 'Voltar para produtos', basePrice: 'Preço base', askPrice: 'Consultar preço',
  brand: 'Marca', manufacturer: 'Fabricante', unknown: 'Não informado', manufacturerUnknown: 'Fabricante não informado',
  description: 'Descrição', specifications: 'Especificações', projects: 'Projetos',
  noDescription: 'Sem descrição disponível no momento.', compatibility: 'Compatibilidade',
  projectsWithProduct: 'Projetos com este produto', related: 'Produtos relacionados', reviews: 'Avaliações',
  specificationsNoSource: 'A fonte técnica destas especificações não é exibida nesta ficha.',
  noSpecifications: 'Não há especificações técnicas publicadas para este produto.',
  suppliers: 'Distribuidores autorizados', distributor: 'Distribuidor', reseller: 'Revendedor',
  authorizedPartner: 'Parceiro autorizado', offerPrice: 'Preço da oferta', noActiveOffers: 'Sem oferta publicada no momento.',
};

export const PRODUCT_LABELS: Record<Locale, typeof ptBR> = {
  'pt-BR': ptBR,
  en: {
    back: 'Back to products', basePrice: 'Base price', askPrice: 'Request price', brand: 'Brand', manufacturer: 'Manufacturer',
    unknown: 'Not provided', manufacturerUnknown: 'Manufacturer not provided', description: 'Description',
    specifications: 'Specifications', projects: 'Projects', noDescription: 'No description available.',
    compatibility: 'Compatibility', projectsWithProduct: 'Projects using this product', related: 'Related products', reviews: 'Reviews',
    specificationsNoSource: 'Sources for these specifications are not available in this listing.',
    noSpecifications: 'No technical specifications have been published for this product.',
    suppliers: 'Authorized distributors', distributor: 'Distributor', reseller: 'Reseller',
    authorizedPartner: 'Authorized partner', offerPrice: 'Offer price', noActiveOffers: 'No offer is currently published.',
  },
  es: {
    back: 'Volver a productos', basePrice: 'Precio base', askPrice: 'Consultar precio', brand: 'Marca', manufacturer: 'Fabricante',
    unknown: 'Sin información', manufacturerUnknown: 'Fabricante no indicado', description: 'Descripción',
    specifications: 'Especificaciones', projects: 'Proyectos', noDescription: 'No hay descripción disponible.',
    compatibility: 'Compatibilidad', projectsWithProduct: 'Proyectos con este producto', related: 'Productos relacionados', reviews: 'Reseñas',
    specificationsNoSource: 'La fuente de estas especificaciones no está disponible en esta ficha.',
    noSpecifications: 'No hay especificaciones técnicas publicadas para este producto.',
    suppliers: 'Distribuidores autorizados', distributor: 'Distribuidor', reseller: 'Revendedor',
    authorizedPartner: 'Socio autorizado', offerPrice: 'Precio de la oferta', noActiveOffers: 'No hay ofertas publicadas actualmente.',
  },
  'pt-PT': {
    back: 'Voltar aos produtos', basePrice: 'Preço base', askPrice: 'Consultar preço', brand: 'Marca', manufacturer: 'Fabricante',
    unknown: 'Não indicado', manufacturerUnknown: 'Fabricante não indicado', description: 'Descrição',
    specifications: 'Especificações', projects: 'Projetos', noDescription: 'Sem descrição disponível de momento.',
    compatibility: 'Compatibilidade', projectsWithProduct: 'Projetos com este produto', related: 'Produtos relacionados', reviews: 'Avaliações',
    specificationsNoSource: 'A fonte técnica destas especificações não é apresentada nesta ficha.',
    noSpecifications: 'Não há especificações técnicas publicadas para este produto.',
    suppliers: 'Distribuidores autorizados', distributor: 'Distribuidor', reseller: 'Revendedor',
    authorizedPartner: 'Parceiro autorizado', offerPrice: 'Preço da oferta', noActiveOffers: 'Sem oferta publicada no momento.',
  },
  'zh-CN': {
    back: '返回产品列表', basePrice: '基础价格', askPrice: '询价', brand: '品牌', manufacturer: '制造商',
    unknown: '未提供', manufacturerUnknown: '未提供制造商', description: '描述',
    specifications: '技术规格', projects: '项目', noDescription: '暂无产品描述。',
    compatibility: '兼容性', projectsWithProduct: '使用此产品的项目', related: '相关产品', reviews: '评价',
    specificationsNoSource: '此产品页面未提供这些规格的来源。',
    noSpecifications: '此产品尚未发布技术规格。',
    suppliers: '授权分销商', distributor: '分销商', reseller: '经销商',
    authorizedPartner: '授权合作伙伴', offerPrice: '报价', noActiveOffers: '目前没有已发布的报价。',
  },
};
