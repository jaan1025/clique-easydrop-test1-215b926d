import { Slot } from '@radix-ui/react-slot';
import { cn } from '@airdrop/ui/utils';

export interface IconProps extends React.SVGProps<SVGSVGElement> {}

export const TwitterIcon = (props: IconProps) => {
  const { className, ...rest } = props;
  return (
    // @ts-expect-error svg types
    <Slot className={cn('size-6', className)} {...rest}>
      <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
          fill="currentColor"
        />
      </svg>
    </Slot>
  );
};
