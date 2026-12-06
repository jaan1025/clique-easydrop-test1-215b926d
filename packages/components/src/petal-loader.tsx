import { cn } from '@airdrop/ui/utils';

export interface PetalLoaderProps {
  className?: string;
  interval?: number; // s
  color?: string;
}

export const PetalLoader = ({
  className,
  color = 'currentColor',
  interval = 1.5,
}: PetalLoaderProps) => {
  return (
    <div className={cn('relative aspect-square size-6', className)}>
      {/* Create 12 petals in a chrysanthemum pattern */}
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="stack absolute left-1/2 top-1/2 aspect-[3/5] h-[50%] -translate-x-1/2 -translate-y-1/2 items-center justify-start"
          style={{
            transform: `rotate(${-i * 30}deg) translateY(-50%)`,
          }}
        >
          <div
            className={cn(
              'aspect-[1/2] w-[36%] rounded-full',
              `motion-safe:animate-[pulse_ease-in-out_infinite]`,
            )}
            style={{
              backgroundColor: color,
              animationDuration: `${interval}s`,
              animationDelay: `${(-i * interval) / 12}s`,
            }}
          />
        </div>
      ))}
    </div>
  );
};
