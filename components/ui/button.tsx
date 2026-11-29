import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
const variants = cva('rp-ui-button', {
      variants: {
            variant: {
                  default: 'rp-ui-button-primary',
                  outline: 'rp-ui-button-outline',
                  ghost: 'rp-ui-button-ghost',
            },
            size: {
                  default: 'rp-ui-button-default-size',
                  sm: 'rp-ui-button-sm',
                  icon: 'rp-ui-button-icon',
            },
      },
      defaultVariants: { variant: 'default', size: 'default' },
});
export interface ButtonProps
      extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof variants> {
      asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
      ({ className, variant, size, asChild, ...props }, ref) => {
            const Comp = asChild ? Slot : 'button';
            return (
                  <Comp
                        ref={ref}
                        className={cn(variants({ variant, size }), className)}
                        {...props}
                  />
            );
      },
);
Button.displayName = 'Button';
