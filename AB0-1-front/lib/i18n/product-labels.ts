import type { Locale } from './navigation';

const ptBR = {
  back: 'Voltar para produtos', basePrice: 'Preço base', askPrice: 'Consultar preço',
  manufacturer: 'Fabricante', unknown: 'Não informado', manufacturerUnknown: 'Fabricante não informado',
  description: 'Descrição', specifications: 'Especificações', projects: 'Projetos',
  noDescription: 'Sem descrição disponível no momento.', compatibility: 'Compatibilidade',
  projectsWithProduct: 'Projetos com este produto', related: 'Produtos relacionados', reviews: 'Avaliações',
};

export const PRODUCT_LABELS: Record<Locale, typeof ptBR> = {
  'pt-BR': ptBR,
  en: {
    back: 'Back to products', basePrice: 'Base price', askPrice: 'Request price', manufacturer: 'Manufacturer',
    unknown: 'Not provided', manufacturerUnknown: 'Manufacturer not provided', description: 'Description',
    specifications: 'Specifications', projects: 'Projects', noDescription: 'No description available.',
    compatibility: 'Compatibility', projectsWithProduct: 'Projects using this product', related: 'Related products', reviews: 'Reviews',
  },
  es: {
    back: 'Volver a productos', basePrice: 'Precio base', askPrice: 'Consultar precio', manufacturer: 'Fabricante',
    unknown: 'Sin información', manufacturerUnknown: 'Fabricante no indicado', description: 'Descripción',
    specifications: 'Especificaciones', projects: 'Proyectos', noDescription: 'No hay descripción disponible.',
    compatibility: 'Compatibilidad', projectsWithProduct: 'Proyectos con este producto', related: 'Productos relacionados', reviews: 'Reseñas',
  },
  'pt-PT': {
    back: 'Voltar aos produtos', basePrice: 'Preço base', askPrice: 'Consultar preço', manufacturer: 'Fabricante',
    unknown: 'Não indicado', manufacturerUnknown: 'Fabricante não indicado', description: 'Descrição',
    specifications: 'Especificações', projects: 'Projetos', noDescription: 'Sem descrição disponível de momento.',
    compatibility: 'Compatibilidade', projectsWithProduct: 'Projetos com este produto', related: 'Produtos relacionados', reviews: 'Avaliações',
  },
  'zh-CN': {
    back: '返回产品列表', basePrice: '基础价格', askPrice: '询价', manufacturer: '制造商',
    unknown: '未提供', manufacturerUnknown: '未提供制造商', description: '描述',
    specifications: '技术规格', projects: '项目', noDescription: '暂无产品描述。',
    compatibility: '兼容性', projectsWithProduct: '使用此产品的项目', related: '相关产品', reviews: '评价',
  },
};
