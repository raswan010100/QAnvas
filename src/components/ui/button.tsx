import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors disabled:cursor-wait disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default: "border-line bg-panel text-ink hover:bg-canvas",
        primary: "border-accent bg-accent text-white hover:brightness-110",
        ghost: "border-transparent bg-transparent text-muted hover:text-ink",
        danger: "border-line bg-panel text-danger hover:bg-danger/10",
        onAccent: "border-white/25 bg-white/10 text-white hover:bg-white/20",
        inverse: "border-white bg-white text-accent font-semibold hover:bg-white/90",
      },
      size: {
        default: "h-9 px-3 text-sm",
        sm: "h-8 px-2.5 text-[13px]",
        icon: "size-8 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
