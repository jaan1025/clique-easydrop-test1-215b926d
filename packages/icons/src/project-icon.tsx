import { Slot } from '@radix-ui/react-slot';
import { cn } from '@airdrop/ui/utils';

export interface IconProps extends React.SVGProps<SVGSVGElement> {}

export const ProjectIcon = (props: IconProps) => {
  const { className, ...rest } = props;
  return (
    // @ts-expect-error svg types
    <Slot className={cn('size-6 text-destructive', className)} {...rest}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="92"
        height="91"
        viewBox="0 0 92 91"
        fill="none"
      ></svg>
    </Slot>
  );
};
