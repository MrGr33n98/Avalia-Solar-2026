import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import CategoriesIndexWithSidebar from '@/components/CategoriesIndexWithSidebar';
import { DENSITY_COPY } from '@/lib/i18n/category-density-copy';
import type { Locale } from '@/lib/i18n/navigation';

let mockLocale: Locale = 'pt-BR';
let mockHasAd = false;
jest.mock('@/components/i18n/LocaleProvider',()=>({useLocale:()=>({locale:mockLocale})}));
jest.mock('@/components/categories/CategoryVisualAsset',()=>({__esModule:true,default:()=> <span aria-hidden="true"/>}));
jest.mock('@/components/BannerByLocation',()=>({__esModule:true,default:()=>mockHasAd?<div data-testid="real-ad"/>:null}));
jest.mock('@/hooks/useCategoriesTree',()=>({useCategoriesTree:()=>({loading:false,dataSource:'tree',categories:[
  {id:70,name:'Energia Solar',slug:'energia-solar',companies_count:10,children:[
    {id:76,name:'Baterias e Armazenamento de Energia',slug:'baterias',reviews_count:3,children:[]},
    {id:78,name:'Painéis Solares',slug:'paineis-solares',reviews_count:0,children:[]}
  ]},
  {id:63,name:'Mobilidade Elétrica',slug:'mobilidade-eletrica',companies_count:5,children:[]}
]})}));
jest.mock('@/hooks/useCategoriesQuery',()=>({useFeaturedCategoriesQuery:()=>({isLoading:false,data:{data:[
  {id:76,name:'Baterias e Armazenamento de Energia',seo_url:'baterias',reviews_count:3,average_rating:4.5},
  {id:63,name:'Mobilidade Elétrica',seo_url:'mobilidade-eletrica'}
]}})}));

describe('native category discovery',()=>{
  beforeEach(()=>{mockLocale='pt-BR';mockHasAd=false;});
  it('keeps the grid compact and omits empty advertising wrappers and single-page pagination',()=>{
    render(<CategoriesIndexWithSidebar/>);
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent('Categorias');
    expect(screen.getByTestId('category-result-count')).toHaveTextContent('4 categorias');
    expect(screen.getByTestId('category-featured-grid')).toHaveClass('grid-cols-2');
    expect(screen.getAllByTestId('category-featured-card')).toHaveLength(2);
    expect(screen.getByTestId('category-featured-section')).toBe(screen.getByTestId('category-directory').previousElementSibling);
    expect(screen.queryByRole('navigation',{name:'Paginação de categorias'})).not.toBeInTheDocument();
    expect(screen.queryByText(/Todas as empresas passam/)).not.toBeInTheDocument();
  });
  it('retains real ad placement and full category names and links after expanding',()=>{
    mockHasAd=true;
    render(<CategoriesIndexWithSidebar/>);
    expect(screen.getByTestId('real-ad').nextElementSibling).toBe(screen.getByTestId('category-featured-section'));
    const directory=screen.getByTestId('category-directory');
    const group=within(directory).getByRole('button',{name:/Energia Solar/});
    expect(group).toHaveAttribute('aria-expanded','false');
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded','true');
    expect(within(directory).getByRole('link',{name:'Baterias e Armazenamento de Energia'})).toHaveAttribute('href','/categories/baterias');
    expect(within(directory).getByRole('link',{name:/Explorar esta categoria/})).toHaveAttribute('href','/categories/energia-solar');
  });
  it('opens matching groups automatically when searching without accents',async()=>{
    render(<CategoriesIndexWithSidebar/>);
    fireEvent.change(screen.getByRole('searchbox'),{target:{value:'paineis'}});
    await waitFor(()=>expect(screen.getByTestId('category-result-count')).toHaveTextContent('2 categorias'));
    const directory=screen.getByTestId('category-directory');
    expect(within(directory).getByRole('link',{name:'Painéis Solares'})).toBeVisible();
    expect(within(directory).queryByRole('link',{name:'Baterias e Armazenamento de Energia'})).not.toBeInTheDocument();
  });
  it('preserves the review filter without consuming a permanent row',()=>{
    render(<CategoriesIndexWithSidebar/>);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Filtros'}));
    fireEvent.click(screen.getByRole('checkbox',{name:'Somente com avaliações'}));
    expect(screen.getByTestId('category-result-count')).toHaveTextContent('2 categorias');
    expect(screen.queryByTestId('category-featured-grid')).not.toBeInTheDocument();
  });
  it.each(Object.keys(DENSITY_COPY) as Locale[])('localizes discovery controls in %s',(locale)=>{
    mockLocale=locale;
    render(<CategoriesIndexWithSidebar/>);
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent(DENSITY_COPY[locale].title);
    expect(screen.getByRole('searchbox',{name:DENSITY_COPY[locale].search})).toBeInTheDocument();
  });
});
