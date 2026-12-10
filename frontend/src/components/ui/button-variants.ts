import { cva, type VariantProps } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-brand-500 text-white shadow-[0_6px_18px_-6px_rgba(11,99,206,.55)] hover:bg-brand-600',
        secondary: 'bg-white text-ink-900 ring-1 ring-inset ring-slate-200 shadow-sm hover:bg-slate-50',
        ghost: 'text-ink-600 hover:bg-slate-100 hover:text-ink-900',
        destructive: 'bg-red-600 text-white hover:bg-red-700',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4',
        lg: 'h-11 px-5',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
