import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** cn() das primitivas shadcn: resolve conflitos entre classes Tailwind (o cn global só concatena). */
export function cn(...parts: ClassValue[]): string {
  return twMerge(clsx(parts));
}
