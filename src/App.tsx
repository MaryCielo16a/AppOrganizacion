import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from './store/AppContext';
import { useAuth } from './store/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { LockScreen } from './components/LockScreen';
import { Sidebar } from './components/Sidebar';
import { TaskList } from './components/TaskList';
import { TaskDetail } from './components/TaskDetail';
import { Calendar } from './components/Calendar';
import { PomodoroTimer } from './components/PomodoroTimer';
import { EisenhowerView } from './components/EisenhowerView';
import { AreasView } from './components/AreasView';
import { RoutineView } from './components/RoutineView';
import { AIAssistant } from './components/AIAssistant';
import { SuggestionsPanel } from './components/SuggestionsPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { Toast } from './components/Toast';
import { OnboardingGuide } from './components/OnboardingGuide';
import { FocusOverlay } from './components/FocusOverlay';
import { StatsView } from './components/StatsView';
import { HabitsView } from './components/HabitsView';
import { DiaryView } from './components/DiaryView';
import { NotificationBanner } from './components/NotificationBanner';
import { Gamification } from './components/Gamification';
import { mmss } from './utils/date';

export function App() {
  const { user, loading, justRegistered, clearJustRegistered } = useAuth();
  const {
    state,
    vista,
    detalleId,
    pomodoro,
    cerrarDetalle,
    setAjustesAbiertos,
    ajustesAbiertos,
    sidebarAbierto,
    setSidebarAbierto,
  } = useApp();

  const { theme, darkRunning, lockEnabled, lockPin, lockTimeout } = state.ajustes;

  // --- Bloqueo de app ---
  const [locked, setLocked] = useState(false);
  const lastActivity = useRef(Date.now());

  const resetActivity = useCallback(() => {
    lastActivity.current = Date.now();
  }, []);

  // Bloquear al cambiar de pestaña (visibilitychange).
  useEffect(() => {
    if (!lockEnabled || !lockPin) return;
    const onVisChange = () => {
      if (document.hidden) return;
      const elapsed = (Date.now() - lastActivity.current) / 60_000;
      if (elapsed >= lockTimeout) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [lockEnabled, lockPin, lockTimeout]);

  // Temporizador de inactividad.
  useEffect(() => {
    if (!lockEnabled || !lockPin) return;
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'] as const;
    const handler = () => { lastActivity.current = Date.now(); };
    events.forEach((e) => window.addEventListener(e, handler, { passive: true }));
    const interval = window.setInterval(() => {
      const elapsed = (Date.now() - lastActivity.current) / 60_000;
      if (elapsed >= lockTimeout) setLocked(true);
    }, 30_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, handler));
      window.clearInterval(interval);
    };
  }, [lockEnabled, lockPin, lockTimeout]);

  const handleUnlock = useCallback(() => {
    setLocked(false);
    resetActivity();
  }, [resetActivity]);

  // Tema de color y "modo oscuro al ejecutar".
  useEffect(() => {
    document.body.dataset.theme = theme;
    document.body.classList.toggle('dimmed', darkRunning && pomodoro.corriendo);
  }, [darkRunning, pomodoro.corriendo, theme]);

  // Cuenta atrás en el título de la pestaña.
  useEffect(() => {
    const base = 'Organizador · Tareas y Pomodoro';
    document.title = pomodoro.corriendo ? `${mmss(pomodoro.restante)} · ${base}` : base;
  }, [pomodoro.corriendo, pomodoro.restante]);

  // Atajos: Espacio inicia/pausa, Escape cierra paneles.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.matches('input, textarea, select')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        pomodoro.alternar();
      }
      if (e.key === 'Escape') {
        cerrarDetalle();
        setAjustesAbiertos(false);
        setSidebarAbierto(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cerrarDetalle, pomodoro, setAjustesAbiertos, setSidebarAbierto]);

  if (loading) {
    return <div className="auth-loading">Cargando...</div>;
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (locked && lockEnabled && lockPin) {
    return <LockScreen pin={lockPin} onUnlock={handleUnlock} />;
  }

  return (
    <>
      <NotificationBanner />
      <div id="app">
        <button
          type="button"
          className="hamburger"
          aria-label="Abrir menú"
          onClick={() => setSidebarAbierto(true)}
        >
          ☰
        </button>
        {sidebarAbierto && (
          <div className="sidebar-overlay" onClick={() => setSidebarAbierto(false)} />
        )}
        <Sidebar />
        <main id="main">
          {vista === 'calendario' ? (
            <Calendar />
          ) : vista === 'pomodoro' ? (
            <PomodoroTimer />
          ) : vista === 'eisenhower' ? (
            <EisenhowerView />
          ) : vista === 'areas' ? (
            <AreasView />
          ) : vista === 'rutina' ? (
            <RoutineView />
          ) : vista === 'habitos' ? (
            <HabitsView />
          ) : vista === 'diario' ? (
            <DiaryView />
          ) : vista === 'estadisticas' ? (
            <StatsView />
          ) : vista === 'asistente' ? (
            <AIAssistant />
          ) : (
            <TaskList />
          )}
        </main>
        <SuggestionsPanel />
        {detalleId && <TaskDetail />}
      </div>
      {ajustesAbiertos && <SettingsPanel />}
      {justRegistered && (
        <OnboardingGuide
          userName={user.displayName?.split(' ')[0] ?? 'usuario'}
          onComplete={clearJustRegistered}
        />
      )}
      <FocusOverlay />
      <Toast />
      <Gamification />
    </>
  );
}
