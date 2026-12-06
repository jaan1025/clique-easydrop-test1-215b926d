import { cn } from '@airdrop/ui/utils';
import { useCallback, useMemo } from 'react';
import { useMeasure } from 'react-use';

const groups = <T,>(items: T[], columns: number): T[][] => {
  const groups = [];
  for (let i = 0; i < items.length; i += columns) {
    groups.push(items.slice(i, i + columns));
  }
  return groups;
};

export const Progress = <TItem extends Record<string, unknown>>(props: {
  items: TItem[];

  activeIndex: number;
  completeIndex: number;

  nodePosition?: 'start' | 'end';
  renderNode?: (params: {
    item: TItem;
    index: number;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;
  renderContent?: (params: {
    item: TItem;
    index: number;
    reversed: boolean;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;
  renderLine?: (params: {
    item: TItem;
    index: number;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;

  turnProps?: {
    radius?: number;
    activeClassName?: string;
    completeClassName?: string;
  };
}) => {
  const {
    items,

    activeIndex,
    completeIndex,

    nodePosition = 'start',
    renderNode,
    renderContent,
    renderLine,

    turnProps,
  } = props;

  const [measureRef, bounds] = useMeasure<HTMLDivElement>();
  const containerRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) measureRef(node);
    },
    [measureRef],
  );
  const columns = useMemo(() => {
    const width = bounds?.width || 0;
    if (!width) return 4;
    const minColumnWidth = 140; // approximate minimum width per step
    const calculated = Math.floor(width / minColumnWidth);
    return Math.max(1, Math.min(items.length, calculated));
  }, [bounds?.width, items.length]);
  const rows = useMemo(() => {
    return Math.ceil(items.length / columns);
  }, [items.length, columns]);
  const rowHeight = useMemo(() => {
    return (bounds?.height || 0) / rows;
  }, [bounds?.height, rows]);

  const grouped = useMemo(() => groups(items, columns), [items, columns]);

  return (
    <div ref={containerRef}>
      {grouped.map((rowItems, rowIndex) => {
        const isEvenRow = rowIndex % 2 === 0;
        const isFirstRow = rowIndex === 0;
        const isLastRow = rowIndex === grouped.length - 1;
        const renderHeadTurn = () => {
          if (isEvenRow) {
            const nextItemIndex = rowIndex * columns;
            return isFirstRow ? null : (
              <Turn
                {...turnProps}
                corner="bottom-left"
                rowHeight={rowHeight}
                complete={completeIndex >= nextItemIndex}
                active={activeIndex >= nextItemIndex}
              />
            );
          } else {
            const nextItemIndex = (rowIndex + 1) * columns;
            return isLastRow ? null : (
              <Turn
                {...turnProps}
                corner="top-left"
                rowHeight={rowHeight}
                complete={completeIndex >= nextItemIndex}
                active={activeIndex >= nextItemIndex}
              />
            );
          }
        };
        const renderTailTurn = () => {
          if (isEvenRow) {
            const prevItemIndex = (rowIndex + 1) * columns;
            return isLastRow ? null : (
              <Turn
                {...turnProps}
                corner="top-right"
                rowHeight={rowHeight}
                complete={completeIndex >= prevItemIndex}
                active={activeIndex >= prevItemIndex}
              />
            );
          } else {
            const prevItemIndex = rowIndex * columns;
            return isFirstRow ? null : (
              <Turn
                {...turnProps}
                corner="bottom-right"
                rowHeight={rowHeight}
                complete={completeIndex >= prevItemIndex}
                active={activeIndex >= prevItemIndex}
              />
            );
          }
        };
        const shouldReverse = !isEvenRow;
        return (
          <div key={rowIndex} className="flex items-stretch">
            {renderHeadTurn()}
            <div
              className="reverse grid flex-1"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              }}
            >
              {shouldReverse
                ? Array.from({ length: columns - rowItems.length }).map(
                    (_, index) => <div key={`placeholder-${index}`} />,
                  )
                : null}
              {rowItems.map((item, itemIndex) => {
                const realIndex = rowIndex * columns + itemIndex;
                const active = realIndex <= activeIndex;
                const complete = realIndex <= completeIndex;
                return (
                  <Node
                    key={itemIndex}
                    item={item}
                    rowIndex={rowIndex}
                    active={active}
                    complete={complete}
                    nodePosition={nodePosition}
                    renderNode={renderNode}
                    renderContent={renderContent}
                    renderLine={renderLine}
                    index={realIndex}
                    style={{
                      order: shouldReverse
                        ? columns - 1 - itemIndex
                        : itemIndex,
                    }}
                  />
                );
              })}
            </div>
            {renderTailTurn()}
          </div>
        );
      })}
    </div>
  );
};

const Node = <TItem extends Record<string, unknown>>(props: {
  item: TItem;
  index: number;
  rowIndex: number;
  active: boolean;
  complete: boolean;
  nodePosition?: 'start' | 'end';
  renderNode?: (params: {
    item: TItem;
    index: number;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;
  renderContent?: (params: {
    item: TItem;
    index: number;
    reversed: boolean;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;
  renderLine?: (params: {
    item: TItem;
    index: number;
    complete: boolean;
    active: boolean;
  }) => React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const {
    item,
    rowIndex,
    active,
    complete,
    nodePosition = 'start',
    renderNode,
    renderContent,
    renderLine,
    index,
    className,
    style,
  } = props;
  const reversed = rowIndex % 2 === 1;

  const node = renderNode ? (
    renderNode({ item, index, complete, active })
  ) : (
    <div
      className={cn(
        'size-3 rounded-full border-3 border-[#D2D2D2] bg-background',
        (active || complete) && 'border-primary',
        complete && 'bg-primary',
      )}
    />
  );
  const line = renderLine ? (
    renderLine({ item, index, complete, active })
  ) : (
    <div className={cn('h-1 w-full bg-muted', complete && 'bg-primary')} />
  );
  const content = renderContent
    ? renderContent({ item, index, reversed, complete, active })
    : null;

  return (
    <div className={cn(className)} style={style}>
      <div
        className={cn(
          'relative flex items-center py-2',
          reversed && 'flex-row-reverse',
        )}
      >
        {/* Line */}
        {nodePosition === 'end' ? line : null}
        {/* Point */}
        {node}
        {/* Line */}
        {nodePosition === 'start' ? line : null}
      </div>
      {content}
    </div>
  );
};

export const Turn = (props: {
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  rowHeight: number;
  radius?: number;
  complete?: boolean;
  active?: boolean;
  activeClassName?: string;
  completeClassName?: string;
}) => {
  const {
    corner,
    rowHeight,
    radius = 32,
    complete = false,
    active = false,
    activeClassName,
    completeClassName,
  } = props;

  const translateXY = useMemo(() => {
    if (corner === 'top-left') {
      return `translateX(${4}px) translateY(${14 - 2}px)`;
    }
    if (corner === 'top-right') {
      return `translateX(-${radius}px) translateY(${12}px)`;
    }
    if (corner === 'bottom-left') {
      return `translateX(${4}px)  translateY(-100%) translateY(${14 + 2}px)`;
    }
    if (corner === 'bottom-right') {
      return `translateX(-${radius}px) translateY(-100%) translateY(${14 + 2}px)`;
    }
  }, [corner, radius]);

  return (
    <div
      className="h-full overflow-hidden"
      style={{
        height: rowHeight,
        width: radius,
      }}
    >
      <div
        data-corner={corner}
        className={cn(
          'h-full border-[4px]',
          active
            ? complete
              ? completeClassName || 'border-primary'
              : activeClassName || 'border-background'
            : 'border-muted',
        )}
        style={{
          width: radius * 2,
          height: rowHeight + 4,
          transform: translateXY,
          borderRadius: radius,
        }}
      />
    </div>
  );
};
