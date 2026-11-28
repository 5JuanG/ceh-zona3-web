import type { Doctor, DoctorType, Hospital } from '../types';

export interface DirectoryPdfOptions {
  doctors: Doctor[];
  hospitals: Hospital[];
  groupBySpecialty: boolean;
  includeNotes: boolean;
  subtitle?: string; // ej. "Colaboradores y Consultores"
}

export const DOCTOR_TYPE_LABELS: Record<DoctorType, string> = {
  colaborador: 'Colaborador',
  consultor: 'Consultor',
  agenda: 'Agenda',
  proveedor_salud: 'Proveedor de la Salud',
  contacto_administrativo: 'Colaborador Administrativo',
};

// Las fuentes estándar de jsPDF solo soportan Latin-1 (acentos y ñ sí, emojis no).
const clean = (s?: string) =>
  (s ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/[^\u0020-\u007E\u00A0-\u00FF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();

export async function generateDirectoryPdf(opts: DirectoryPdfOptions): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape' });

  const PAGE_W = pdf.internal.pageSize.getWidth();
  const PAGE_H = pdf.internal.pageSize.getHeight();
  const M = 12;
  const FOOTER_H = 10;
  const usableW = PAGE_W - M * 2;

  // Columnas (se ensanchan si no se incluyen notas)
  const cols = opts.includeNotes
    ? [
        { key: 'name', label: 'Nombre', w: 0.22 },
        { key: 'spec', label: opts.groupBySpecialty ? 'Subespecialidad' : 'Especialidad', w: 0.2 },
        { key: 'contact', label: 'Contacto', w: 0.22 },
        { key: 'hosp', label: 'Hospitales', w: 0.17 },
        { key: 'notes', label: 'Notas', w: 0.19 },
      ]
    : [
        { key: 'name', label: 'Nombre', w: 0.28 },
        { key: 'spec', label: opts.groupBySpecialty ? 'Subespecialidad' : 'Especialidad', w: 0.26 },
        { key: 'contact', label: 'Contacto', w: 0.28 },
        { key: 'hosp', label: 'Hospitales', w: 0.18 },
      ];
  let xCursor = M;
  const colDefs = cols.map((c) => {
    const w = c.w * usableW;
    const def = { ...c, x: xCursor, wmm: w };
    xCursor += w;
    return def;
  });

  const PAD = 1.6;
  const LINE = 3.6;
  const BLUE: [number, number, number] = [3, 105, 161];

  const hospitalName = (id: string) => {
    const h = opts.hospitals.find((x) => x.id === id);
    return h ? clean(h.shortName || h.name) : '';
  };

  const sorted = [...opts.doctors].sort((a, b) => {
    if (opts.groupBySpecialty) {
      const s = a.specialty.localeCompare(b.specialty, 'es');
      if (s !== 0) return s;
    }
    return a.name.localeCompare(b.name, 'es');
  });

  let y = M;
  let pageNum = 1;

  const drawFooter = () => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(120);
    pdf.text('Documento de uso interno del CEH. Contiene datos personales: manejar con confidencialidad.', M, PAGE_H - 6);
    pdf.text(`Página ${pageNum}`, PAGE_W - M, PAGE_H - 6, { align: 'right' });
  };

  const drawColumnHeader = () => {
    pdf.setFillColor(...BLUE);
    pdf.rect(M, y, usableW, 6.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(255);
    colDefs.forEach((c) => pdf.text(c.label, c.x + PAD, y + 4.4));
    y += 6.5;
  };

  const newPage = () => {
    drawFooter();
    pdf.addPage();
    pageNum += 1;
    y = M;
    drawColumnHeader();
  };

  // ---- Encabezado del documento ----
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Directorio de Médicos Colaboradores', M, y + 5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(71, 85, 105);
  const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  pdf.text(
    `Comité de Enlace Hospitalario - Zona 3, Monterrey${opts.subtitle ? '  |  ' + opts.subtitle : ''}`,
    M,
    y + 11
  );
  pdf.text(`${sorted.length} registro${sorted.length === 1 ? '' : 's'}  |  Generado el ${fecha}`, M, y + 16);
  y += 21;

  drawColumnHeader();

  let currentGroup = '';
  let rowIndex = 0;

  for (const d of sorted) {
    // Encabezado de grupo por especialidad
    if (opts.groupBySpecialty && d.specialty !== currentGroup) {
      currentGroup = d.specialty;
      if (y + 7 + 14 > PAGE_H - FOOTER_H) newPage();
      pdf.setFillColor(224, 242, 254);
      pdf.rect(M, y, usableW, 6, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(7, 89, 133);
      pdf.text(clean(currentGroup), M + PAD, y + 4.2);
      y += 6;
      rowIndex = 0;
    }

    const nameLine = clean(`${d.title || ''} ${d.name}`);
    const roleLine = DOCTOR_TYPE_LABELS[d.type] || '';
    const specText = clean(
      opts.groupBySpecialty
        ? d.subSpecialty || ''
        : [d.specialty, d.subSpecialty].filter(Boolean).join(' - ')
    );

    const contactLines: string[] = [];
    if (d.phoneMobile) contactLines.push(`Cel: ${clean(d.phoneMobile)}`);
    if (d.phoneHospital)
      contactLines.push(`Tel: ${clean(d.phoneHospital)}${d.phoneExtension ? ' ext. ' + clean(d.phoneExtension) : ''}`);
    if (d.email) contactLines.push(clean(d.email));

    const hospText = (d.hospitalIds || []).map(hospitalName).filter(Boolean).join(', ');

    const cell: Record<string, { lines: string[]; bold?: boolean }> = {
      name: { lines: pdf.setFontSize(8.5).setFont('helvetica', 'bold').splitTextToSize(nameLine, colDefs[0].wmm - PAD * 2) },
      spec: { lines: pdf.setFontSize(8.5).setFont('helvetica', 'normal').splitTextToSize(specText || '-', colDefs[1].wmm - PAD * 2) },
      contact: {
        lines: pdf
          .setFontSize(8.5)
          .setFont('helvetica', 'normal')
          .splitTextToSize(contactLines.join('\n') || '-', colDefs[2].wmm - PAD * 2),
      },
      hosp: { lines: pdf.setFontSize(8.5).splitTextToSize(hospText || '-', colDefs[3].wmm - PAD * 2) },
    };
    if (opts.includeNotes) {
      cell.notes = {
        lines: pdf.setFontSize(8).splitTextToSize(clean(d.notes) || '-', colDefs[4].wmm - PAD * 2),
      };
    }

    const nameLines = cell.name.lines.length + 1; // +1 por la línea del rol
    const maxLines = Math.max(nameLines, ...Object.entries(cell).map(([k, v]) => (k === 'name' ? 0 : v.lines.length)));
    const rowH = maxLines * LINE + PAD * 2;

    if (y + rowH > PAGE_H - FOOTER_H) newPage();

    if (rowIndex % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(M, y, usableW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(M, y + rowH, M + usableW, y + rowH);

    const ty = y + PAD + 2.7;
    // Nombre + rol
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(15, 23, 42);
    cell.name.lines.forEach((l, i) => pdf.text(l, colDefs[0].x + PAD, ty + i * LINE));
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(roleLine, colDefs[0].x + PAD, ty + cell.name.lines.length * LINE);

    // Resto de columnas
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(30, 41, 59);
    (['spec', 'contact', 'hosp', 'notes'] as const).forEach((k, idx) => {
      if (!cell[k]) return;
      const col = colDefs[idx + 1];
      pdf.setFontSize(k === 'notes' ? 8 : 8.5);
      cell[k].lines.forEach((l, i) => pdf.text(l, col.x + PAD, ty + i * LINE));
    });

    y += rowH;
    rowIndex += 1;
  }

  if (sorted.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(10);
    pdf.setTextColor(100);
    pdf.text('No hay registros con los criterios seleccionados.', M, y + 8);
  }

  drawFooter();
  const stamp = new Date().toISOString().slice(0, 10);
  pdf.save(`Directorio-Medicos-CEH-Zona3-${stamp}.pdf`);
}
