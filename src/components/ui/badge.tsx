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
        discount:
          "bg-surface/85 text-foreground border border-foreground/10 backdrop-blur-md",
        hot: "bg-surface/85 text-hot border border-hot/20 backdrop-blur-md",
        cold: "bg-surface/85 text-cold border border-cold/20 backdrop-blur-md",
        neutral: "bg-surface/85 text-foreground border border-border backdrop-blur-md",
        expired: "bg-surface/80 text-muted border border-border backdrop-blur-md",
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
