import React, { useState } from 'react';
import { List } from 'lucide-react';

const OPCION_MANUAL = '__manual__';

interface Grupo {
  label: string;
  items: string[];
}

interface SelectOrCustomProps {
  value: string;
  onChange: (valor: string) => void;
  /** Lista simple de opciones... */
  options?: string[];
  /** ...o agrupada (se muestra con <optgroup>) */
  groups?: Grupo[];
  placeholder?: string;
  manualPlaceholder?: string;
  manualLabel?: string;
  className?: string;
}

/**
 * Lista desplegable con una última opción para escribir un dato manualmente.
 * Si el valor guardado no está en la lista (por ejemplo una especialidad
 * escrita a mano antes), se muestra directamente en modo manual.
 */
export const SelectOrCustom: React.FC<SelectOrCustomProps> = ({
  value,
  onChange,
  options,
  groups,
  placeholder = '— Seleccionar —',
  manualPlaceholder = 'Escribe el dato...',
  manualLabel = 'Otro (escribir manualmente)...',
  className = ''
}) => {
  const [forzarManual, setForzarManual] = useState(false);

  const todas = groups ? groups.flatMap(g => g.items) : options || [];
  const modoManual = forzarManual || (value !== '' && !todas.includes(value));
  const base = 'w-full bg-white border border-slate-300 rounded-lg p-2';

  if (modoManual) {
    return (
      <div className="flex items-center gap-1">
        <input
          type="text"
          autoFocus={forzarManual}
          placeholder={manualPlaceholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          className={`${base} ${className}`}
        />
        <button
          type="button"
          onClick={() => {
            setForzarManual(false);
            onChange('');
          }}
          title="Volver a elegir de la lista"
          className="shrink-0 p-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600"
        >
          <List className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={e => {
        if (e.target.value === OPCION_MANUAL) {
          setForzarManual(true);
          onChange('');
        } else {
          onChange(e.target.value);
        }
      }}
      className={`${base} ${className}`}
    >
      <option value="">{placeholder}</option>
      {groups
        ? groups.map(g => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </optgroup>
          ))
        : (options || []).map(item => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
      <option value={OPCION_MANUAL}>{manualLabel}</option>
    </select>
  );
};

/** Métodos de contacto del formato oficial hlc-7-S. */
export const METODOS_CONTACTO = ['E-mail', 'Casa', 'Celular', 'Oficina', 'Localizador'];
