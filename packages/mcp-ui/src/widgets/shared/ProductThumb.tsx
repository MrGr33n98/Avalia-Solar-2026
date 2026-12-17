import React, { useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../../bridge/capabilities';
import { initialsForName } from '../../design/primitives';

export const ProductThumb: React.FC<{
  name: string;
  imageUrl?: string | null;
  size?: number;
}> = ({ name, imageUrl, size = 56 }) => {
  const safeSrc = sanitizeExternalHttpsUrl(imageUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(safeSrc) && failedSrc !== safeSrc;

  return (
    <span
      className="as-product-thumb"
      data-fallback={showImage ? undefined : 'true'}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    >
      {showImage && safeSrc ? (
        <img
          src={safeSrc}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(safeSrc)}
        />
      ) : (
        <span>{initialsForName(name)}</span>
      )}
    </span>
  );
};
