'use client';

import { ProductCard } from './ProductCard';

type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  affiliate_link: string;
  image_url: string | null;
};

type ContextualRecommendationProps = {
  product: Product;
};

export function ContextualRecommendation({ product }: ContextualRecommendationProps) {
  return (
    <div className="relative">
      <ProductCard product={product} />
      <div className="absolute top-2 right-2">
        <span className="bg-purple-600 text-white text-xs px-2 py-1 rounded-full font-semibold">
          Recommended
        </span>
      </div>
    </div>
  );
}

