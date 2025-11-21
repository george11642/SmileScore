'use client';

import { ContextualTip as TipType } from '@/lib/educational/contentDelivery';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { Lightbulb, ArrowRight } from 'lucide-react';

type ContextualTipProps = {
  tip: TipType;
};

export function ContextualTip({ tip }: ContextualTipProps) {
  return (
    <Card className="bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200">
      <div className="flex items-start gap-3">
        <Lightbulb className="w-6 h-6 h-6 text-yellow-600 flex-shrink-0 mt-1" />
        <div className="flex-1">
          <h4 className="font-semibold text-gray-900 mb-1">{tip.title}</h4>
          <p className="text-sm text-gray-700 mb-2">{tip.snippet}</p>
          <p className="text-xs text-gray-600 mb-3">{tip.reason}</p>
          <Link href={`/learn/${tip.contentId}`}>
            <Button size="sm" variant="outline">
              Read More
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

