'use client';

import { useState } from 'react';
import { cn } from '@airdrop/ui/utils';
import { Button } from '@airdrop/ui/button';
import { ChevronRightIcon } from 'lucide-react';
import { LoadingButton } from './loading-button';
import { useIsMobileLayout } from '@airdrop/shared/hooks';

export interface ConnectCardProps {
  icon: React.ReactNode;
  name: string;
  description?: string;
  tag?: string;
  tagClassName?: string;
  className?: string;

  connected: boolean;
  connecting?: boolean;
  userInfo?: {
    name?: string;
    avatar?: string;
  };

  onConnect: () => void | Promise<void>;
  onDisconnect: () => void | Promise<void>;

  connectLabel?: string;
  connectingLabel?: string;
  connectedLabel?: React.ReactNode;
  disconnectLabel?: string;

  more?: React.ReactNode;
}

export const ConnectCard = (props: ConnectCardProps) => {
  const {
    icon,
    name,
    description,
    tag,
    tagClassName,
    className,
    connected,
    connecting: connectingProp = false,
    userInfo,
    onConnect,
    onDisconnect,
    connectLabel,
    connectingLabel = 'Connecting...',
    connectedLabel,
    disconnectLabel = 'Disconnect',
    more,
  } = props;

  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const isMobile = useIsMobileLayout();

  const connecting = connectingProp || isConnecting;

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      await onConnect();
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      await onDisconnect();
    } finally {
      setIsDisconnecting(false);
    }
  };

  const label = connected
    ? (connectedLabel ?? (
        <ConnectedInfo
          userInfo={userInfo}
          tag={tag}
          tagClassName={tagClassName}
        />
      ))
    : connecting
      ? connectingLabel
      : (connectLabel ?? `Connect ${name}`);

  const action = connected ? (
    <LoadingButton
      loading={isDisconnecting}
      size="sm"
      variant="destructive"
      onClick={handleDisconnect}
      className="shrink-0"
    >
      {disconnectLabel}
    </LoadingButton>
  ) : (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleConnect}
      disabled={connecting}
    >
      <ChevronRightIcon className="size-4" />
    </Button>
  );

  if (connected && isMobile) {
    return (
      <div
        className={cn(
          'stack gap-3 rounded-xl bg-secondary p-3 sm:px-4',
          className,
        )}
      >
        <div className="flex min-h-10 items-center gap-2">
          {icon}
          <div className="flex flex-1 items-center">
            <LabelContent
              value={label}
              onClick={!connected && !connecting ? handleConnect : undefined}
            />
          </div>
          {action}
        </div>
        {description && (
          <p className="text-sm leading-tight opacity-60">{description}</p>
        )}
        {more}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'stack gap-3 rounded-xl bg-secondary p-3 sm:px-4',
        className,
      )}
    >
      <div className="flex items-stretch gap-4">
        <div className="stack justify-center">{icon}</div>
        <div className="stack flex-1 justify-center gap-2">
          <LabelContent
            value={label}
            onClick={!connected && !connecting ? handleConnect : undefined}
          />
          {description && (
            <p className="text-sm leading-tight opacity-60">{description}</p>
          )}
        </div>
        <div className="stack justify-center">{action}</div>
      </div>
      {more}
    </div>
  );
};

const LabelContent = ({
  value,
  onClick,
}: {
  value: React.ReactNode;
  onClick?: () => void;
}) => (
  <div className="flex flex-1 items-center" onClick={onClick}>
    {typeof value === 'string' ? (
      <p className="text-sm sm:text-base">{value}</p>
    ) : (
      value
    )}
  </div>
);

const ConnectedInfo = ({
  userInfo,
  tag,
  tagClassName,
}: {
  userInfo?: { name?: string; avatar?: string };
  tag?: string;
  tagClassName?: string;
}) => (
  <div className="flex flex-1 items-center gap-2.5 overflow-hidden">
    <span className="truncate text-sm sm:text-base">{userInfo?.name}</span>
    {userInfo?.avatar && (
      <img src={userInfo.avatar} className="size-8 rounded-full" alt="avatar" />
    )}
    {tag && (
      <span
        className={cn(
          'rounded-[4px] bg-primary/15 px-2 py-1 text-sm leading-none text-primary sm:text-base',
          tagClassName,
        )}
      >
        {tag}
      </span>
    )}
  </div>
);
