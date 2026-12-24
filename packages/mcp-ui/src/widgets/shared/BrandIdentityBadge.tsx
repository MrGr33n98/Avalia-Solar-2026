import React, { useState } from 'react';
import type { BrandIdentity } from '../../contracts/products';
import { sanitizeExternalHttpsUrl } from '../../bridge/capabilities';
import { initialsForName } from '../../design/primitives';

export interface BrandIdentityBadgeProps {
  brand: BrandIdentity | null | undefined;
  size?: 18 | 20 | 24;
  prefix?: string;
}

export const BrandIdentityBadge: React.FC<BrandIdentityBadgeProps> = ({
  brand,
  size = 20,
  prefix,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeLogoUrl = sanitizeExternalHttpsUrl(brand?.logo_url);
  const showLogo = Boolean(safeLogoUrl) && failedSrc !== safeLogoUrl;
  const brandName = brand?.name ?? 'Marca não informada';
  const fallbackInitials = brand?.initials?.trim() || initialsForName(brandName);

  return (
    <span className="as-brand-badge" data-brand-slug={brand?.slug ?? undefined}>
      {brand ? (
        <span
          className="as-brand-logo-box"
          data-brand-fallback={showLogo ? undefined : 'true'}
          style={{ width: `${size}px`, height: `${size}px` }}
          aria-hidden="true"
        >
          {showLogo && safeLogoUrl ? (
            <img
              src={safeLogoUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(safeLogoUrl)}
            />
          ) : (
            <span className="as-brand-logo-initials">{fallbackInitials}</span>
          )}
        </span>
      ) : null}
      <span className="as-brand-name as-meta">
        {prefix ? `${prefix} ` : ''}
        {brandName}
      </span>
    </span>
  );
};
