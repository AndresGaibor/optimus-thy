import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const fusionar = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['headline', 'title', 'body', 'small', 'caption', 'metric'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return fusionar(clsx(inputs));
}
