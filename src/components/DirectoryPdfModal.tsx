import React, { useState } from 'react';
import { FileDown, X, Loader2 } from 'lucide-react';
import { Doctor, DoctorType, Hospital } from '../types';
import { generateDirectoryPdf, DOCTOR_TYPE_LABELS } from '../utils/directoryPdf';

interface Props {
  allDoctors: Doctor[];
  filteredDoctors: Doctor[];
  hospitals: Hospital[];
  hasActiveFilters: boolean;
  onClose: () => void;
}

const TYPE_ORDER: DoctorType[] = ['colaborador', 'consultor', 'agenda', 'proveedor_salud', 'contacto_administrativo'];

export const DirectoryPdfModal: React.FC<Props> = ({ allDoctors, filteredDoctors, hospitals, hasActiveFilters, onClose }) => {
  const [types, setTypes] = useState<DoctorType[]>(['colaborador', 'consultor']);
  const [useScreenFilters, setUseScreenFilters] = useState(false);
  const [groupBySpecialty, setGroupBySpecialty] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const base = useScreenFilters ? filteredDoctors : allDoctors;
  const selected = base.filter((d) => types.includes(d.type));

  const toggleType = (t: DoctorType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const handleGenerate = async () => {
    setBusy(true);
    setError('');
    try {
      const names = types.map((t) => DOCTOR_TYPE_LABELS[t]);
      await generateDirectoryPdf({
        doctors: selected,
        hospitals,
        groupBySpecialty,
        includeNotes,
        subtitle: names.length === TYPE_ORDER.length ? undefined : names.join(', '),
      });
      onClose();
    } catch (e) {
      console.error(e);
      setError('No se pudo generar el PDF. Intente de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileDown className="w-5 h-5 text-sky-600" />
              Generar PDF del directorio
            </h3>
            <p className="text-xs text-slate-500 mt-1">Elija qué incluir en el documento.</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-700">Incluir</p>
          {TYPE_ORDER.map((t) => (
            <label key={t} className="flex items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" checked={types.includes(t)} onChange={() => toggleType(t)} className="w-4 h-4" />
              {DOCTOR_TYPE_LABELS[t]}
              <span className="text-xs text-slate-400">({base.filter((d) => d.type === t).length})</span>
            </label>
          ))}
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-3">
          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input type="checkbox" checked={groupBySpecialty} onChange={(e) => setGroupBySpecialty(e.target.checked)} className="w-4 h-4" />
            Agrupar por especialidad
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input type="checkbox" checked={includeNotes} onChange={(e) => setIncludeNotes(e.target.checked)} className="w-4 h-4" />
            Incluir notas
          </label>
          {hasActiveFilters && (
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" checked={useScreenFilters} onChange={(e) => setUseScreenFilters(e.target.checked)} className="w-4 h-4" />
              Respetar los filtros activos en pantalla
            </label>
          )}
        </div>

        {error && <p className="text-xs text-rose-600">{error}</p>}

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-500">{selected.length} registro(s)</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">
              Cancelar
            </button>
            <button
              onClick={handleGenerate}
              disabled={busy || selected.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-lg shadow"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Descargar PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
