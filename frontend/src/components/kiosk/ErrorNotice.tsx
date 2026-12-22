import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';

interface ErrorNoticeProps {
  message: string;
  tone?: 'light' | 'dark';
  /** Quando informado, exibe o botão "Tentar novamente". */
  onRetry?: () => void;
  /** true enquanto a nova tentativa está em andamento. */
  retrying?: boolean;
  className?: string;
}

/** Aviso de erro acessível (role="alert") com nova tentativa opcional. */
export function ErrorNotice({
  message,
  tone = 'light',
  onRetry,
  retrying = false,
  className,
}: ErrorNoticeProps) {
  const dark = tone === 'dark';

  return (
    <div
      role="alert"
      className={cn(
        'rounded-[16px] border px-3.5 py-3 text-[12.5px] leading-snug',
        dark
          ? 'border-[#ffb4a8]/30 bg-[#a12a1f]/35 text-[#ffe3dd]'
          : 'border-danger/25 bg-danger-soft text-danger',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2.3} aria-hidden="true" />
        <span>{message}</span>
      </div>

      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className={cn(
            'mt-2.5 inline-flex h-10 items-center gap-2 rounded-[11px] px-3.5 text-[12px] font-bold transition-colors disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4',
            dark
              ? 'bg-white/10 text-white hover:bg-white/15 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#45130e]'
              : 'bg-white text-danger hover:bg-white/70 focus-visible:ring-danger/35 focus-visible:ring-offset-2 focus-visible:ring-offset-danger-soft',
          )}
        >
          {retrying ? (
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          )}
          Tentar novamente
        </button>
      ) : null}
    </div>
  );
}
