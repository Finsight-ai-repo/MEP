import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge conditional class names and resolve Tailwind conflicts (shadcn/21st convention). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
