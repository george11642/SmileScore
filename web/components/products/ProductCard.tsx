'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ExternalLink, ShoppingBag, Sparkles } from 'lucide-react';

type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  affiliate_link: string;
  image_url: string | null;
};

type ProductCardProps = {
  product: Product;
  isRecommended?: boolean;
};

export function ProductCard({ product, isRecommended = false }: ProductCardProps) {
  const { user } = useAuth();
  const supabase = createClient();
  const [tracked, setTracked] = useState(false);

  const handleClick = async () => {
    if (!user) return;

    // Track product view and click
    await supabase.from('user_product_views').upsert({
      user_id: user.id,
      product_id: product.id,
      viewed_at: new Date().toISOString(),
      clicked: true,
    });

    setTracked(true);

    // Open affiliate link in new tab
    window.open(product.affiliate_link, '_blank', 'noopener,noreferrer');
  };

  const categoryLabels: Record<string, string> = {
    toothbrush_manual: 'Manual Brush',
    toothbrush_electric: 'Electric Brush',
    toothpaste_whitening: 'Whitening',
    toothpaste_sensitivity: 'Sensitivity',
    toothpaste_fluoride: 'Fluoride',
    toothpaste_natural: 'Natural',
    floss: 'Floss',
    mouthwash: 'Mouthwash',
    whitening: 'Whitening',
  };

  return (
    <Card hover className="h-full flex flex-col relative">
      {isRecommended && (
        <div className="absolute top-2 right-2 z-10">
          <Badge className="bg-gradient-to-r from-purple-600 to-blue-600 text-white border-0 shadow-lg">
            <Sparkles className="w-3 h-3 mr-1" />
            Recommended
          </Badge>
        </div>
      )}
      <div className="aspect-square bg-gray-100 rounded-t-lg overflow-hidden mb-4">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/placeholder-product.png';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ShoppingBag className="w-16 h-16 text-gray-400" />
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col p-4">
        <div className="mb-2 flex items-center gap-2">
          <Badge size="sm" variant="outline">
            {categoryLabels[product.category] || product.category}
          </Badge>
        </div>

        <h3 className="text-lg font-bold text-gray-900 mb-2">{product.name}</h3>

        {product.description && (
          <p className="text-sm text-gray-600 mb-4 flex-1">{product.description}</p>
        )}

        <Button
          onClick={handleClick}
          className="w-full bg-gradient-to-r from-blue-600 to-purple-600"
        >
          <ExternalLink className="w-4 h-4 mr-2" />
          View Product
        </Button>
      </div>
    </Card>
  );
}

