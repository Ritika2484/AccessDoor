import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

export default function ImageWithFallback({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority,
}) {
  const [failedSource, setFailedSource] = useState(null);
  const hasImage = src && failedSource !== src;

  return (
    <div className={`image-frame ${className}`}>
      {hasImage ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={() => setFailedSource(src)}
        />
      ) : (
        <div
          className="image-fallback"
          role="img"
          aria-label="Image unavailable"
        >
          <ImageIcon width={32} height={32} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
