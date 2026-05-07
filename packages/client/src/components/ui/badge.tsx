import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border-2 px-3 py-0.5 text-xs font-bold transition-all",
  {
    variants: {
      variant: {
        default: "border-[var(--fun-blue)] bg-[#EBF0FF] text-[var(--fun-blue)]",
        secondary: "border-[var(--fun-yellow)] bg-[#FFF8E0] text-[#8B7300]",
        destructive: "border-[var(--fun-coral)] bg-[#FFF0F3] text-[var(--fun-coral)]",
        outline: "text-[var(--foreground)] border-[var(--border)] bg-white",
        success: "border-[var(--fun-green)] bg-[#E0FFF5] text-[#008060]",
        warning: "border-[var(--fun-orange)] bg-[#FFF5E6] text-[#8B5E00]",
        danger: "border-[var(--fun-coral)] bg-[#FFF0F3] text-[var(--fun-coral)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
