import type {
  Area,
  DiaryEntry,
  Goal,
  GoalFocus,
  GoalHorizon,
  Habit,
  NewTaskInput,
  PersistedState,
  PomodoroSession,
  Quadrant,
  Settings,
  Subtask,
  Task,
  TaskListDef,
} from '../types';
import { DEFAULT_AREAS, DEFAULT_LISTS, DEFAULT_SETTINGS, INITIAL_STATE } from './defaults';
import { hoyISO } from '../utils/date';

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export type Action =
  | { type: 'ADD_TASK'; input: NewTaskInput }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<Task> }
  | { type: 'TOGGLE_TASK'; id: string }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'CLEAR_COMPLETED' }
  | { type: 'ADD_SESSION'; taskId: string; session: PomodoroSession }
  | { type: 'SET_ACTIVE_TASK'; id: string | null }
  | { type: 'ADD_LIST'; nombre: string; id?: string }
  | { type: 'RENAME_LIST'; id: string; nombre: string }
  | { type: 'DELETE_LIST'; id: string }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<Settings> }
  | { type: 'RESET_SETTINGS' }
  | { type: 'NEXT_ROUND' }
  | { type: 'ADD_AREA'; name: string; color: string }
  | { type: 'DELETE_AREA'; id: string }
  | { type: 'ADD_GOAL'; areaId: string; title: string; horizon?: GoalHorizon; focus?: GoalFocus }
  | { type: 'UPDATE_GOAL'; id: string; patch: Partial<Goal> }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_SUBTASK'; taskId: string; titulo: string }
  | { type: 'TOGGLE_SUBTASK'; taskId: string; subtaskId: string }
  | { type: 'DELETE_SUBTASK'; taskId: string; subtaskId: string }
  | { type: 'RENAME_SUBTASK'; taskId: string; subtaskId: string; titulo: string }
  | { type: 'SET_SUBTASK_PROGRESS'; taskId: string; subtaskId: string; enProceso: boolean }
  | { type: 'ADD_HABIT'; titulo: string; goalId: string; hora?: string }
  | { type: 'DELETE_HABIT'; id: string }
  | { type: 'UPDATE_HABIT'; id: string; patch: Partial<Habit> }
  | { type: 'TOGGLE_HABIT_DAY'; habitId: string; dia: string }
  | { type: 'REORDER_SUBTASK'; taskId: string; dragId: string; refId: string }
  | { type: 'REORDER_TASK'; dragId: string; refId: string; position: 'before' | 'after' }
  | { type: 'RESET_MI_DIA' }
  | { type: 'ADD_DIARY'; fecha: string; contenido: string; emoji: string }
  | { type: 'UPDATE_DIARY'; id: string; patch: Partial<DiaryEntry> }
  | { type: 'DELETE_DIARY'; id: string }
  | { type: 'SEED_EXAMPLES' }
  | { type: 'LOAD_CLOUD'; state: PersistedState };

/** Mueve una tarea completada al final si el ajuste está activo. */
function reordenar(tareas: Task[], id: string, ajustes: Settings): Task[] {
  const t = tareas.find((x) => x.id === id);
  if (!t || !ajustes.checkBottom || !t.hecha) return tareas;
  return [...tareas.filter((x) => x.id !== id), t];
}

function crearTarea(input: NewTaskInput): Task {
  return {
    id: uid(),
    titulo: input.titulo,
    nota: '',
    listaId: input.listaId ?? 'tareas',
    miDia: input.miDia ?? false,
    importante: input.importante ?? false,
    asignada: input.asignada ?? false,
    hecha: false,
    fecha: input.fecha ?? '',
    inicio: input.inicio ?? '',
    fin: input.fin ?? '',
    estPomos: Math.max(1, input.estPomos ?? 1),
    sesiones: [],
    creada: new Date().toISOString(),
    quadrant: input.quadrant ?? 'Q2',
    areaId: input.areaId ?? '',
    goalId: input.goalId ?? '',
    subtareas: [],
  };
}

export function reducer(state: PersistedState, action: Action): PersistedState {
  switch (action.type) {
    case 'ADD_TASK':
      return { ...state, tareas: [crearTarea(action.input), ...state.tareas] };

    case 'UPDATE_TASK':
      return {
        ...state,
        tareas: state.tareas.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      };

    case 'TOGGLE_TASK': {
      const tareas = state.tareas.map((t) =>
        t.id === action.id ? { ...t, hecha: !t.hecha } : t,
      );
      return { ...state, tareas: reordenar(tareas, action.id, state.ajustes) };
    }

    case 'DELETE_TASK':
      return {
        ...state,
        tareas: state.tareas.filter((t) => t.id !== action.id),
        tareaActiva: state.tareaActiva === action.id ? null : state.tareaActiva,
      };

    case 'CLEAR_COMPLETED': {
      const tareas = state.tareas.filter((t) => !t.hecha);
      const sigueViva = tareas.some((t) => t.id === state.tareaActiva);
      return { ...state, tareas, tareaActiva: sigueViva ? state.tareaActiva : null };
    }

    case 'ADD_SESSION': {
      const tareas = state.tareas.map((t) => {
        if (t.id !== action.taskId) return t;
        const sesiones = [...t.sesiones, action.session];
        // "Marcar tareas automáticamente": se completa al alcanzar los estimados.
        const hecha = state.ajustes.autoCheck ? sesiones.length >= t.estPomos : t.hecha;
        return { ...t, sesiones, hecha };
      });
      return { ...state, tareas: reordenar(tareas, action.taskId, state.ajustes) };
    }

    case 'SET_ACTIVE_TASK':
      return { ...state, tareaActiva: action.id };

    case 'ADD_LIST': {
      const nueva: TaskListDef = { id: action.id ?? uid(), nombre: action.nombre };
      return { ...state, listas: [...state.listas, nueva] };
    }

    case 'RENAME_LIST':
      return {
        ...state,
        listas: state.listas.map((l) => (l.id === action.id ? { ...l, nombre: action.nombre } : l)),
      };

    case 'DELETE_LIST':
      return {
        ...state,
        listas: state.listas.filter((l) => l.id !== action.id),
        // Las tareas huérfanas vuelven a la lista fija "Tareas".
        tareas: state.tareas.map((t) => (t.listaId === action.id ? { ...t, listaId: 'tareas' } : t)),
      };

    case 'UPDATE_SETTINGS': {
      const ajustes = normalizarAjustes({ ...state.ajustes, ...action.patch });
      return { ...state, ajustes };
    }

    case 'RESET_SETTINGS':
      return { ...state, ajustes: DEFAULT_SETTINGS };

    case 'NEXT_ROUND':
      return { ...state, ronda: state.ronda + 1 };

    case 'ADD_AREA': {
      const area: Area = { id: uid(), name: action.name, color: action.color };
      return { ...state, areas: [...state.areas, area] };
    }

    case 'DELETE_AREA':
      return {
        ...state,
        areas: state.areas.filter((a) => a.id !== action.id),
        goals: state.goals.filter((g) => g.areaId !== action.id),
        tareas: state.tareas.map((t) =>
          t.areaId === action.id ? { ...t, areaId: '', goalId: '' } : t,
        ),
      };

    case 'ADD_GOAL': {
      const goal: Goal = {
        id: uid(),
        areaId: action.areaId,
        title: action.title,
        horizon: action.horizon ?? 'anual',
        focus: action.focus ?? 'activo',
      };
      return { ...state, goals: [...state.goals, goal] };
    }

    case 'UPDATE_GOAL':
      return {
        ...state,
        goals: state.goals.map((g) =>
          g.id === action.id ? { ...g, ...action.patch } : g,
        ),
      };

    case 'DELETE_GOAL':
      return {
        ...state,
        goals: state.goals.filter((g) => g.id !== action.id),
        tareas: state.tareas.map((t) =>
          t.goalId === action.id ? { ...t, goalId: '' } : t,
        ),
      };

    case 'ADD_SUBTASK': {
      const sub: Subtask = { id: uid(), titulo: action.titulo, hecha: false, enProceso: false };
      return {
        ...state,
        tareas: state.tareas.map((t) =>
          t.id === action.taskId ? { ...t, subtareas: [...t.subtareas, sub] } : t,
        ),
      };
    }

    case 'TOGGLE_SUBTASK':
      return {
        ...state,
        tareas: state.tareas.map((t) =>
          t.id === action.taskId
            ? { ...t, subtareas: t.subtareas.map((s) => s.id === action.subtaskId ? { ...s, hecha: !s.hecha } : s) }
            : t,
        ),
      };

    case 'DELETE_SUBTASK':
      return {
        ...state,
        tareas: state.tareas.map((t) =>
          t.id === action.taskId
            ? { ...t, subtareas: t.subtareas.filter((s) => s.id !== action.subtaskId) }
            : t,
        ),
      };

    case 'RENAME_SUBTASK':
      return {
        ...state,
        tareas: state.tareas.map((t) =>
          t.id === action.taskId
            ? { ...t, subtareas: t.subtareas.map((s) => s.id === action.subtaskId ? { ...s, titulo: action.titulo } : s) }
            : t,
        ),
      };

    case 'SET_SUBTASK_PROGRESS':
      return {
        ...state,
        tareas: state.tareas.map((t) =>
          t.id === action.taskId
            ? { ...t, subtareas: t.subtareas.map((s) => s.id === action.subtaskId ? { ...s, enProceso: action.enProceso, hecha: action.enProceso ? false : s.hecha } : s) }
            : t,
        ),
      };

    case 'REORDER_SUBTASK': {
      return {
        ...state,
        tareas: state.tareas.map((t) => {
          if (t.id !== action.taskId) return t;
          const subs = [...t.subtareas];
          const dragIdx = subs.findIndex((s) => s.id === action.dragId);
          if (dragIdx === -1) return t;
          const [dragged] = subs.splice(dragIdx, 1);
          const refIdx = subs.findIndex((s) => s.id === action.refId);
          if (refIdx === -1) return t;
          subs.splice(refIdx, 0, dragged);
          return { ...t, subtareas: subs };
        }),
      };
    }

    case 'ADD_HABIT': {
      const habit: Habit = {
        id: uid(),
        titulo: action.titulo,
        goalId: action.goalId,
        diasCompletados: [],
        creado: new Date().toISOString(),
        hora: action.hora ?? '',
      };
      return { ...state, habits: [...state.habits, habit] };
    }

    case 'DELETE_HABIT':
      return { ...state, habits: state.habits.filter((h) => h.id !== action.id) };

    case 'UPDATE_HABIT':
      return {
        ...state,
        habits: state.habits.map((h) => h.id === action.id ? { ...h, ...action.patch } : h),
      };

    case 'TOGGLE_HABIT_DAY': {
      const habits = state.habits.map((h) => {
        if (h.id !== action.habitId) return h;
        const has = h.diasCompletados.includes(action.dia);
        return {
          ...h,
          diasCompletados: has
            ? h.diasCompletados.filter((d) => d !== action.dia)
            : [...h.diasCompletados, action.dia],
        };
      });
      return { ...state, habits };
    }

    case 'REORDER_TASK': {
      const { dragId, refId, position } = action;
      if (dragId === refId) return state;
      const tareas = [...state.tareas];
      const dragIdx = tareas.findIndex((t) => t.id === dragId);
      if (dragIdx === -1) return state;
      const [dragged] = tareas.splice(dragIdx, 1);
      let refIdx = tareas.findIndex((t) => t.id === refId);
      if (refIdx === -1) return state;
      if (position === 'after') refIdx++;
      tareas.splice(refIdx, 0, dragged);
      return { ...state, tareas };
    }

    case 'RESET_MI_DIA':
      return {
        ...state,
        tareas: state.tareas.map((t) => (t.miDia ? { ...t, miDia: false } : t)),
      };

    case 'ADD_DIARY': {
      const entry: DiaryEntry = {
        id: uid(),
        fecha: action.fecha,
        contenido: action.contenido,
        emoji: action.emoji,
        creado: new Date().toISOString(),
      };
      return { ...state, diario: [entry, ...state.diario] };
    }

    case 'UPDATE_DIARY':
      return {
        ...state,
        diario: state.diario.map((e) => e.id === action.id ? { ...e, ...action.patch } : e),
      };

    case 'DELETE_DIARY':
      return { ...state, diario: state.diario.filter((e) => e.id !== action.id) };

    case 'LOAD_CLOUD':
      return action.state;

    case 'SEED_EXAMPLES': {
      if (state.tareas.length > 0) return state;
      const hoy = hoyISO();
      const ejemplos: NewTaskInput[] = [
        { titulo: 'Estudiar Duolingo', fecha: hoy, inicio: '16:00', fin: '16:30', estPomos: 1, miDia: true },
        { titulo: 'Hacer la app de organización', fecha: hoy, inicio: '10:00', fin: '12:00', estPomos: 4, miDia: true },
        { titulo: 'Desayuno y organizar el día', fecha: hoy, inicio: '08:00', fin: '09:00', estPomos: 1, miDia: true },
      ];
      return { ...state, tareas: ejemplos.map(crearTarea) };
    }

    default:
      return state;
  }
}

export function normalizarAjustes(a: Settings): Settings {
  return {
    ...a,
    pomodoro: Math.max(1, Math.round(a.pomodoro) || 1),
    corto: Math.max(1, Math.round(a.corto) || 1),
    largo: Math.max(1, Math.round(a.largo) || 1),
    longInterval: Math.max(1, Math.round(a.longInterval) || 1),
    lockTimeout: Math.max(1, Math.min(60, Math.round(a.lockTimeout) || 5)),
    alarmRepeat: Math.max(1, Math.round(a.alarmRepeat) || 1),
    alarmVolume: Math.min(100, Math.max(0, Math.round(a.alarmVolume) || 0)),
    focusVolume: Math.min(100, Math.max(0, Math.round(a.focusVolume) || 0)),
    reminderMin: Math.min(60, Math.max(0, Math.round(a.reminderMin) || 0)),
  };
}

/**
 * Repara el estado leído de localStorage: rellena campos que falten
 * (p. ej. datos guardados por una versión anterior de la app).
 */
export function hydrate(guardado: PersistedState): PersistedState {
  if (!guardado || typeof guardado !== 'object') return INITIAL_STATE;
  const tareas = Array.isArray(guardado.tareas) ? guardado.tareas : [];
  const listas =
    Array.isArray(guardado.listas) && guardado.listas.length > 0 ? guardado.listas : DEFAULT_LISTS;
  const validQ = new Set<Quadrant>(['Q1', 'Q2', 'Q3', 'Q4']);
  return {
    tareas: tareas.map((t) => ({
      ...crearTarea({ titulo: t?.titulo ?? '(sin título)' }),
      ...t,
      sesiones: Array.isArray(t?.sesiones) ? t.sesiones : [],
      estPomos: Math.max(1, Number(t?.estPomos) || 1),
      quadrant: validQ.has(t?.quadrant) ? t.quadrant : 'Q2',
      areaId: t?.areaId ?? '',
      goalId: t?.goalId ?? '',
      subtareas: Array.isArray(t?.subtareas)
        ? t.subtareas.map((s: any) => ({ ...s, enProceso: s.enProceso ?? false }))
        : [],
    })),
    listas,
    ajustes: normalizarAjustes({ ...DEFAULT_SETTINGS, ...(guardado.ajustes ?? {}) }),
    tareaActiva: guardado.tareaActiva ?? null,
    ronda: Number(guardado.ronda) > 0 ? Number(guardado.ronda) : 1,
    areas: Array.isArray(guardado.areas) && guardado.areas.length > 0 ? guardado.areas : DEFAULT_AREAS,
    goals: Array.isArray(guardado.goals)
      ? guardado.goals.map((g) => ({
          ...g,
          horizon: g.horizon ?? 'anual' as const,
          focus: g.focus ?? 'activo' as const,
        }))
      : [],
    habits: Array.isArray((guardado as any).habits)
      ? (guardado as any).habits.map((h: any) => ({
          id: h.id ?? uid(),
          titulo: h.titulo ?? '',
          goalId: h.goalId ?? '',
          diasCompletados: Array.isArray(h.diasCompletados) ? h.diasCompletados : [],
          creado: h.creado ?? new Date().toISOString(),
          hora: h.hora ?? '',
        }))
      : [],
    diario: Array.isArray((guardado as any).diario)
      ? (guardado as any).diario.map((e: any) => ({
          id: e.id ?? uid(),
          fecha: e.fecha ?? '',
          contenido: e.contenido ?? '',
          emoji: e.emoji ?? '',
          creado: e.creado ?? new Date().toISOString(),
        }))
      : [],
  };
}
