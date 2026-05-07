import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fun-blue)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-95",
  {
    variants: {
      variant: {
        default: "bg-[var(--fun-blue)] text-white hover:bg-[#3651D4] shadow-[0_4px_0_0_#2D46B0] hover:shadow-[0_2px_0_0_#2D46B0] hover:translate-y-[2px] active:shadow-none active:translate-y-[4px]",
        destructive: "bg-[var(--fun-coral)] text-white hover:bg-[#D93A5E] shadow-[0_4px_0_0_#B82E4D] hover:shadow-[0_2px_0_0_#B82E4D] hover:translate-y-[2px]",
        outline: "border-2 border-[var(--fun-blue)] bg-white text-[var(--fun-blue)] hover:bg-[#EBF0FF] shadow-[0_4px_0_0_#C5D2F5] hover:shadow-[0_2px_0_0_#C5D2F5] hover:translate-y-[2px]",
        secondary: "bg-[var(--fun-yellow)] text-[var(--foreground)] hover:bg-[#F5C542] shadow-[0_4px_0_0_#D4A830] hover:shadow-[0_2px_0_0_#D4A830] hover:translate-y-[2px]",
        ghost: "text-[var(--foreground)] hover:bg-[var(--muted)] rounded-xl",
        link: "text-[var(--fun-blue)] underline-offset-4 hover:underline font-bold",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 px-4 text-xs",
        lg: "h-12 px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
