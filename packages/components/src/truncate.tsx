'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePersistFn } from '@airdrop/shared/hooks';
import { cn } from '@airdrop/ui/utils';

export interface TruncateProps {
  text?: string;
  children?: string;
  endLength?: number;
  className?: string;
  ellipsis?: string;
}

export const Truncate = (props: TruncateProps) => {
  const { endLength = 4, className, ellipsis = '...' } = props;
  const text = props.text || props.children || '';

  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  const [startChars, setStartChars] = useState<number>(text.length);

  const displayText = useMemo(() => {
    if (startChars <= 0) {
      return text; // showing by default truncate effect
    }
    if (startChars >= text.length - endLength) {
      return text;
    }

    return (
      text.substring(0, startChars) +
      ellipsis +
      text.substring(text.length - endLength)
    );
  }, [text, startChars, endLength, ellipsis]);

  const calculateTruncation = usePersistFn(() => {
    if (!containerRef.current || !textRef.current) return;

    const containerWidth = containerRef.current.clientWidth;
    const textWidth = textRef.current.scrollWidth;

    // If text fits, no truncation needed
    if (textWidth <= containerWidth) {
      setStartChars(text.length);
      return;
    }

    // Binary search to find optimal truncation point
    let low = 0;
    let high = text.length - endLength - 1;
    let mid = high;

    while (low <= high) {
      mid = Math.floor((low + high) / 2);

      // Try with this truncation
      const testText =
        text.substring(0, mid) +
        ellipsis +
        text.substring(text.length - endLength);
      textRef.current.textContent = testText;

      if (textRef.current.scrollWidth > containerWidth) {
        // Still too long
        high = mid - 1;
      } else {
        // This works, but see if we can show more
        low = mid + 1;
      }
    }

    // Restore the original text for measurement purposes
    textRef.current.textContent = text;

    // Set the optimal number of start characters
    setStartChars(high);
  });

  useLayoutEffect(() => {
    calculateTruncation();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- calculateTruncation is ref-stable via usePersistFn
  }, [text, endLength, ellipsis]);

  useEffect(() => {
    const resizeObserver = new ResizeObserver(() => {
      calculateTruncation();
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- calculateTruncation is ref-stable via usePersistFn
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn('overflow-hidden whitespace-nowrap', className)}
    >
      <span
        ref={textRef}
        className="pointer-events-none invisible fixed bottom-0 left-0 -z-10 h-0"
      >
        {text}
      </span>
      <span className={cn(startChars <= 0 && 'truncate')}>{displayText}</span>
    </div>
  );
};
