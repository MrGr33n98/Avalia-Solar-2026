import { useId, useMemo, useState } from "react"
import Image from "next/image"
import { resolveQuickProductCategories } from "@/lib/products/quick-product-categories"
import { useCatalogUi } from "@/components/i18n/useCatalogUi"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { X, ChevronDown, ChevronUp, Star } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { brandIds, brandValue } from "./BrandSelector"
import { ProductBrandIdentity } from "./ProductVisualIdentity"
import type {
  ProductBrandFilter,
  ProductCategoryFilter,
  ProductCompanyFilter,
  ProductSpecFilterMeta,
  ProductSpecFilterValue,
} from "@/hooks/useProducts"

export interface FilterState {
  category: string
  company: string
  brand: string
  priceRange: [number, number]
  sort: string
  specs?: Record<string, ProductSpecFilterValue>
  minRating?: string
  onlyVerified?: boolean
}

export type FilterValue =
  | string
  | boolean
  | [number, number]
  | Record<string, ProductSpecFilterValue>
  | undefined

interface ProductsFiltersProps {
  filters: FilterState
  onFilterChange: (key: keyof FilterState, value: FilterValue) => void
  onSpecFilterChange?: (key: string, value: ProductSpecFilterValue) => void
  categories: ProductCategoryFilter[]
  companies: ProductCompanyFilter[]
  brands: ProductBrandFilter[]
  maxPrice: number
  specFiltersMeta?: ProductSpecFilterMeta[]
  activeSpecFilters?: Record<string, ProductSpecFilterValue>
  onClearFilters: () => void
  hideHeading?: boolean
  showSort?: boolean
  hideBrand?: boolean
  totalProducts?: number
  companiesCount?: number
}

const facetRowClass = "flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1.5 text-[13px] leading-5 text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-within:bg-blue-50/50 motion-reduce:transition-none lg:min-h-9"
const facetCheckboxClass = "!min-h-0 !min-w-0 h-4 w-4 shrink-0 rounded-[3px] border-slate-400 bg-white transition-colors duration-150 data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white focus-visible:ring-blue-600 motion-reduce:transition-none [&_svg]:h-3 [&_svg]:w-3"
const numericInputClass = "h-9 rounded-md border-slate-200 px-2 text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
const rangeClass = "py-2 [&_[data-orientation=horizontal].grow]:h-1 [&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_[role=slider]]:border-blue-600 [&_[role=slider]]:bg-white"

const formatCurrencyCompact = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value || 0)

export function ProductsFilters({
  filters,
  onFilterChange,
  onSpecFilterChange,
  categories,
  companies,
  brands,
  maxPrice,
  specFiltersMeta = [],
  activeSpecFilters = {},
  onClearFilters,
  hideHeading = false,
  showSort = true,
  hideBrand = false,
  totalProducts: _totalProducts = 0,
  companiesCount: _companiesCount = 0
}: ProductsFiltersProps) {
  const labels = useCatalogUi()
  const instanceId = useId()
  const categoryImages = useMemo(() => new Map(resolveQuickProductCategories(categories).map(item => [item.categoryId, item.imageSrc])), [categories])
  const priceCeiling = Math.max(maxPrice, filters.priceRange[0] + 100, filters.priceRange[1], 100)
  const selectedPriceMax = filters.priceRange[1] || priceCeiling
  const [techOpen, setTechOpen] = useState(true)
  const [brandSearch, setBrandSearch] = useState("")
  const [showAllBrands, setShowAllBrands] = useState(false)

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [String(category.id), category])),
    [categories]
  )
  const companyById = useMemo(
    () => new Map(companies.map((company) => [String(company.id), company])),
    [companies]
  )
  const brandById = useMemo(
    () => new Map(brands.map((brand) => [String(brand.id), brand])),
    [brands]
  )
  const specByKey = useMemo(
    () => new Map(specFiltersMeta.map((spec) => [spec.key, spec])),
    [specFiltersMeta]
  )
  
  const hasActiveFilters = 
    filters.category !== 'all' || 
    filters.company !== 'all' || 
    filters.brand !== 'all' ||
    filters.priceRange[0] > 0 || 
    filters.priceRange[1] > 0 ||
    filters.minRating !== undefined && filters.minRating !== 'all' ||
    filters.onlyVerified === true ||
    Object.values(activeSpecFilters || {}).some(v => v !== undefined && v !== null && v !== '' && v !== 'all')

  const handleSpecCheckbox = (key: string, value: ProductSpecFilterValue) => {
    onSpecFilterChange?.(key, value)
  }

  // Filtragem de marcas client-side com base no input de busca
  const filteredBrands = useMemo(() => {
    return brands.filter(b => b.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(brandSearch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()))
  }, [brands, brandSearch])

  // Limite visual de marcas
  const visibleBrands = useMemo(() => {
    if (showAllBrands || brandSearch) return filteredBrands;
    return filteredBrands.slice(0, 5);
  }, [filteredBrands, showAllBrands, brandSearch])

  const renderSpecFilter = (spec: ProductSpecFilterMeta) => {
    const current = activeSpecFilters[spec.key]
    const label = spec.label || spec.key

    if (spec.type === 'boolean') {
      const isActive = current === true
      const id = `${instanceId}-facet-${spec.key}`
      const count = spec.optionCounts?.true
      if (!isActive && current !== false && Array.isArray(spec.options) && !spec.options.some(value => value === true || value === 'true')) return null
      return (
        <div key={spec.key} className={cn(facetRowClass, isActive && "bg-blue-50/60 hover:bg-blue-50")}>
          <Checkbox id={id} className={facetCheckboxClass} checked={isActive}
            onCheckedChange={checked => handleSpecCheckbox(spec.key, checked === true ? true : null)} />
          <Label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 text-[13px] font-normal leading-5 lg:min-h-9">
            <span className="min-w-0 flex-1 break-words">{label}</span>
            {count !== undefined && <span className="shrink-0 text-xs tabular-nums text-slate-500">{count}</span>}
          </Label>
        </div>
      )
    }

    if (spec.type === 'multienum') {
      if (!Array.isArray(spec.options)) return null
      const selected = typeof current === 'string' ? [current] : Array.isArray(current) ? current.filter((item): item is string => typeof item === 'string') : []
      return (
        <fieldset key={spec.key} className="space-y-1">
          <legend className="text-sm font-medium text-slate-700">{label}</legend>
          {spec.options.map(option => {
            const value = String(option)
            const id = `${instanceId}-facet-${spec.key}-${encodeURIComponent(value)}`
            const checked = selected.includes(value)
            return <div key={value} className={cn(facetRowClass, checked && "bg-blue-50/60 hover:bg-blue-50")}>
              <Checkbox id={id} className={facetCheckboxClass} checked={checked} onCheckedChange={nextChecked => {
                const next = nextChecked === true ? [...selected, value] : selected.filter(item => item !== value)
                handleSpecCheckbox(spec.key, next.length ? next : null)
              }} />
              <Label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 text-[13px] font-normal lg:min-h-9">
                <span className="min-w-0 flex-1 break-words">{value}</span>
                {spec.optionCounts?.[value] !== undefined && <span className="shrink-0 text-xs tabular-nums text-slate-500">{spec.optionCounts[value]}</span>}
              </Label>
            </div>
          })}
        </fieldset>
      )
    }

    if (spec.type === 'enum' || spec.type === 'string') {
      if (!Array.isArray(spec.options) || spec.options.length === 0) return null
      return (
        <div key={spec.key} className="space-y-1.5">
          <Label className="text-sm text-slate-700 font-medium">{label}</Label>
          <Select
            value={typeof current === 'string' ? current : 'all'}
            onValueChange={(val) => handleSpecCheckbox(spec.key, val === 'all' ? null : val)}
          >
            <SelectTrigger className="h-9 text-xs border-slate-200">
              <SelectValue placeholder={labels.any} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{labels.any}</SelectItem>
              {Array.isArray(spec.options) && spec.options.map((opt) => (
                <SelectItem key={String(opt)} value={String(opt)}>{String(opt)}{spec.optionCounts?.[String(opt)] !== undefined ? ' (' + spec.optionCounts[String(opt)] + ')' : ''}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )
    }

    if (spec.type === 'decimal' || spec.type === 'integer' || spec.type === 'range') {
      const numericOptions = !Array.isArray(spec.options) && typeof spec.options === 'object' ? spec.options : null
      if (numericOptions?.min == null || numericOptions?.max == null) return null
      const min = Number(numericOptions.min)
      const max = Number(numericOptions.max)
      if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return null
      const step = spec.type === 'integer' ? 1 : Math.min(0.01, (max - min) / 100)
      const currentRange: [number, number] =
        Array.isArray(current) &&
        current.length === 2 &&
        typeof current[0] === 'number' &&
        typeof current[1] === 'number'
          ? [current[0], current[1]]
          : [min, max]

      const updateNumericBound = (bound: 'min' | 'max', raw: string) => {
        const parsed = raw.trim() === '' ? (bound === 'min' ? min : max) : Number(raw)
        if (!Number.isFinite(parsed)) return
        const clamped = Math.min(Math.max(parsed, min), max)
        const next: [number, number] =
          bound === 'min'
            ? [Math.min(clamped, currentRange[1]), currentRange[1]]
            : [currentRange[0], Math.max(clamped, currentRange[0])]
        handleSpecCheckbox(spec.key, next)
      }

      return (
        <div key={spec.key} className="space-y-2">
          <div className="flex justify-between items-center text-xs">
            <Label className="text-slate-700 font-medium">{label}{spec.unit ? ` (${spec.unit})` : ''}</Label>
            <span className="font-semibold tabular-nums text-slate-500">
              {currentRange[0]} - {currentRange[1]}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              aria-label={`${label} mínimo`}
              value={currentRange[0]}
              onChange={(event) => updateNumericBound('min', event.target.value)}
              className={numericInputClass}
            />
            <Input
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              aria-label={`${label} máximo`}
              value={currentRange[1]}
              onChange={(event) => updateNumericBound('max', event.target.value)}
              className={numericInputClass}
            />
          </div>
          <Slider
            value={currentRange as [number, number]}
            min={min}
            max={max}
            step={step}
            minStepsBetweenThumbs={0}
            onValueChange={(val) => handleSpecCheckbox(spec.key, val as [number, number])}
            className={rangeClass}
          />
        </div>
      )
    }

    return null
  }

  return (
    <div className="space-y-3 text-left" data-testid="products-filters">
      {!hideHeading && <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 tracking-tight">{labels.filters}</h3>
        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            {labels.clear}
          </button>
        )}
      </div>}

      {hasActiveFilters && (
        <div className="flex flex-wrap gap-1.5 pb-2">
          {filters.category !== 'all' && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('category', 'all')}>
              {categoryById.get(filters.category)?.name || labels.category} <X className="h-3 w-3" />
            </Badge>
          )}
          {filters.company !== 'all' && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('company', 'all')}>
              {companyById.get(filters.company)?.name || labels.supplier} <X className="h-3 w-3" />
            </Badge>
          )}
          {filters.brand !== 'all' && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('brand', 'all')}>
              {brandIds(filters.brand).map(id => brandById.get(id)?.name || labels.brand).join(', ')} <X className="h-3 w-3" />
            </Badge>
          )}
          {(filters.priceRange[0] > 0 || filters.priceRange[1] > 0) && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('priceRange', [0, 0])}>
              {formatCurrencyCompact(filters.priceRange[0])} - {formatCurrencyCompact(selectedPriceMax)} <X className="h-3 w-3" />
            </Badge>
          )}
          {filters.minRating !== undefined && filters.minRating !== 'all' && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('minRating', 'all')}>
              {filters.minRating}★+ <X className="h-3 w-3" />
            </Badge>
          )}
          {filters.onlyVerified && (
            <Badge variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onFilterChange('onlyVerified', false)}>
              {labels.verified} <X className="h-3 w-3" />
            </Badge>
          )}
          {Object.entries(activeSpecFilters || {}).map(([key, value]) => (
            value !== undefined && value !== null && value !== '' && value !== 'all' ? (
              <Badge key={key} variant="secondary" className="cursor-pointer gap-1 rounded-md bg-slate-100 pr-1 text-slate-700 hover:bg-slate-200" onClick={() => onSpecFilterChange?.(key, null)}>
                {specByKey.get(key)?.label || key}: {Array.isArray(value) ? value.join(typeof value[0] === 'number' ? ' – ' : ', ') : String(value)} <X className="h-3 w-3" />
              </Badge>
            ) : null
          ))}
        </div>
      )}

      {showSort && (
        <>
          <Separator />
          <div className="space-y-2">
            <Label className="font-bold text-slate-800 text-xs uppercase tracking-wider">{labels.sort}</Label>
            <Select value={filters.sort} onValueChange={(val) => onFilterChange('sort', val)}>
              <SelectTrigger className="h-10 rounded-none border-slate-300 bg-white hover:bg-slate-50 focus:ring-2 focus:ring-blue-500/20">
                <SelectValue placeholder={labels.select} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="relevance">{labels.relevance}</SelectItem>
                <SelectItem value="price_asc">{labels.priceAsc}</SelectItem>
                <SelectItem value="price_desc">{labels.priceDesc}</SelectItem>
                <SelectItem value="name_asc">{labels.nameAsc}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      <Separator />

      {/* Tipo de Produto / Categorias */}
      <details open className="group space-y-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
          {labels.productType}<ChevronDown className="h-4 w-4 text-slate-400 group-open:rotate-180" />
        </summary>
        {categories.length === 0 ? (
          <div className="py-2 text-xs text-slate-400">{labels.noCategories}</div>
        ) : (
          <div className="max-h-60 space-y-0.5 overflow-y-auto pr-1">
            {categories.map((category) => {
              const value = String(category.id)
              const isChecked = filters.category === value
              return (
                <div key={category.id} className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Checkbox
                      id={`${instanceId}-cat-${category.id}`}
                      className="!min-h-0 !min-w-0 h-[18px] w-[18px]"
                      checked={isChecked}
                      onCheckedChange={(checked) => onFilterChange('category', checked ? value : 'all')}
                    />
                    <Label htmlFor={`${instanceId}-cat-${category.id}`} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-900">
                      {categoryImages.get(category.id) && <Image src={categoryImages.get(category.id)!} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />}
                      <span className="min-w-0 break-words">{category.name}</span>
                    </Label>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">({category.products_count})</span>
                </div>
              )
            })}
          </div>
        )}
      </details>

      <Separator />

      <div className="space-y-2">
        <button
          type="button"
          aria-expanded={techOpen}
          onClick={() => setTechOpen(!techOpen)}
          className="flex w-full items-center justify-between py-2 text-sm font-semibold text-slate-950 transition-colors hover:text-blue-700"
        >
          <span>{techOpen ? labels.hideTechnical : labels.showTechnical}</span>
          {techOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {techOpen && (
          <div className="space-y-1.5 border-t border-slate-100 pt-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
            {specFiltersMeta.length === 0 ? (
              <div className="py-2 text-xs text-slate-400">{labels.noTechnical}</div>
            ) : (
              specFiltersMeta.map(renderSpecFilter)
            )}
          </div>
        )}
      </div>
      <Separator />

      {!hideBrand && <>
      {/* Marca / Brand com busca */}
      <details open className="group space-y-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
          {labels.brand}<ChevronDown className="h-4 w-4 text-slate-400 group-open:rotate-180" />
        </summary>
        
        {brands.length === 0 ? (
          <div className="py-2 text-xs text-slate-400">{labels.noBrands}</div>
        ) : (
          <div className="space-y-2.5">
            {/* Input de busca de marcas */}
            <Input
              type="text"
              placeholder={labels.searchBrand}
              value={brandSearch}
              onChange={(e) => setBrandSearch(e.target.value)}
              className="h-9 rounded-none border-slate-300 text-xs placeholder-slate-400 focus-visible:ring-blue-500/20"
            />

            <div className="max-h-60 space-y-0.5 overflow-y-auto pr-1">
              {visibleBrands.map((brand) => {
                const value = String(brand.id)
                const isChecked = brandIds(filters.brand).includes(value)
                return (
                  <div key={brand.id} className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Checkbox
                        id={`${instanceId}-brand-${brand.id}`}
                        className="!min-h-0 !min-w-0 h-[18px] w-[18px]"
                        checked={isChecked}
                        disabled={!isChecked && brandIds(filters.brand).length >= 50}
                        onCheckedChange={(checked) => onFilterChange('brand', brandValue(checked ? [...brandIds(filters.brand), value] : brandIds(filters.brand).filter(id => id !== value)))}
                      />
                      <Label htmlFor={`${instanceId}-brand-${brand.id}`} className="flex min-h-11 flex-1 cursor-pointer items-center text-xs font-medium text-slate-700">
                        <ProductBrandIdentity brand={brand} />
                      </Label>
                    </div>
                    <span className="text-xs font-semibold text-slate-400">({brand.products_count})</span>
                  </div>
                )
              })}
            </div>

            {filteredBrands.length > 5 && !brandSearch && (
              <button
                onClick={() => setShowAllBrands(!showAllBrands)}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
              >
                {showAllBrands ? labels.less : labels.all}
              </button>
            )}
          </div>
        )}
      </details>

      <Separator />

      </>}

      {/* Supplier is distinct from the equipment brand. */}
      {companies.length > 0 && <>
        <div className="space-y-1">
          <Label htmlFor={`${instanceId}-supplier`} className="text-sm font-semibold text-slate-900">{labels.supplier}</Label>
          <Select value={filters.company} onValueChange={(value) => onFilterChange("company", value)}>
            <SelectTrigger id={`${instanceId}-supplier`} className="min-h-11 rounded-lg text-xs"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">{labels.all}</SelectItem>{companies.map(company => <SelectItem key={company.id} value={String(company.id)}>{company.name} ({company.products_count})</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Separator />
      </>}
      {/* Faixa de Preço: never invent a price range without catalog data. */}
      {(maxPrice > 0 || filters.priceRange.some(value => value > 0)) && <>
      <details open className="group space-y-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
          {labels.priceRange}<ChevronDown className="h-4 w-4 text-slate-400 group-open:rotate-180" />
        </summary>
        <div className="pt-2 px-1">
          <Slider
            value={[filters.priceRange[0], selectedPriceMax]}
            max={priceCeiling}
            step={100}
            minStepsBetweenThumbs={1}
            onValueChange={(val) => onFilterChange('priceRange', [val[0], val[1] === priceCeiling ? 0 : val[1]])}
            className="[&_.relative]:bg-blue-600 [&_[role=slider]]:border-blue-600 [&_[role=slider]]:bg-white [&_[role=slider]]:shadow-sm"
          />
        </div>
        <div className="flex justify-between items-center text-[11px] font-bold text-slate-400">
          <span>{formatCurrencyCompact(filters.priceRange[0])}</span>
          <span>{formatCurrencyCompact(selectedPriceMax)}</span>
        </div>
      </details>
      <Separator />
      </>}

      {/* Avaliação Mínima */}
      <div className="space-y-2">
        <Label className="block text-sm font-extrabold text-slate-900">{labels.minimumRating}</Label>
        <div className="grid grid-cols-4 gap-1">
          {["5", "4", "3", "2"].map((val) => {
            const num = Number(val);
            const isSelected = filters.minRating === val;
            
            return (
              <button
                key={val}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${num}★+`}
                onClick={() => onFilterChange('minRating', isSelected ? 'all' : val)}
                className={cn(
                  "flex min-h-11 !min-w-0 items-center justify-center gap-1 rounded-md border text-xs font-semibold transition-colors",
                  isSelected
                    ? "border-blue-600 bg-blue-50/20 text-blue-600 ring-1 ring-blue-600"
                    : "border-slate-200/70 hover:bg-slate-50 text-slate-700"
                )}
              >
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />{num}{num < 5 ? "+" : ""}
              </button>
            )
          })}
        </div>
      </div>

      <Separator />

      {/* Toggles inferiores */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor={`${instanceId}-verified`} className="flex min-h-11 flex-1 cursor-pointer items-center text-xs font-medium text-slate-800">
              {labels.verifiedOnly}
            </Label>
          </div>
          <Switch
            id={`${instanceId}-verified`}
            checked={!!filters.onlyVerified}
            onCheckedChange={(checked) => onFilterChange('onlyVerified', checked)}
            className="!min-h-0 !min-w-0 data-[state=checked]:bg-blue-600"
          />
        </div>

      </div>


    </div>
  )
}
