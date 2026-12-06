'use client';

import { createElement, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { cn } from '@airdrop/ui/utils';
import { uniq } from 'es-toolkit/array';

import '../styles/index.css';

// https://remarkjs.github.io/react-markdown/

export interface MarkdownContentProps {
  children: string;
  styles?: Record<string, React.CSSProperties>;
  className?: React.HTMLAttributes<HTMLDivElement>['className'];
  style?: React.HTMLAttributes<HTMLDivElement>['style'];
}

export const MarkdownViewer = (props: MarkdownContentProps) => {
  const { children, styles, className, style } = props;

  const defaultElementAttrs: Record<
    string,
    Record<string, any>
  > = useMemo(() => {
    return {
      a: {
        target: '_blank',
        rel: 'noopener noreferrer',
      },
    };
  }, []);

  const keys = useMemo(() => {
    return uniq([
      ...Object.keys(defaultElementAttrs),
      ...Object.keys(styles || {}),
    ]);
  }, [defaultElementAttrs, styles]);

  const components = useMemo(() => {
    return {
      ...keys.reduce((ret, key) => {
        return {
          ...ret,
          [key]: ({ node, style, ...props }: any) => {
            const defaultElementAttr = defaultElementAttrs[key];
            const { style: defaultElementStyle, ...restProps } =
              defaultElementAttr || {};
            return createElement(key, {
              style: {
                ...defaultElementStyle,
                ...style,
                ...styles?.[key],
              },
              ...restProps,
              ...props,
            });
          },
        };
      }, {}),
    };
  }, [defaultElementAttrs, keys, styles]);

  return (
    <div className={cn('prose max-w-full', className)} style={style}>
      <ReactMarkdown
        remarkPlugins={[[remarkGfm]]}
        rehypePlugins={[rehypeRaw]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
};
