import React from 'react';
import {
  Flame,
  Gift,
  HeartHandshake,
  Sparkles,
  Sun,
  Utensils,
  Landmark,
} from 'lucide-react';

export default function RitualIcon({ type, className = 'w-5 h-5' }) {
  switch (type) {
    case 'dinner':
      return <Utensils className={className} aria-hidden="true" />;
    case 'ganesh':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'mandap':
      return <Landmark className={className} aria-hidden="true" />;
    case 'kalash':
      return <Flame className={className} aria-hidden="true" />;
    case 'mosadu':
      return <Gift className={className} aria-hidden="true" />;
    case 'haldi':
      return <Sun className={className} aria-hidden="true" />;
    case 'hastmelap':
      return <HeartHandshake className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
