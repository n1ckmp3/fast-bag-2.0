import { useCallback, useEffect, useState } from 'react';
import { ReservationFormPage } from './components/form/ReservationFormPage';
import { AttendedReservationScreen } from './components/kiosk/AttendedReservationScreen';
import { BaggageScreen } from './components/kiosk/BaggageScreen';
import { CheckInScreen } from './components/kiosk/CheckInScreen';
import { CompletionScreen } from './components/kiosk/CompletionScreen';
import { HomeScreen } from './components/kiosk/HomeScreen';
import { IdentificationScreen } from './components/kiosk/IdentificationScreen';
import { KioskShell } from './components/kiosk/KioskShell';
import { ReservationScreen } from './components/kiosk/ReservationScreen';
import { isReservationFormPath } from './lib/formUrl';
import type { IdentifiedReservation } from './types/api';

type KioskScreen =
  | { name: 'home' }
  | { name: 'identification' }
  | { name: 'blocked'; reservation: IdentifiedReservation }
  | { name: 'attended'; reservation: IdentifiedReservation }
  | { name: 'checkin'; reservation: IdentifiedReservation }
  | { name: 'baggage'; reservation: IdentifiedReservation }
  | { name: 'completion'; reservation: IdentifiedReservation };

/**
 * Decide a próxima tela a partir do estado confirmado pelo servidor:
 * - reserva cancelada/inelegível → orientação de balcão;
 * - atendimento já concluído → bloqueio (cada reserva é atendida uma única vez;
 *   impede que outra pessoa reuse o código para reimprimir cartão/etiquetas);
 * - check-in pendente → confirmação de check-in (e impressão do cartão);
 * - check-in realizado (ex.: QR Code do cartão de embarque, que só existe com
 *   check-in feito) → segue direto para a etapa de bagagens, que pergunta se a
 *   pessoa precisa despachar.
 */
function nextStepScreen(reservation: IdentifiedReservation): KioskScreen {
  if (!reservation.eligibility.allowed) {
    return { name: 'blocked', reservation };
  }

  if (reservation.attendance.status === 'COMPLETED') {
    return { name: 'attended', reservation };
  }

  if (reservation.checkIn.status !== 'CHECKED_IN') {
    return { name: 'checkin', reservation };
  }

  return { name: 'baggage', reservation };
}

/** A rota /reservar abre a página pública de reserva; as demais, o totem. */
export default function App() {
  return isReservationFormPath() ? <ReservationFormPage /> : <KioskApp />;
}

function KioskApp() {
  const [screen, setScreen] = useState<KioskScreen>({ name: 'home' });

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [screen.name]);

  const goHome = useCallback(() => setScreen({ name: 'home' }), []);
  const startAttendance = useCallback(() => setScreen({ name: 'identification' }), []);
  const backToIdentification = useCallback(() => setScreen({ name: 'identification' }), []);

  const handleIdentified = useCallback(
    (reservation: IdentifiedReservation) => setScreen(nextStepScreen(reservation)),
    [],
  );

  const continueFromCheckIn = useCallback((reservation: IdentifiedReservation) => {
    setScreen({ name: 'baggage', reservation });
  }, []);

  const finishToCompletion = useCallback((reservation: IdentifiedReservation) => {
    setScreen({ name: 'completion', reservation });
  }, []);

  const backToBaggage = useCallback(() => {
    setScreen((current) =>
      current.name === 'completion' ? { name: 'baggage', reservation: current.reservation } : current,
    );
  }, []);

  return (
    <KioskShell canGoHome={screen.name !== 'home'} onHome={goHome}>
      {screen.name === 'home' ? <HomeScreen onStart={startAttendance} /> : null}

      {screen.name === 'identification' ? (
        <IdentificationScreen onIdentified={handleIdentified} onHome={goHome} />
      ) : null}

      {screen.name === 'blocked' ? (
        <ReservationScreen
          reservation={screen.reservation}
          onBack={backToIdentification}
          onHome={goHome}
        />
      ) : null}

      {screen.name === 'attended' ? (
        <AttendedReservationScreen
          reservation={screen.reservation}
          onBack={backToIdentification}
          onHome={goHome}
        />
      ) : null}

      {screen.name === 'checkin' ? (
        <CheckInScreen
          reservation={screen.reservation}
          onContinue={continueFromCheckIn}
          onBack={backToIdentification}
          onHome={goHome}
        />
      ) : null}

      {screen.name === 'baggage' ? (
        <BaggageScreen
          reservation={screen.reservation}
          onBack={backToIdentification}
          onFinish={finishToCompletion}
          onHome={goHome}
        />
      ) : null}

      {screen.name === 'completion' ? (
        <CompletionScreen
          reservation={screen.reservation}
          onHome={goHome}
          onIdentifyAnother={backToIdentification}
          onBackToBaggage={backToBaggage}
        />
      ) : null}
    </KioskShell>
  );
}
