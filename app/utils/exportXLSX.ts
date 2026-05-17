import { Platform } from 'react-native';
import ExcelJS from 'exceljs';

// ─── Theme ────────────────────────────────────────────────────────────────────
const BLUE        = '2563EB';
const BLUE_DARK   = '1E40AF';
const BLUE_LIGHT  = 'DBEAFE';
const WHITE       = 'FFFFFF';
const ROW_ALT     = 'F8FAFF';
const AMBER_LIGHT = 'FFFBEB';
const AMBER_MED   = 'FEF3C7';
const TOTAL_BG    = '1E3A5F';
const FOOTER_FG   = '94A3B8';
const BORDER_CLR  = 'CBD5E1';
const TITLE_BG    = '1E40AF';
const SUBTITLE_BG = 'EFF6FF';
const GROUP_BG    = 'DBEAFE';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const thin   = (): Partial<ExcelJS.Borders> => ({
  top:    { style: 'thin',   color: { argb: BORDER_CLR } },
  bottom: { style: 'thin',   color: { argb: BORDER_CLR } },
  left:   { style: 'thin',   color: { argb: BORDER_CLR } },
  right:  { style: 'thin',   color: { argb: BORDER_CLR } },
});

const mediumTop = (): Partial<ExcelJS.Borders> => ({
  top:    { style: 'medium', color: { argb: BLUE_DARK } },
  bottom: { style: 'thin',   color: { argb: BORDER_CLR } },
  left:   { style: 'thin',   color: { argb: BORDER_CLR } },
  right:  { style: 'thin',   color: { argb: BORDER_CLR } },
});

const fill = (argb: string): ExcelJS.Fill =>
  ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

// ─── Types ────────────────────────────────────────────────────────────────────
export interface ColDef {
  header:  string;
  key:     string;
  width?:  number;
  numFmt?: string;
  align?:  ExcelJS.Alignment['horizontal'];
  colBg?:  string;   // optional per-column tint for data cells (e.g. amber for OT)
}

export type RowData = (string | number | null | undefined)[];

export interface SummaryRow {
  label:  string;
  values: (string | number | null | undefined)[];
}

export interface ColGroup {
  label:   string;
  fromKey: string;
  toKey:   string;
  bg?:     string;   // header background for this group
}

export interface ExportMeta {
  businessName?: string;
  reportTitle?:  string;
  period?:       string;
  logoBase64?:   string;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export const exportXLSX = async (
  filename:   string,
  sheetName:  string,
  cols:       ColDef[],
  rows:       RowData[],
  summary?:   SummaryRow,
  meta?:      ExportMeta,
  colGroups?: ColGroup[],
): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  wb.creator  = 'EMS';
  wb.created  = new Date();

  const ws = wb.addWorksheet(sheetName);
  const numCols = cols.length;

  // ── Row offsets ──────────────────────────────────────────────────────────────
  // Layout (only rows that exist are counted):
  //  [title row]      if meta
  //  [subtitle row]   if meta
  //  [separator]      if meta
  //  [group row]      if colGroups
  //  [header row]
  //  data rows ...
  //  [total row]      if summary
  //  [blank]
  //  [footer]
  let currentRow = 1;

  const merge = (r: number) => {
    if (numCols > 1) ws.mergeCells(r, 1, r, numCols);
  };

  // ── Title block ──────────────────────────────────────────────────────────────
  if (meta) {
    // Row: logo + business name
    const titleRowNum = currentRow;
    ws.getRow(titleRowNum).height = 52;
    merge(titleRowNum);
    const titleCell = ws.getCell(titleRowNum, 1);
    titleCell.value     = meta.businessName ?? 'EMS Report';
    titleCell.font      = { bold: true, size: 20, color: { argb: WHITE } };
    titleCell.fill      = fill(TITLE_BG);
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // Embed logo — floats over the left side of the title row
    if (meta.logoBase64) {
      try {
        const imageId = wb.addImage({ base64: meta.logoBase64, extension: 'png' });
        ws.addImage(imageId, {
          tl: { col: 0.15, row: titleRowNum - 0.85 } as any,
          ext: { width: 42, height: 42 },
        });
      } catch { /* logo load failed — skip silently */ }
    }
    currentRow++;

    // Row: report title + period
    const subRowNum = currentRow;
    ws.getRow(subRowNum).height = 24;
    merge(subRowNum);
    const subCell = ws.getCell(subRowNum, 1);
    const subText = [meta.reportTitle, meta.period].filter(Boolean).join('  ·  ');
    subCell.value     = subText || '';
    subCell.font      = { size: 11, color: { argb: BLUE_DARK }, italic: true };
    subCell.fill      = fill(SUBTITLE_BG);
    subCell.alignment = { vertical: 'middle', horizontal: 'center' };
    currentRow++;

    // Thin separator
    ws.getRow(currentRow).height = 6;
    for (let c = 1; c <= numCols; c++) {
      ws.getCell(currentRow, c).fill = fill(SUBTITLE_BG);
    }
    currentRow++;
  }

  // ── Set column widths ────────────────────────────────────────────────────────
  ws.columns = cols.map((c, i) => ({
    key:   c.key,
    width: c.width ?? Math.max(c.header.length + 4, 14),
    // ExcelJS needs the header in ws.columns for key-based row.addRow to work,
    // but we handle header styling manually below, so don't set header here.
  }));

  // ── Group headers row (optional) ─────────────────────────────────────────────
  if (colGroups && colGroups.length > 0) {
    const groupRowNum = currentRow;
    ws.getRow(groupRowNum).height = 20;

    // Fill non-group cells with same blue so the row looks connected
    for (let c = 1; c <= numCols; c++) {
      const cell = ws.getCell(groupRowNum, c);
      cell.fill      = fill(BLUE_LIGHT);
      cell.border    = thin();
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    }

    for (const group of colGroups) {
      const fromIdx = cols.findIndex((c) => c.key === group.fromKey) + 1;
      const toIdx   = cols.findIndex((c) => c.key === group.toKey)   + 1;
      if (fromIdx < 1 || toIdx < 1) continue;

      if (fromIdx !== toIdx) ws.mergeCells(groupRowNum, fromIdx, groupRowNum, toIdx);
      const cell      = ws.getCell(groupRowNum, fromIdx);
      cell.value      = group.label;
      cell.font       = { bold: true, size: 10, color: { argb: BLUE_DARK } };
      cell.fill       = fill(group.bg ?? GROUP_BG);
      cell.alignment  = { vertical: 'middle', horizontal: 'center' };
      cell.border     = thin();
    }
    currentRow++;
  }

  // ── Column header row ────────────────────────────────────────────────────────
  const headerRowNum = currentRow;
  ws.getRow(headerRowNum).height = 28;
  cols.forEach((col, i) => {
    const cell      = ws.getCell(headerRowNum, i + 1);
    cell.value      = col.header;
    cell.font       = { bold: true, color: { argb: WHITE }, size: 10 };
    cell.fill       = fill(BLUE);
    cell.border     = thin();
    cell.alignment  = { vertical: 'middle', horizontal: col.align ?? 'center', wrapText: true };
  });
  currentRow++;

  // Freeze everything above the first data row
  ws.views = [{ state: 'frozen', ySplit: currentRow - 1 }];

  // Auto-filter on header row
  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum, column: numCols } };

  // ── Data rows ────────────────────────────────────────────────────────────────
  const firstDataRow = currentRow;

  rows.forEach((rowData, idx) => {
    const isAlt = idx % 2 === 1;
    const row   = ws.getRow(currentRow);
    row.height  = 22;

    cols.forEach((col, ci) => {
      const cell  = row.getCell(ci + 1);
      cell.value  = rowData[ci] ?? null;
      const bg    = col.colBg ?? (isAlt ? ROW_ALT : WHITE);
      cell.fill   = fill(bg);
      cell.border = thin();
      cell.font   = { size: 10 };
      cell.alignment = {
        vertical:   'middle',
        horizontal: col.align ?? (typeof rowData[ci] === 'number' ? 'right' : 'left'),
      };
      if (col.numFmt) cell.numFmt = col.numFmt;
    });
    currentRow++;
  });

  // ── Total / summary row ───────────────────────────────────────────────────────
  if (summary) {
    const totalRowRef = ws.getRow(currentRow);
    totalRowRef.height = 26;
    const totalValues = [summary.label, ...summary.values];

    cols.forEach((col, ci) => {
      const cell = totalRowRef.getCell(ci + 1);
      cell.value = totalValues[ci] ?? null;
      cell.font  = { bold: true, color: { argb: WHITE }, size: 11 };
      cell.fill  = fill(TOTAL_BG);
      cell.border = mediumTop();
      cell.alignment = {
        vertical:   'middle',
        horizontal: ci === 0 ? 'left' : (col.align ?? 'right'),
      };
      if (col.numFmt && ci > 0) cell.numFmt = col.numFmt;
    });
    currentRow++;
  }

  // ── Footer ────────────────────────────────────────────────────────────────────
  ws.getRow(currentRow).height = 6;   // blank gap
  currentRow++;

  const footerRowNum = currentRow;
  ws.getRow(footerRowNum).height = 16;
  merge(footerRowNum);
  const footerCell      = ws.getCell(footerRowNum, 1);
  const now             = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  footerCell.value      = `Generated on ${now}  ·  EMS`;
  footerCell.font       = { size: 9, color: { argb: FOOTER_FG }, italic: true };
  footerCell.alignment  = { horizontal: 'right', vertical: 'middle' };

  // ── Print setup ───────────────────────────────────────────────────────────────
  ws.pageSetup = {
    paperSize:    9,           // A4
    orientation:  'landscape',
    fitToPage:    true,
    fitToWidth:   1,
    fitToHeight:  0,
    printTitlesRow: `$${headerRowNum}:$${headerRowNum}`,
    margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
  };
  ws.headerFooter = {
    oddFooter: `&LPage &P of &N&R&9Generated by EMS`,
  };

  // ── Write & download / share ──────────────────────────────────────────────────
  const buffer = await wb.xlsx.writeBuffer();

  if (Platform.OS === 'web') {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href     = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } else {
    const FileSystem = await import('expo-file-system');
    const Sharing    = await import('expo-sharing');
    const base64     = Buffer.from(buffer).toString('base64');
    const uri        = (FileSystem.default.cacheDirectory ?? '') + filename;
    await FileSystem.default.writeAsStringAsync(uri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await Sharing.default.shareAsync(uri, {
      mimeType:    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: `Share ${filename}`,
    });
  }
};
