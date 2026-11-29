import { PDFDocument, PDFFont, PDFName, PDFPage, PDFArray, PDFDict, StandardFonts, rgb } from 'pdf-lib';
import { EmergencyWorksheet } from '../types';

/**
 * Genera el PDF de la Hoja de Trabajo para Emergencias Médicas (hlc-7-S)
 * a partir del PDF OFICIAL (plantilla), escribiendo el texto dentro de la
 * posición exacta de cada casilla del formato original.
 *
 * - El formato (encabezados, colores, líneas, tabla de valores normales) es
 *   el del documento oficial, no una réplica en HTML, por eso nunca se
 *   desconfigura.
 * - Cada campo ajusta el tamaño de letra para que el texto SIEMPRE quepa en
 *   su casilla (primero reduce la letra; si hace falta, parte el texto en
 *   varias líneas). Si ni a la letra mínima cabe, se recorta con "…" y se
 *   devuelve un aviso para que el usuario lo sepa.
 * - No depende del navegador ni de capturas de pantalla (html2canvas), por
 *   lo que no agrega encabezados/pies del navegador ni falla en el celular.
 */

type Rect = [number, number, number, number]; // x0, y0, x1, y1 (puntos PDF, origen abajo-izquierda)

interface TextField {
  page: 0 | 1;
  rect: Rect;
  label: string; // nombre legible, para los avisos
  max?: number; // tamaño máximo de letra
  min?: number; // tamaño mínimo de letra
  center?: boolean;
}

interface CheckField {
  page: 0 | 1;
  rect: Rect;
}

const MAX_DEFAULT = 10;
const MIN_DEFAULT = 5;
const PAD_X = 2;
const PAD_Y = 1.5;

// ---------------------------------------------------------------------------
// Mapa de casillas (coordenadas tomadas de los campos del PDF oficial)
// ---------------------------------------------------------------------------
const T = (page: 0 | 1, rect: Rect, label: string, extra: Partial<TextField> = {}): TextField => ({
  page,
  rect,
  label,
  ...extra
});

const F = {
  // --- Página 1: Notificación
  callDateTime: T(0, [135, 726, 212, 742], 'Fecha/Hora de la llamada'),
  callerName: T(0, [289, 724, 381, 740], 'Persona que llamó'),
  callerContactInfo: T(0, [387, 707, 562, 733], 'Información de contacto de quien llamó'),
  relationshipToPatient: T(0, [309, 707, 381, 723], 'Relación con el paciente'),

  // --- Paciente
  patientName: T(0, [118, 678, 205, 693], 'Nombre del paciente'),
  gender: T(0, [233, 680, 296, 692], 'Sexo'),
  age: T(0, [234, 664, 295, 677], 'Edad'),
  patientComments: T(0, [39, 636, 206, 668], 'Comentarios (paciente)'),

  fatherName: T(0, [372, 665, 477, 680], 'Nombre del padre'),
  motherName: T(0, [379, 648, 476, 664], 'Nombre de la madre'),
  familyComments: T(0, [306, 614, 562, 642], 'Comentarios (situación familiar)'),

  hospitalName: T(0, [115, 615, 295, 631], 'Nombre del hospital'),
  roomNumber: T(0, [83, 597, 120, 613], 'Habitación'),
  hospitalPhone: T(0, [162, 595, 295, 611], 'Teléfono del hospital'),
  congregationName: T(0, [95, 575, 295, 591], 'Congregación'),
  contactedEldersNames: T(0, [39, 552, 295, 568], 'Nombre de los ancianos contactados'),
  contactedEldersPhones: T(0, [38, 534, 295, 549], 'Teléfonos de los ancianos'),

  birthWeight: T(0, [356, 575, 466, 591], 'Peso al nacer'),
  gestationalAgeWeeks: T(0, [410, 555, 464, 571], 'Edad gestacional'),
  birthDate: T(0, [381, 535, 465, 551], 'Fecha de nacimiento'),
  apgarBirth: T(0, [534, 564, 565, 580], 'APGAR al nacimiento'),
  apgar5Min: T(0, [531, 540, 565, 556], 'APGAR a los 5 minutos'),

  // --- Problema médico (una sola casilla grande en el formato oficial)
  problem: T(0, [40, 401, 560, 499], 'Problema específico / Historial médico'),

  // --- Médicos
  attendingDoctor: T(0, [98, 229, 295, 245], 'Médico a cargo'),
  attendingDoctorSpecialty: T(0, [351, 229, 432, 246], 'Especialidad (médico a cargo)'),
  otherDoctor: T(0, [97, 212, 295, 227], 'Otro médico'),
  otherDoctorSpecialty: T(0, [352, 210, 433, 228], 'Especialidad (otro médico)'),

  // Celdas de contacto (lista de método + texto) junto a la especialidad
  attendingDoctorContactMethod: T(0, [434, 230, 486, 245], 'Método de contacto (médico a cargo)'),
  attendingDoctorContact: T(0, [486, 229, 565, 245], 'Contacto (médico a cargo)'),
  otherDoctorContactMethod: T(0, [434, 212, 486, 227], 'Método de contacto (otro médico)'),
  otherDoctorContact: T(0, [486, 213, 565, 228], 'Contacto (otro médico)'),

  treatmentPlan: T(0, [41, 65, 561, 178], 'Plan de tratamiento del médico'),

  // --- Página 2
  strategies: T(1, [40, 596, 560, 745], 'Estrategias/Alternativas'),
  articles: T(1, [42, 452, 562, 571], 'Artículos médicos'),
  consultantDoctorName: T(1, [156, 390, 291, 406], 'Nombre del médico a consultar'),
  consultantSpecialty: T(1, [89, 369, 255, 388], 'Especialidad (médico a consultar)'),
  consultantAdditionalInfo: T(1, [122, 350, 291, 366], 'Información adicional (consulta)'),
  transferHospitalName: T(1, [179, 289, 563, 304], 'Hospital al que se traslada'),
  transferAttendingDoctor: T(1, [252, 267, 562, 282], 'Médico en el hospital de traslado'),
  transferHospitalContactPhone: T(1, [235, 246, 562, 262], 'Número de contacto del hospital de traslado'),
  transferAdditionalInfo: T(1, [123, 227, 562, 242], 'Información adicional (traslado)'),
  followup: T(1, [40, 58, 560, 184], 'Resultados/Seguimiento')
};

const C = {
  patientRequestsHlcHelp: { page: 0, rect: [37, 713, 50, 724] } as CheckField,
  isBaptized: { page: 0, rect: [208, 653, 223, 664] } as CheckField,
  hasGoodReputation: { page: 0, rect: [208, 644, 223, 655] } as CheckField,
  hasDpaCompleted: { page: 0, rect: [208, 635, 223, 646] } as CheckField,
  fatherBaptized: { page: 0, rect: [480, 667, 495, 678] } as CheckField,
  motherBaptized: { page: 0, rect: [480, 653, 495, 663] } as CheckField,
  medicalStaffNotifiedHlcHelp: { page: 0, rect: [37, 178, 52, 189] } as CheckField,
  doctorWillingToCollabAfterArticles: { page: 1, rect: [37, 437, 52, 448] } as CheckField,
  transferConfirmed: { page: 1, rect: [37, 315, 52, 326] } as CheckField,
  hospitalInfoSectionContacted: { page: 1, rect: [296, 314, 311, 325] } as CheckField,
  localEldersContactedFollowup: { page: 1, rect: [37, 189, 52, 200] } as CheckField
};

// Tres filas de "método de contacto preferido" del médico a consultar (lista + texto)
const CONSULTANT_CONTACT_ROWS: { method: TextField; value: TextField; wide: TextField }[] = [
  {
    method: T(1, [302, 383, 354, 398], 'Contacto del médico a consultar 1 · Método'),
    value: T(1, [363, 382, 554, 397], 'Contacto del médico a consultar 1'),
    wide: T(1, [304, 382, 554, 397], 'Contacto del médico a consultar 1')
  },
  {
    method: T(1, [302, 365, 354, 380], 'Contacto del médico a consultar 2 · Método'),
    value: T(1, [363, 365, 554, 381], 'Contacto del médico a consultar 2'),
    wide: T(1, [304, 365, 554, 381], 'Contacto del médico a consultar 2')
  },
  {
    method: T(1, [302, 349, 354, 364], 'Contacto del médico a consultar 3 · Método'),
    value: T(1, [363, 349, 554, 364], 'Contacto del médico a consultar 3'),
    wide: T(1, [304, 349, 554, 364], 'Contacto del médico a consultar 3')
  }
];

// Tres recuadros de laboratorio del formato oficial
const LAB_SLOTS: { date: TextField; hb: TextField; hto: TextField; plt: TextField; others: TextField }[] = [
  {
    date: T(0, [155, 367, 291, 384], 'Laboratorio 1 · Fecha/Hora'),
    hb: T(0, [124, 350, 174, 366], 'Laboratorio 1 · Hemoglobina'),
    hto: T(0, [251, 350, 296, 366], 'Laboratorio 1 · Hematocrito'),
    plt: T(0, [115, 330, 176, 347], 'Laboratorio 1 · Plaquetas'),
    others: T(0, [201, 331, 295, 347], 'Laboratorio 1 · Otros')
  },
  {
    date: T(0, [417, 366, 564, 383], 'Laboratorio 2 · Fecha/Hora'),
    hb: T(0, [386, 349, 433, 365], 'Laboratorio 2 · Hemoglobina'),
    hto: T(0, [510, 349, 564, 365], 'Laboratorio 2 · Hematocrito'),
    plt: T(0, [379, 332, 433, 348], 'Laboratorio 2 · Plaquetas'),
    others: T(0, [459, 331, 564, 348], 'Laboratorio 2 · Otros')
  },
  {
    date: T(0, [155, 310, 293, 327], 'Laboratorio 3 · Fecha/Hora'),
    hb: T(0, [124, 287, 169, 303], 'Laboratorio 3 · Hemoglobina'),
    hto: T(0, [251, 287, 292, 303], 'Laboratorio 3 · Hematocrito'),
    plt: T(0, [115, 268, 172, 284], 'Laboratorio 3 · Plaquetas'),
    others: T(0, [201, 264, 293, 280], 'Laboratorio 3 · Otros')
  }
];

// ---------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------

/** Deja solo caracteres que la fuente estándar (WinAnsi) puede escribir. */
const limpiarTexto = (font: PDFFont, texto: string): string => {
  const soportados = new Set(font.getCharacterSet());
  const normalizado = (texto || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ');
  let out = '';
  for (const ch of normalizado) {
    if (ch === '\n') out += ch;
    else if (soportados.has(ch.codePointAt(0)!)) out += ch;
    else out += '?';
  }
  return out;
};

interface Run {
  text: string;
  bold?: boolean;
}

interface Layout {
  size: number;
  lines: Run[][]; // cada línea = lista de tramos (normal / negrita)
  truncated: boolean;
}

/** Parte un párrafo en palabras conservando si son de negrita. */
const tokenizar = (runs: Run[]): { text: string; bold: boolean; nl?: boolean }[] => {
  const tokens: { text: string; bold: boolean; nl?: boolean }[] = [];
  for (const run of runs) {
    const partes = run.text.split('\n');
    partes.forEach((parte, idx) => {
      if (idx > 0) tokens.push({ text: '', bold: !!run.bold, nl: true });
      const palabras = parte.split(/( +)/); // conserva espacios
      for (const p of palabras) if (p !== '') tokens.push({ text: p, bold: !!run.bold });
    });
  }
  return tokens;
};

const ancho = (font: PDFFont, bold: PDFFont, t: { text: string; bold: boolean }, size: number) =>
  (t.bold ? bold : font).widthOfTextAtSize(t.text, size);

/** Acomoda el texto en líneas para un tamaño de letra dado. */
const acomodar = (
  font: PDFFont,
  bold: PDFFont,
  runs: Run[],
  size: number,
  maxWidth: number
): Run[][] => {
  const tokens = tokenizar(runs);
  const lines: Run[][] = [[]];
  let w = 0;

  const empujar = (text: string, isBold: boolean) => {
    const line = lines[lines.length - 1];
    const last = line[line.length - 1];
    if (last && !!last.bold === isBold) last.text += text;
    else line.push({ text, bold: isBold });
  };
  const nuevaLinea = () => {
    lines.push([]);
    w = 0;
  };

  for (const tk of tokens) {
    if (tk.nl) {
      nuevaLinea();
      continue;
    }
    const esEspacio = /^ +$/.test(tk.text);
    const tw = ancho(font, bold, tk, size);

    if (esEspacio) {
      if (w === 0) continue; // sin espacios al inicio de línea
      if (w + tw > maxWidth) {
        nuevaLinea();
        continue;
      }
      empujar(tk.text, tk.bold);
      w += tw;
      continue;
    }

    if (w + tw <= maxWidth) {
      empujar(tk.text, tk.bold);
      w += tw;
      continue;
    }

    // No cabe en lo que queda de la línea
    if (w > 0) nuevaLinea();

    if (tw <= maxWidth) {
      empujar(tk.text, tk.bold);
      w = tw;
      continue;
    }

    // Palabra más larga que toda la casilla: se corta por caracteres
    let trozo = '';
    for (const ch of tk.text) {
      const cw = (tk.bold ? bold : font).widthOfTextAtSize(trozo + ch, size);
      if (cw > maxWidth && trozo) {
        empujar(trozo, tk.bold);
        nuevaLinea();
        trozo = ch;
      } else {
        trozo += ch;
      }
    }
    if (trozo) {
      empujar(trozo, tk.bold);
      w = (tk.bold ? bold : font).widthOfTextAtSize(trozo, size);
    }
  }

  // Quita espacios al final de cada línea
  return lines.map(l => {
    if (l.length) l[l.length - 1] = { ...l[l.length - 1], text: l[l.length - 1].text.replace(/ +$/, '') };
    return l;
  });
};

/** Busca el tamaño de letra más grande con el que el texto cabe en la casilla. */
const calcularLayout = (
  font: PDFFont,
  bold: PDFFont,
  runs: Run[],
  boxW: number,
  boxH: number,
  max: number,
  min: number
): Layout => {
  const w = boxW - PAD_X * 2;
  const h = boxH - PAD_Y * 2;
  const interlineado = 1.15;

  for (let size = max; size >= min - 1e-6; size -= 0.25) {
    const lines = acomodar(font, bold, runs, size, w);
    if (lines.length * size * interlineado <= h + 0.01) {
      return { size, lines, truncated: false };
    }
  }

  // Ni a la letra mínima cabe: se recorta para no desbordar la casilla
  const size = min;
  const lines = acomodar(font, bold, runs, size, w);
  const maxLines = Math.max(1, Math.floor(h / (size * interlineado)));
  const visibles = lines.slice(0, maxLines);
  const ultima = visibles[visibles.length - 1];
  if (ultima && ultima.length) {
    let texto = ultima.map(r => r.text).join('');
    const boldUlt = !!ultima[ultima.length - 1].bold;
    const f = boldUlt ? bold : font;
    while (texto.length > 1 && f.widthOfTextAtSize(texto + '...', size) > w) texto = texto.slice(0, -1);
    visibles[visibles.length - 1] = [{ text: texto.replace(/ +$/, '') + '...', bold: boldUlt }];
  }
  return { size, lines: visibles, truncated: true };
};

// ---------------------------------------------------------------------------
// Generador principal
// ---------------------------------------------------------------------------

export interface ResultadoPdfEmergencia {
  bytes: Uint8Array;
  /** Avisos para el usuario (campos recortados, laboratorios extra, etc.) */
  avisos: string[];
}

export const generarPdfHojaEmergencia = async (
  ws: EmergencyWorksheet,
  plantillaBytes: ArrayBuffer | Uint8Array
): Promise<ResultadoPdfEmergencia> => {
  const avisos: string[] = [];

  const pdf = await PDFDocument.load(plantillaBytes, { ignoreEncryption: true });
  const pages = pdf.getPages();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Quita las casillas rellenables (si no, el visor mostraría su propio
  // texto encima o a otro tamaño). El contenido fijo de la hoja se conserva.
  const quitarCampos = (page: PDFPage) => {
    const annots = page.node.lookup(PDFName.of('Annots'));
    if (annots instanceof PDFArray) {
      for (let i = annots.size() - 1; i >= 0; i--) {
        const a = annots.lookup(i);
        if (a instanceof PDFDict && a.get(PDFName.of('Subtype')) === PDFName.of('Widget')) annots.remove(i);
      }
    }
  };
  pages.forEach(quitarCampos);
  pdf.catalog.delete(PDFName.of('AcroForm'));

  const negro = rgb(0, 0, 0);

  const escribir = (field: TextField, runs: Run[] | string) => {
    const arr: Run[] = typeof runs === 'string' ? [{ text: runs }] : runs;
    const limpio = arr.map(r => ({ ...r, text: limpiarTexto(font, r.text) }));
    if (!limpio.some(r => r.text.trim() !== '')) return;

    const [x0, y0, x1, y1] = field.rect;
    const boxW = x1 - x0;
    const boxH = y1 - y0;
    const layout = calcularLayout(
      font,
      bold,
      limpio,
      boxW,
      boxH,
      field.max ?? MAX_DEFAULT,
      field.min ?? MIN_DEFAULT
    );
    if (layout.truncated) avisos.push(field.label);

    const page = pages[field.page];
    const lh = layout.size * 1.15;
    const bloqueH = layout.lines.length * lh;
    // Casillas de una sola línea: centradas en vertical. Casillas grandes: desde arriba.
    const unaLinea = layout.lines.length === 1 && boxH <= 40;
    let baseline = unaLinea
      ? y0 + (boxH - layout.size * 0.72) / 2
      : y1 - PAD_Y - layout.size * 0.9;
    if (!unaLinea && bloqueH > boxH) baseline = y1 - PAD_Y - layout.size * 0.9;

    for (const line of layout.lines) {
      let x = x0 + PAD_X;
      if (field.center) {
        const total = line.reduce((s, r) => s + (r.bold ? bold : font).widthOfTextAtSize(r.text, layout.size), 0);
        x = x0 + (boxW - total) / 2;
      }
      for (const run of line) {
        const f = run.bold ? bold : font;
        page.drawText(run.text, { x, y: baseline, size: layout.size, font: f, color: negro });
        x += f.widthOfTextAtSize(run.text, layout.size);
      }
      baseline -= lh;
    }
  };

  const marcar = (field: CheckField, activo: boolean) => {
    if (!activo) return;
    const [x0, y0, x1, y1] = field.rect;
    // El cuadro "❑" del formato está pegado al borde izquierdo de la casilla.
    // La palomita se dibuja con líneas (no depende de ninguna fuente).
    const cx = x0 + 4.5;
    const cy = y0 + (y1 - y0) / 2;
    const page = pages[field.page];
    page.drawLine({ start: { x: cx - 3, y: cy }, end: { x: cx - 1, y: cy - 2.6 }, thickness: 1.3, color: negro });
    page.drawLine({ start: { x: cx - 1, y: cy - 2.6 }, end: { x: cx + 3.4, y: cy + 3.4 }, thickness: 1.3, color: negro });
  };

  // Método + dato en sus dos celdas; si falta uno de los dos, el otro usa toda la casilla ancha
  const escribirContacto = (
    campoMetodo: TextField,
    campoDato: TextField,
    metodo?: string,
    dato?: string,
    ancho?: TextField
  ) => {
    const m = (metodo || '').trim();
    const d = (dato || '').trim();
    if (m && d) {
      escribir(campoMetodo, m);
      escribir(campoDato, d);
    } else if (m || d) {
      const [mx0, my0] = campoMetodo.rect;
      const [, , dx1, dy1] = campoDato.rect;
      escribir(ancho ?? { ...campoDato, rect: [mx0, my0, dx1, dy1] }, m || d);
    }
  };

  // --- Notificación
  escribir(F.callDateTime, ws.callDateTime);
  escribir(F.callerName, ws.callerName);
  escribir(F.callerContactInfo, ws.callerContactInfo);
  escribir(F.relationshipToPatient, ws.relationshipToPatient);
  marcar(C.patientRequestsHlcHelp, !!ws.patientRequestsHlcHelp);

  // --- Paciente / hospital
  escribir(F.patientName, ws.patientName);
  escribir(F.gender, ws.gender);
  escribir(F.age, ws.age);
  escribir(F.patientComments, ws.patientComments);
  marcar(C.isBaptized, !!ws.isBaptized);
  marcar(C.hasGoodReputation, !!ws.hasGoodReputation);
  marcar(C.hasDpaCompleted, !!ws.hasDpaCompleted);

  escribir(F.fatherName, ws.fatherName);
  marcar(C.fatherBaptized, !!ws.fatherBaptized);
  escribir(F.motherName, ws.motherName);
  marcar(C.motherBaptized, !!ws.motherBaptized);
  escribir(F.familyComments, ws.familyComments);

  escribir(F.hospitalName, ws.hospitalName);
  escribir(F.roomNumber, ws.roomNumber);
  escribir(F.hospitalPhone, ws.hospitalPhone);
  escribir(F.congregationName, ws.congregationName);
  escribir(F.contactedEldersNames, ws.contactedEldersNames);
  escribir(F.contactedEldersPhones, ws.contactedEldersPhones);

  escribir(F.birthWeight, ws.birthWeight);
  escribir(F.gestationalAgeWeeks, ws.gestationalAgeWeeks);
  escribir(F.birthDate, ws.birthDate);
  escribir(F.apgarBirth, ws.apgarBirth);
  escribir(F.apgar5Min, ws.apgar5Min);

  // --- Problema médico: el formato oficial trae una sola casilla para ambos apartados
  const problema: Run[] = [];
  if ((ws.specificProblem || '').trim()) {
    problema.push({ text: 'Problema específico: ', bold: true }, { text: ws.specificProblem.trim() });
  }
  if ((ws.relevantMedicalHistory || '').trim()) {
    if (problema.length) problema.push({ text: '\n' });
    problema.push({ text: 'Historial médico relevante: ', bold: true }, { text: ws.relevantMedicalHistory.trim() });
  }
  escribir(F.problem, problema);

  // --- Laboratorio: el formato tiene 3 recuadros
  const labs = ws.labResults || [];
  labs.slice(0, 3).forEach((lab, i) => {
    const slot = LAB_SLOTS[i];
    escribir(slot.date, lab.dateTime);
    escribir(slot.hb, lab.hemoglobin);
    escribir(slot.hto, lab.hematocrit);
    escribir(slot.plt, lab.platelets);
    let otros = lab.others || '';
    if (i === 2 && labs.length > 3) {
      const extras = labs
        .slice(3)
        .map(l => {
          const partes = [
            l.dateTime,
            l.hemoglobin && `Hb ${l.hemoglobin}`,
            l.hematocrit && `Hto ${l.hematocrit}`,
            l.platelets && `Plts ${l.platelets}`,
            l.others
          ].filter(Boolean);
          return partes.join(' ');
        })
        .filter(Boolean)
        .join(' | ');
      otros = [otros, extras && `+ ${extras}`].filter(Boolean).join(' ');
      avisos.push(`Hay ${labs.length} análisis de laboratorio y el formato solo tiene 3 recuadros: el/los ${labs.length - 3} adicional(es) se resumió/resumieron en "Otros" del tercer recuadro`);
    }
    escribir(slot.others, otros);
  });

  // --- Médicos
  escribir(F.attendingDoctor, ws.attendingDoctor);
  escribir(F.attendingDoctorSpecialty, ws.attendingDoctorSpecialty);
  escribir(F.otherDoctor, ws.otherDoctor);
  escribir(F.otherDoctorSpecialty, ws.otherDoctorSpecialty);
  escribirContacto(F.attendingDoctorContactMethod, F.attendingDoctorContact, ws.attendingDoctorContactMethod, ws.attendingDoctorContact);
  escribirContacto(F.otherDoctorContactMethod, F.otherDoctorContact, ws.otherDoctorContactMethod, ws.otherDoctorContact);

  // --- Plan de tratamiento
  marcar(C.medicalStaffNotifiedHlcHelp, !!ws.medicalStaffNotifiedHlcHelp);
  escribir(F.treatmentPlan, ws.treatmentPlan);

  // --- NOTA de acciones legales (el formato no trae casilla; se marca solo si es SÍ)
  if (ws.legalActionMentioned) {
    pages[0].drawText(limpiarTexto(font, 'SE MENCIONÓ LA POSIBILIDAD DE ACCIONES LEGALES: SÍ'), {
      x: 115,
      y: 38,
      size: 7,
      font: bold,
      color: negro
    });
  }

  // --- Página 2
  escribir(F.strategies, ws.strategiesAndAlternatives);
  escribir(F.articles, ws.medicalArticles);
  marcar(C.doctorWillingToCollabAfterArticles, !!ws.doctorWillingToCollabAfterArticles);

  escribir(F.consultantDoctorName, ws.consultantDoctorName);
  escribir(F.consultantSpecialty, ws.consultantSpecialty);
  escribir(F.consultantAdditionalInfo, ws.consultantAdditionalInfo);
  const contactosConsultor =
    ws.consultantContacts && ws.consultantContacts.length > 0
      ? ws.consultantContacts
      : ws.consultantPreferredContact
        ? [{ method: '', value: ws.consultantPreferredContact }] // hojas anteriores (texto libre)
        : [];
  contactosConsultor.slice(0, 3).forEach((c, i) => {
    const fila = CONSULTANT_CONTACT_ROWS[i];
    escribirContacto(fila.method, fila.value, c.method, c.value, fila.wide);
  });

  marcar(C.transferConfirmed, !!ws.transferConfirmed);
  marcar(C.hospitalInfoSectionContacted, !!ws.hospitalInfoSectionContacted);
  escribir(F.transferHospitalName, ws.transferHospitalName);
  escribir(F.transferAttendingDoctor, ws.transferAttendingDoctor);
  escribir(F.transferHospitalContactPhone, ws.transferHospitalContactPhone);
  escribir(F.transferAdditionalInfo, ws.transferAdditionalInfo);

  marcar(C.localEldersContactedFollowup, !!ws.localEldersContactedFollowup);
  escribir(F.followup, ws.followupResultsAndDetails);

  pdf.setTitle(`Hoja de Trabajo para Emergencias Médicas hlc-7-S - ${ws.patientName || 'Paciente'}`);
  const bytes = await pdf.save();
  return { bytes, avisos };
};
