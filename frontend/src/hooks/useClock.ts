import { useEffect, useState } from 'react';

/** Relógio local atualizado a cada segundo para o cabeçalho do totem. */
export function useClock(): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
