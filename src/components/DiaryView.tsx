import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';

const MOODS = [
  { emoji: '😄', label: 'Genial' },
  { emoji: '🙂', label: 'Bien' },
  { emoji: '😐', label: 'Normal' },
  { emoji: '😔', label: 'Mal' },
  { emoji: '😡', label: 'Terrible' },
];

function fmtFecha(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]}, ${d.getFullYear()}`;
}

function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function DiaryView() {
  const { state, dispatch, showToast } = useApp();
  const [contenido, setContenido] = useState('');
  const [emoji, setEmoji] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editContenido, setEditContenido] = useState('');
  const [editEmoji, setEditEmoji] = useState('');
  const [filtroMes, setFiltroMes] = useState('');

  const hoy = hoyISO();
  const todayEntry = state.diario.find((e) => e.fecha === hoy);

  const entries = useMemo(() => {
    let list = [...state.diario];
    if (filtroMes) {
      list = list.filter((e) => e.fecha.startsWith(filtroMes));
    }
    return list.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [state.diario, filtroMes]);

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    for (const e of state.diario) set.add(e.fecha.slice(0, 7));
    return [...set].sort().reverse();
  }, [state.diario]);

  const streak = useMemo(() => {
    const fechas = new Set(state.diario.map((e) => e.fecha));
    let s = 0;
    const d = new Date();
    while (true) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (fechas.has(iso)) {
        s++;
        d.setDate(d.getDate() - 1);
      } else break;
    }
    return s;
  }, [state.diario]);

  const moodStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of state.diario) {
      if (e.emoji) counts[e.emoji] = (counts[e.emoji] || 0) + 1;
    }
    return MOODS.map((m) => ({ ...m, count: counts[m.emoji] || 0 }));
  }, [state.diario]);

  const guardar = () => {
    if (!contenido.trim()) return;
    if (todayEntry) {
      dispatch({ type: 'UPDATE_DIARY', id: todayEntry.id, patch: { contenido: contenido.trim(), emoji } });
      showToast('Entrada actualizada');
    } else {
      dispatch({ type: 'ADD_DIARY', fecha: hoy, contenido: contenido.trim(), emoji });
      showToast('Entrada guardada');
    }
    setContenido('');
    setEmoji('');
  };

  const startEdit = (id: string) => {
    const entry = state.diario.find((e) => e.id === id);
    if (!entry) return;
    setEditId(id);
    setEditContenido(entry.contenido);
    setEditEmoji(entry.emoji);
  };

  const saveEdit = () => {
    if (!editId || !editContenido.trim()) return;
    dispatch({ type: 'UPDATE_DIARY', id: editId, patch: { contenido: editContenido.trim(), emoji: editEmoji } });
    setEditId(null);
    showToast('Entrada actualizada');
  };

  return (
    <div className="diary-view">
      <h2 className="diary-header">Mi Diario</h2>

      {/* KPIs */}
      <div className="diary-kpis">
        <div className="diary-kpi">
          <span className="diary-kpi-num">{state.diario.length}</span>
          <span className="diary-kpi-label">Entradas</span>
        </div>
        <div className="diary-kpi">
          <span className="diary-kpi-num">{streak > 0 ? `${streak} 🔥` : '0'}</span>
          <span className="diary-kpi-label">Racha de días</span>
        </div>
        {moodStats.filter((m) => m.count > 0).slice(0, 3).map((m) => (
          <div key={m.emoji} className="diary-kpi">
            <span className="diary-kpi-num">{m.emoji} {m.count}</span>
            <span className="diary-kpi-label">{m.label}</span>
          </div>
        ))}
      </div>

      {/* New entry / Today editor */}
      <div className="diary-editor">
        <div className="diary-editor-header">
          <span className="diary-editor-date">{fmtFecha(hoy)}</span>
          {todayEntry && <span className="diary-editor-badge">Editando entrada de hoy</span>}
        </div>

        <div className="diary-mood-picker">
          <span className="diary-mood-label">¿Cómo te sientes?</span>
          <div className="diary-moods">
            {MOODS.map((m) => (
              <button
                key={m.emoji}
                type="button"
                className={`diary-mood-btn${(todayEntry ? (contenido ? emoji : todayEntry.emoji) : emoji) === m.emoji ? ' active' : ''}`}
                onClick={() => setEmoji(m.emoji)}
                title={m.label}
              >
                {m.emoji}
              </button>
            ))}
          </div>
        </div>

        <textarea
          className="diary-textarea"
          placeholder="¿Qué pasó hoy? ¿Qué aprendiste? ¿Qué agradeces?..."
          value={contenido || (todayEntry && !contenido ? todayEntry.contenido : '')}
          onChange={(e) => setContenido(e.target.value)}
          onFocus={() => {
            if (!contenido && todayEntry) setContenido(todayEntry.contenido);
            if (!emoji && todayEntry) setEmoji(todayEntry.emoji);
          }}
          rows={4}
        />

        <button type="button" className="diary-save-btn" onClick={guardar}>
          {todayEntry ? 'Actualizar entrada' : 'Guardar entrada'}
        </button>
      </div>

      {/* Filter */}
      {mesesDisponibles.length > 1 && (
        <div className="diary-filter">
          <select
            className="diary-filter-select"
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
          >
            <option value="">Todos los meses</option>
            {mesesDisponibles.map((m) => {
              const [y, mo] = m.split('-');
              const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
              return <option key={m} value={m}>{meses[parseInt(mo) - 1]} {y}</option>;
            })}
          </select>
        </div>
      )}

      {/* Entries list */}
      <div className="diary-entries">
        {entries.length === 0 && (
          <div className="diary-empty">
            <p>Aún no tienes entradas. Escribe tu primera reflexión del día.</p>
          </div>
        )}

        {entries.map((entry) => (
          <div key={entry.id} className={`diary-entry${entry.fecha === hoy ? ' today' : ''}`}>
            {editId === entry.id ? (
              <div className="diary-entry-edit">
                <div className="diary-moods small">
                  {MOODS.map((m) => (
                    <button
                      key={m.emoji}
                      type="button"
                      className={`diary-mood-btn${editEmoji === m.emoji ? ' active' : ''}`}
                      onClick={() => setEditEmoji(m.emoji)}
                    >
                      {m.emoji}
                    </button>
                  ))}
                </div>
                <textarea
                  className="diary-textarea"
                  value={editContenido}
                  onChange={(e) => setEditContenido(e.target.value)}
                  rows={3}
                />
                <div className="diary-entry-edit-actions">
                  <button type="button" className="diary-edit-save" onClick={saveEdit}>Guardar</button>
                  <button type="button" className="diary-edit-cancel" onClick={() => setEditId(null)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <>
                <div className="diary-entry-header">
                  <div className="diary-entry-left">
                    {entry.emoji && <span className="diary-entry-emoji">{entry.emoji}</span>}
                    <span className="diary-entry-date">{fmtFecha(entry.fecha)}</span>
                  </div>
                  <div className="diary-entry-actions">
                    <button type="button" className="diary-entry-btn" onClick={() => startEdit(entry.id)} title="Editar">✏️</button>
                    <button
                      type="button"
                      className="diary-entry-btn"
                      title="Eliminar"
                      onClick={() => {
                        if (window.confirm('¿Eliminar esta entrada del diario?')) {
                          dispatch({ type: 'DELETE_DIARY', id: entry.id });
                          showToast('Entrada eliminada');
                        }
                      }}
                    >
                      🗑
                    </button>
                  </div>
                </div>
                <div className="diary-entry-body">{entry.contenido}</div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
