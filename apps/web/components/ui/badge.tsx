import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-1 text-[.72rem] font-medium uppercase tracking-[.1em]",
  {
    variants: {
      variant: {
        outline: "border border-border text-muted-foreground",
        status: "bg-[rgba(45,212,168,.16)] text-[#2dd4a8]",
        delayed: "bg-[rgba(240,114,107,.16)] text-[#f5a39d]",
        accent: "bg-accent/15 text-accent",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
