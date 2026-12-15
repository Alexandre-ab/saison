import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "bg-foreground text-surface",
        subtle: "bg-surface-muted text-foreground",
        discount: "bg-foreground/90 text-surface backdrop-blur-sm",
        hot: "bg-surface/90 text-hot border border-hot/20 backdrop-blur-sm",
        cold: "bg-surface/90 text-cold border border-cold/20 backdrop-blur-sm",
        neutral: "bg-surface/90 text-foreground border border-border backdrop-blur-sm",
        expired: "bg-muted/90 text-surface backdrop-blur-sm",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
