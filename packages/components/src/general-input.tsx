import React from 'react';
import { Input } from '@airdrop/ui/input';
import { cn } from '@airdrop/ui/utils';

export interface GeneralInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
}

export const GeneralInput = (props: GeneralInputProps) => {
  const { value, onChange, placeholder, icon, className } = props;
  return (
    <div
      className={cn(
        'flex min-h-16 items-center gap-2 rounded-sm bg-primary/3 px-3.5 py-2.5',
        className,
      )}
    >
      {icon}
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="ring-none rounded-none border-none px-0 shadow-none placeholder:text-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0"
      />
    </div>
  );
};
