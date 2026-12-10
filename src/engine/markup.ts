/**
 * Marked-up drawing: each floor drawn from its geometry, with every finding numbered on the plan.
 * The numbers match the order of findings in the audit report.
 */
import { jsPDF } from 'jspdf';
import type { BuildingProject, ComplianceAudit, Point2D, Violation } from '../types/plan';

// A4 landscape, in mm. The plan sits on the left, the list of findings on the right.
const PLAN = { x: 12, y: 24, w: 180, h: 172 };
const LIST = { x: 200, w: 85, bottom: 198 };

/** The built-in PDF font only has Latin characters. */
const safe = (text: string) =>
  text
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

export function buildMarkupPdf(project: BuildingProject, audit: ComplianceAudit): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const numbered = audit.violations.map((v, i) => ({ v, n: i + 1 }));
  const colour = (v: Violation): [number, number, number] =>
    v.status === 'FAIL' ? [200, 30, 30] : [200, 120, 0];

  project.floors.forEach((floor, floorIdx) => {
    if (floorIdx > 0) doc.addPage();
    const floorLabel = floor.floorLabel || (floorIdx === 0 ? 'GF' : `L${floorIdx + 1}`);
    const found = numbered.filter(({ v }) => (v.floorIndex ?? 0) === (floor.floorIndex ?? floorIdx));

    const title = () => {
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(safe(`${project.name} - ${floorLabel}: marked-up drawing`), 12, 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Advisory screening, not an approval. Red = fail, orange = warning.', 12, 17);
    };
    title();

    const { minX, minY, widthM, heightM } = floor.bounds;
    const scale = Math.min(PLAN.w / Math.max(widthM, 1), PLAN.h / Math.max(heightM, 1));
    const at = (p: Point2D) => ({
      x: PLAN.x + (p.x - minX) * scale,
      // Drawing y points up, page y points down.
      y: PLAN.y + (heightM - (p.y - minY)) * scale,
    });

    doc.setDrawColor(60, 70, 85);
    doc.setLineWidth(0.25);
    for (const w of floor.walls) {
      const a = at(w.start);
      const b = at(w.end);
      doc.line(a.x, a.y, b.x, b.y);
    }
    doc.setDrawColor(30, 100, 200);
    for (const d of floor.doors) {
      const p = at(d.position);
      doc.circle(p.x, p.y, Math.max(0.8, (d.widthM * scale) / 2), 'S');
    }
    doc.setTextColor(90, 100, 115);
    doc.setFontSize(6);
    for (const r of floor.rooms) {
      const p = at(r.centroid);
      doc.text(safe(r.originalLabel), p.x, p.y, { align: 'center' });
    }

    // Markers. One that would cover an earlier marker moves sideways, with a line back to the spot.
    const placed: Point2D[] = [];
    for (const { v, n } of found) {
      if (v.category === 'input_required') continue;
      const spot = at(v.location);
      const p = { ...spot };
      while (placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5)) p.x += 5.2;
      placed.push(p);
      const [r, g, b] = colour(v);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(0.4);
      if (p.x !== spot.x) doc.line(spot.x, spot.y, p.x, p.y);
      doc.setFillColor(r, g, b);
      doc.circle(p.x, p.y, 2.4, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text(String(n), p.x, p.y + 0.8, { align: 'center' });
    }

    let y = 26;
    doc.setFont('helvetica', 'normal');
    if (found.length === 0) {
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(9);
      doc.text('Nothing was flagged on this floor.', LIST.x, y);
    }
    for (const { v, n } of found) {
      doc.setFontSize(7.5);
      const head = doc.splitTextToSize(safe(`${n}. ${v.ruleName} (${v.roomName})`), LIST.w) as string[];
      const detail = doc.splitTextToSize(
        safe(
          v.category === 'input_required'
            ? v.description
            : v.blocked
              ? 'No route found'
              : `Measured ${v.measuredValue} ${v.unit}, limit ${v.comparator} ${v.limitValue} ${v.unit}`
        ),
        LIST.w
      ) as string[];
      const height = (head.length + detail.length) * 3.3 + 2.5;
      if (y + height > LIST.bottom) {
        doc.addPage();
        title();
        y = 26;
        doc.setFontSize(7.5);
      }
      doc.setTextColor(...colour(v));
      doc.setFont('helvetica', 'bold');
      doc.text(head, LIST.x, y);
      doc.setTextColor(50, 60, 75);
      doc.setFont('helvetica', 'normal');
      doc.text(detail, LIST.x, y + head.length * 3.3);
      y += height;
    }
  });
  return doc;
}
