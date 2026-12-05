import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Button({ asChild, className, variant = "primary", ...props }: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "outline";
}) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn("button", variant === "outline" && "button-outline", className)} {...props} />;
}
