import React, { useMemo, useState } from 'react';
import type { ProductSpecification, ProductVisual } from '../../contracts/products';
import { sanitizeExternalHttpsUrl } from '../../bridge/capabilities';
import { initialsForName } from '../../design/primitives';
import {
  extractTemplateUrl,
  isIllustrativeTemplateUrl,
  resolveProductIllustrativeFallback,
  sanitizeTemplateKey,
} from '../../visual/solar-panel-visual-engine';

export interface ProductThumbProps {
  name: string;
  imageUrl?: string | null;
  visual?: ProductVisual | null;
  productType?: string | null;
  categories?: Array<{ name?: string | null; slug?: string | null; seo_url?: string | null }> | null;
  specs?: ProductSpecification[] | null;
  size?: number;
  illustrativeLabelMode?: 'auto' | 'full' | 'compact' | 'none';
}

export const ProductThumb: React.FC<ProductThumbProps> = ({
  name,
  imageUrl,
  visual,
  productType,
  categories,
  specs,
  size = 56,
  illustrativeLabelMode = 'auto',
}) => {
  const [failedSrcs, setFailedSrcs] = useState<string[]>([]);

  const officialCandidate = useMemo(() => {
    if (visual?.kind === 'official') {
      const safe = sanitizeExternalHttpsUrl(visual.src);
      return safe && !isIllustrativeTemplateUrl(safe) ? safe : null;
    }
    if (!visual) {
      const safe = sanitizeExternalHttpsUrl(imageUrl);
      return safe && !isIllustrativeTemplateUrl(safe) ? safe : null;
    }
    return null;
  }, [imageUrl, visual]);

  const illustrativeCandidate = useMemo(() => {
    if (visual?.kind === 'illustrative') {
      const safe = sanitizeExternalHttpsUrl(visual.src);
      if (safe) {
        return { src: safe, alt: visual.alt || `${name} (imagem ilustrativa)` };
      }
      const key = sanitizeTemplateKey(visual.template_key);
      if (key) {
        return { src: extractTemplateUrl(key), alt: visual.alt || `${name} (imagem ilustrativa)` };
      }
    }

    const fallback = resolveProductIllustrativeFallback({
      name,
      productType,
      categories,
      specs,
    });
    if (fallback) {
      return { src: fallback.src, alt: fallback.alt };
    }
    return null;
  }, [categories, name, productType, specs, visual]);

  const officialActive = Boolean(officialCandidate) && !failedSrcs.includes(officialCandidate as string);
  const illustrativeActive =
    !officialActive &&
    Boolean(illustrativeCandidate) &&
    !failedSrcs.includes(illustrativeCandidate!.src);

  const activeKind: 'official' | 'illustrative' | 'none' = officialActive
    ? 'official'
    : illustrativeActive
      ? 'illustrative'
      : 'none';

  const activeSrc =
    activeKind === 'official'
      ? officialCandidate
      : activeKind === 'illustrative'
        ? illustrativeCandidate!.src
        : null;

  const activeAlt =
    activeKind === 'official'
      ? visual?.alt || name
      : activeKind === 'illustrative'
        ? illustrativeCandidate!.alt
        : '';

  const showLabel =
    activeKind === 'illustrative' &&
    illustrativeLabelMode !== 'none' &&
    (illustrativeLabelMode === 'full' || illustrativeLabelMode === 'compact' || size >= 48);

  const labelText = illustrativeLabelMode === 'compact' || (illustrativeLabelMode === 'auto' && size < 60)
    ? 'Ilustrativa'
    : 'Imagem ilustrativa';

  return (
    <div className="as-product-thumb-wrap" data-visual-kind={activeKind}>
      <span
        className="as-product-thumb"
        data-visual-kind={activeKind}
        data-fallback={activeKind === 'none' ? 'true' : undefined}
        style={{ width: `${size}px`, height: `${size}px` }}
        title={activeKind === 'illustrative' ? 'Imagem ilustrativa' : undefined}
      >
        {activeSrc ? (
          <img
            key={activeSrc}
            src={activeSrc}
            alt={activeAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedSrcs((prev) => (prev.includes(activeSrc) ? prev : [...prev, activeSrc]))
            }
          />
        ) : (
          <span aria-hidden="true">{initialsForName(name)}</span>
        )}
      </span>
      {showLabel ? (
        <span className="as-visual-tag" aria-label="Imagem ilustrativa">
          {labelText}
        </span>
      ) : null}
    </div>
  );
};
