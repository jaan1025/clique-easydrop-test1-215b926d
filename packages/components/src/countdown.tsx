'use client';

import { useCountdownLeft } from '@airdrop/shared/hooks';
import { cn } from '@airdrop/ui/utils';
import { useMemo } from 'react';

export interface CountdownProps {
  endAt: number;
  className?: string;
  itemClassName?: string;
  valueClassName?: string;
  labelClassName?: string;
  separatorClassName?: string;
  labelMap?: {
    days?: string;
    hours?: string;
    minutes?: string;
    seconds?: string;
  };
}

export const Countdown = (props: CountdownProps) => {
  const {
    endAt,
    className,
    itemClassName,
    valueClassName,
    labelClassName,
    separatorClassName,
    labelMap,
  } = props;

  const left = useCountdownLeft(endAt);
  const items = useMemo(() => {
    const { days, hours, minutes, seconds } = left;
    const defaultLabelMap = {
      days: 'days',
      hours: 'hours',
      minutes: 'minutes',
      seconds: 'seconds',
    };
    const finalLabelMap = { ...defaultLabelMap, ...labelMap };
    return [
      { label: finalLabelMap.days, value: days },
      { label: finalLabelMap.hours, value: hours },
      { label: finalLabelMap.minutes, value: minutes },
      { label: finalLabelMap.seconds, value: seconds },
    ];
  }, [left, labelMap]);

  return (
    <div className={cn('flex items-center', className)}>
      {items.map((item, index) => (
        <CountdownItem
          key={item.label}
          label={item.label}
          value={item.value}
          index={index}
          itemClassName={itemClassName}
          valueClassName={valueClassName}
          labelClassName={labelClassName}
          separatorClassName={separatorClassName}
        />
      ))}
    </div>
  );
};

const CountdownItem = (props: {
  label: string;
  value: number;
  index: number;
  itemClassName?: string;
  valueClassName?: string;
  labelClassName?: string;
  separatorClassName?: string;
}) => {
  const {
    label,
    value,
    index,
    itemClassName,
    valueClassName,
    labelClassName,
    separatorClassName,
  } = props;

  const valueArea = (
    <div className={cn('text-center text-2xl sm:text-5xl', valueClassName)}>
      {String(value).padStart(2, '0')}
    </div>
  );
  const labelArea = (
    <div
      className={cn(
        'flex justify-center text-center text-sm uppercase sm:text-xl',
        labelClassName,
      )}
    >
      {label}
    </div>
  );
  const separatorArea =
    index === 0 ? null : (
      <div
        className={cn(
          'flex items-center px-2 text-2xl sm:text-5xl',
          separatorClassName,
        )}
      >
        <div className="h-[1em] w-[0.25em]">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 10 40"
            className="h-full w-full"
          >
            <circle cx="5" cy="14" r="3" fill="currentColor" />
            <circle cx="5" cy="26" r="3" fill="currentColor" />
          </svg>
        </div>
      </div>
    );

  return (
    <div
      className={cn('grid', itemClassName)}
      style={{
        gridTemplateColumns: `max-content max-content`,
      }}
    >
      {separatorArea}
      {valueArea}
      <div />
      {labelArea}
    </div>
  );
};
