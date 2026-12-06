import { ConnectCard, Truncate } from '@airdrop/components';
import { WalletIcon } from '@airdrop/icons';
import { getAppKit } from '@airdrop/chain-evm-kit/config';
import {
  useAccount,
  useAccountEffect,
  type UseAccountEffectParameters,
  useDisconnect,
} from 'wagmi';

export interface ConnectEVMProps {
  className?: string;
  onConnect?: UseAccountEffectParameters['onConnect'];
  onDisconnect?: UseAccountEffectParameters['onDisconnect'];
}

export const ConnectEVM = (props: ConnectEVMProps) => {
  const { className, onConnect, onDisconnect } = props;

  const { disconnectAsync } = useDisconnect();
  const { address } = useAccount();

  useAccountEffect({ onConnect, onDisconnect });

  return (
    <ConnectCard
      icon={<WalletIcon className="shrink-0" />}
      name="Wallet"
      connected={!!address}
      userInfo={address ? { name: address } : undefined}
      connectedLabel={
        <Truncate text={address!} className="w-0 flex-1 basis-0" />
      }
      onConnect={async () => {
        // Open the connect modal via the kit's singleton handle. Apps must not
        // import `@reown/appkit/react` directly: pnpm peer-keying gives the app
        // its own appkit instance, whose `useAppKit` never sees the kit-side
        // `createAppKit` and throws at first render.
        await getAppKit()?.open();
      }}
      onDisconnect={async () => {
        await disconnectAsync();
      }}
      className={className}
    />
  );
};
