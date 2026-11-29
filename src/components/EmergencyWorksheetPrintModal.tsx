import React, { useEffect, useRef, useState } from 'react';
import { EmergencyWorksheet } from '../types';
import { X, Printer, Download, Loader2, ExternalLink, AlertTriangle } from 'lucide-react';
import { generarPdfHojaEmergencia } from '../utils/emergencyPdf';
// Formato OFICIAL hlc-7-S (PDF). Vite lo empaqueta y entrega la URL final.
import plantillaUrl from '../assets/hlc-7-S.pdf?url';

interface EmergencyWorksheetPrintModalProps {
  worksheet: EmergencyWorksheet;
  isOpen: boolean;
  onClose: () => void;
}

// En celulares/tabletas los navegadores no muestran bien un PDF dentro de la
// página, así que ahí se ofrece abrirlo / descargarlo en vez de incrustarlo.
const puedeIncrustarPdf = (): boolean => {
  if (typeof window === 'undefined') return false;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches;
  if (tactil) return false;
  const nav = navigator as Navigator & { pdfViewerEnabled?: boolean };
  return nav.pdfViewerEnabled !== false;
};

export const EmergencyWorksheetPrintModal: React.FC<EmergencyWorksheetPrintModalProps> = ({
  worksheet,
  isOpen,
  onClose
}) => {
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');
  const [avisos, setAvisos] = useState<string[]>([]);
  const [pdfUrl, setPdfUrl] = useState('');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const nombreArchivo = `Hoja_Emergencia_hlc-7-S_${(worksheet.patientName || 'Paciente').trim().replace(/\s+/g, '_')}.pdf`;

  // Genera el PDF a partir del formato oficial cada vez que se abre la vista previa
  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    let urlCreada = '';

    const generar = async () => {
      setGenerando(true);
      setError('');
      setAvisos([]);
      setPdfUrl('');
      try {
        const resp = await fetch(plantillaUrl);
        if (!resp.ok) throw new Error('No se pudo cargar el formato oficial hlc-7-S');
        const plantilla = await resp.arrayBuffer();
        const { bytes, avisos } = await generarPdfHojaEmergencia(worksheet, plantilla);
        if (cancelado) return;
        urlCreada = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        setPdfUrl(urlCreada);
        setAvisos(avisos);
      } catch (err) {
        console.error('Error generando el PDF de la Hoja de Emergencia:', err);
        if (!cancelado) setError('Ocurrió un error al generar el PDF. Intenta de nuevo; si el problema persiste, recarga la página.');
      } finally {
        if (!cancelado) setGenerando(false);
      }
    };

    generar();
    return () => {
      cancelado = true;
      if (urlCreada) URL.revokeObjectURL(urlCreada);
    };
  }, [isOpen, worksheet]);

  if (!isOpen) return null;

  const incrustar = puedeIncrustarPdf();

  const handleDescargar = () => {
    if (!pdfUrl) return;
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleAbrir = () => {
    if (pdfUrl) window.open(pdfUrl, '_blank');
  };

  // Imprime el PDF directamente (no la página web), así el navegador no le
  // agrega encabezados ni pies de página (fecha, título, URL).
  const handleImprimir = () => {
    if (!pdfUrl) return;
    try {
      const frame = iframeRef.current;
      if (incrustar && frame?.contentWindow) {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        return;
      }
    } catch (err) {
      console.warn('No se pudo imprimir desde el visor incrustado, se abre el PDF:', err);
    }
    handleAbrir();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-start bg-slate-900/80 backdrop-blur-sm p-2 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 text-white rounded-t-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2 shadow-lg border-b border-slate-700">
        <div className="flex items-center gap-2 min-w-0">
          <span className="bg-amber-500 text-slate-950 text-xs font-black px-2 py-0.5 rounded uppercase shrink-0">hlc-7-S</span>
          <h3 className="font-bold text-sm sm:text-base text-white truncate">
            Vista previa — Hoja de Trabajo para Emergencias Médicas
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDescargar}
            disabled={!pdfUrl || generando}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-bold text-xs rounded-lg shadow transition-colors"
          >
            {generando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {generando ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
          <button
            onClick={handleImprimir}
            disabled={!pdfUrl || generando}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-lg shadow transition-colors border border-slate-700"
            title="Imprime el PDF directamente, sin encabezados ni pies de página del navegador"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-4xl flex-1 min-h-0 bg-slate-100 rounded-b-xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col">
        {avisos.length > 0 && (
          <div className="bg-amber-50 border-b border-amber-300 text-amber-900 text-xs p-3 flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Revisa estos campos:</strong> el texto era demasiado largo para su casilla del formato oficial
              (aun con la letra al tamaño mínimo) y se recortó con "...". Resúmelo en el formulario o complétalo a mano
              en la hoja impresa.
              <ul className="list-disc pl-5 mt-1">
                {avisos.map(a => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {generando && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-600 p-8">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p className="text-sm font-medium">Armando la hoja con el formato oficial...</p>
          </div>
        )}

        {!generando && error && (
          <div className="flex-1 flex items-center justify-center p-8">
            <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-4 max-w-md text-center">{error}</p>
          </div>
        )}

        {!generando && !error && pdfUrl && incrustar && (
          <iframe
            ref={iframeRef}
            src={`${pdfUrl}#toolbar=0&navpanes=0`}
            title="Vista previa de la Hoja de Trabajo para Emergencias Médicas"
            className="flex-1 w-full min-h-[60vh] bg-white"
          />
        )}

        {!generando && !error && pdfUrl && !incrustar && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-sm text-slate-700 max-w-sm">
              La hoja está lista con el formato oficial hlc-7-S. En el celular se abre en el visor de PDF de tu dispositivo.
            </p>
            <button
              onClick={handleAbrir}
              className="inline-flex items-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl shadow"
            >
              <ExternalLink className="w-4 h-4" />
              Ver PDF
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
