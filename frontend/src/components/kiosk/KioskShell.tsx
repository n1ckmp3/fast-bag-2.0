import type { ReactNode } from 'react';
import { KioskFooter } from './KioskFooter';
import { KioskHeader } from './KioskHeader';

interface KioskShellProps {
  children: ReactNode;
  canGoHome: boolean;
  onHome: () => void;
}

/** Moldura do totem: cabeçalho laranja, área de conteúdo e rodapé legal escuro. */
export function KioskShell({ children, canGoHome, onHome }: KioskShellProps) {
  return (
    <div className="kiosk-canvas relative flex min-h-screen min-h-dvh flex-col">
      <KioskHeader canGoHome={canGoHome} onHome={onHome} />

      <main className="relative z-10 flex flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col px-5 pb-4 pt-3 sm:px-8 sm:pt-4 lg:px-12 xl:px-14 xl:pb-5 xl:pt-5">
          {children}
        </div>
      </main>

      <KioskFooter />
    </div>
  );
}
