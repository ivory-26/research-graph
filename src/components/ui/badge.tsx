import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../../lib/utils"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-specimen min-h-6.5 border border-transparent px-2.5 py-0.5 font-mono text-xs font-medium tracking-wide tabular-nums whitespace-nowrap transition-[color,background-color,border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default:
          "border border-primary/50 border-l-2 border-l-primary bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "border border-border border-l-2 border-l-border-strong bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "border border-destructive/35 border-l-2 border-l-destructive bg-destructive/12 text-destructive focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 [a&]:hover:bg-destructive/20",
        outline:
          "border border-border border-l-2 border-l-muted-foreground/60 bg-transparent text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost:
          "border-transparent [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "border-transparent text-primary underline-offset-4 [a&]:hover:underline",
        brand:
          "border border-brand/30 border-l-2 border-l-brand bg-brand/10 text-brand [a&]:hover:bg-brand/20",
        success:
          "border border-status-ok/30 border-l-2 border-l-status-ok bg-status-ok/10 text-status-ok",
        warning:
          "border border-status-warn/30 border-l-2 border-l-status-warn bg-status-warn/10 text-status-warn",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
