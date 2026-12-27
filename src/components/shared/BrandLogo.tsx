import { cn } from '@/lib/utils'

export type BrandLogoSize = 'sm' | 'md' | 'lg'

export interface BrandLogoProps {
  size?: BrandLogoSize
  alt?: string
  className?: string
}

const SIZE_CLASSES: Readonly<Record<BrandLogoSize, string>> = {
  sm: 'size-9 rounded-xl p-1',
  md: 'size-11 rounded-2xl p-1.5',
  lg: 'size-14 rounded-2xl p-2',
}

export function BrandLogo({ size = 'md', alt = '', className }: BrandLogoProps) {
  return (
    <span
      className={cn(
        'border-border/80 inline-flex shrink-0 items-center justify-center overflow-hidden border bg-white shadow-xs',
        SIZE_CLASSES[size],
        className,
      )}
    >
      <img
        src="/siram-logo.png"
        alt={alt}
        aria-hidden={alt === '' ? true : undefined}
        className="size-full object-contain"
      />
    </span>
  )
}
