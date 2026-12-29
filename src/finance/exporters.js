// Ekspòtasyon rapò: CSV ak PDF (jsPDF), sou aparèy la menm.
export function downloadCSV(filename, columns, rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [columns.map((c) => esc(c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(c.value(r))).join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function downloadPDF(filename, { title, subtitle, summary = [], columns, rows }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(255, 85, 0);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(29, 41, 57);
  doc.text(title, 40, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(102, 112, 133);
  doc.text(subtitle, 40, 60);
  let y = 84;
  if (summary.length) {
    const w = (doc.internal.pageSize.getWidth() - 80) / summary.length;
    summary.forEach((s, i) => {
      doc.setFontSize(9); doc.setTextColor(102, 112, 133); doc.text(s.label, 40 + i * w, y);
      doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(29, 41, 57); doc.text(String(s.value), 40 + i * w, y + 17);
      doc.setFont('helvetica', 'normal');
    });
    y += 36;
  }
  autoTable(doc, {
    startY: y,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(c.value(r) ?? ''))),
    styles: { fontSize: 7.5, cellPadding: 4, textColor: [29, 41, 57] },
    headStyles: { fillColor: [249, 250, 251], textColor: [102, 112, 133], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    margin: { left: 40, right: 40 },
    didDrawPage: () => {
      doc.setFontSize(8); doc.setTextColor(152, 162, 179);
      doc.text(`D-eat · ${new Date().toLocaleString('fr-FR')}`, 40, doc.internal.pageSize.getHeight() - 20);
    },
  });
  doc.save(filename);
}

/** Peryòd: jodi a, 7 jou, 30 jou, mwa sa a, oswa dat pèsonalize. */
export function presetRange(preset, custom) {
  const now = new Date();
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (preset === 'd7') start.setDate(start.getDate() - 6);
  if (preset === 'd30') start.setDate(start.getDate() - 29);
  if (preset === 'month') start.setDate(1);
  if (preset === 'custom' && custom?.from && custom?.to) {
    const f = new Date(`${custom.from}T00:00:00`); const t = new Date(`${custom.to}T23:59:59`);
    return { from: f.getTime(), to: t.getTime() };
  }
  return { from: start.getTime(), to: end.getTime() };
}

export function dayLabels(from, to, lang = 'ht') {
  const out = [];
  const d = new Date(from); d.setHours(0, 0, 0, 0);
  const locale = lang === 'en' ? 'en-US' : 'fr-FR';
  while (d.getTime() <= to && out.length < 400) { out.push(d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })); d.setDate(d.getDate() + 1); }
  return out;
}
