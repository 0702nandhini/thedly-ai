import { useState } from 'react';
import { cloudinary } from '../lib/format';
import ProductVisual from './ProductVisual';
import { cx } from './ui';

/**
 * Official product photo on a soft tile. Photos have white backgrounds, so the `photo` blend
 * melts them into any pastel `tone`. Falls back to the illustration if the photo can't load.
 */
export default function ProductImage({ product, width = 400, className, imgClassName, tone = 'bg-sand' }) {
  const [failed, setFailed] = useState(false);
  const showPhoto = product.image && !failed;

  return (
    <div className={cx('grid shrink-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden', tone, className)}>
      {showPhoto ? (
        <img
          src={cloudinary(product.image, width)}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={cx('photo object-contain', !/\bsize-/.test(imgClassName ?? '') && 'size-[80%]', imgClassName)}
        />
      ) : (
        <ProductVisual category={product.category} brand={product.brand} className="size-[84%]" />
      )}
    </div>
  );
}
