import React from 'react';
import { Star } from 'lucide-react';

export const RatingStars: React.FC<{ value: number }> = ({ value }) => (
  <span className="inline-flex items-center gap-1 text-accent-label" aria-label={`${value} trên 5 sao`}>
    {Array.from({ length: Math.max(0, Math.min(5, Math.round(value))) }, (_, index) => (
      <Star key={index} size={18} fill="currentColor" aria-hidden="true" />
    ))}
  </span>
);
