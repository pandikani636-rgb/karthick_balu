import React, { useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Download,
  Printer,
  X,
  Send,
  FileText,
  Receipt,
} from 'lucide-react';
import { formatDate } from '../../utils/formatters';

/**
 * Interactive Excel Spreadsheet Format View for Quotations & Invoices
 * Displays quotation data in a structured Excel grid (columns A-I, rows 1-N, formula bar)
 * and supports one-click native .xlsx export via SheetJS.
 */
export const QuotationExcelViewer = ({
  data,
  mode = 'quotation',
  onClose,
  onGenerateInvoice,
  onSendEmail,
}) => {
  if (!data) return null;

  const isInvoiceMode = mode === 'invoice' || Boolean(data.invoiceGenerated && mode === 'invoice');
  const titleLabel = isInvoiceMode ? 'TAX INVOICE' : 'QUOTATION';

  const getEnquiryNo = (d) => {
    if (d.enquiryNumber && String(d.enquiryNumber).trim()) return String(d.enquiryNumber).trim();
    const createdAt = d.createdAt ? new Date(d.createdAt) : new Date();
    const month = createdAt.getMonth() + 1;
    const year = String(createdAt.getFullYear()).slice(-2);
    if (d.monthlySequence) return `${d.monthlySequence}/${month}/${year}`;
    const raw = d.quotationNumber || d.enquiryNumber || '';
    const m = raw.match(/(\d+)[/-](\d+)[/-](\d+)/);
    if (m) return `${m[1]}/${m[2]}/${m[3]}`;
    return `1/${month}/${year}`;
  };

  const createdDt = data.createdAt ? new Date(data.createdAt) : new Date();
  const padMonth = String(createdDt.getMonth() + 1).padStart(2, '0');
  const fullYear = String(createdDt.getFullYear());
  const padSeq = String(data.monthlySequence || 1).padStart(3, '0');
  const enqNo = getEnquiryNo(data);
  const qtNo = data.quotationNumber || `QUO-${padSeq}-${padMonth}-${fullYear}`;
  const invNo = data.invoiceNumber || (isInvoiceMode ? `INV-${padSeq}-${padMonth}-${fullYear}` : '');
  const partyName = data.companyName || data.name || 'Valued Client';
  const partyLocation = data.deliveryLocation || data.address?.city || 'Tamil Nadu';
  const partyContact = [data.phone, data.email].filter(Boolean).join(' | ');

  const normalizedItems = useMemo(() => {
    if (Array.isArray(data.items) && data.items.length > 0) {
      return data.items.map((it, idx) => {
        const qty = Number(it.quantity) || 1;
        const mrp = Number(it.mrp) || Number(it.unitPrice) || Number(it.rate) || 0;
        const disc =
          it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
        const rate =
          it.rate !== undefined
            ? Number(it.rate)
            : Math.round(mrp * (1 - disc / 100) * 100) / 100;
        const amount =
          it.amount !== undefined
            ? Number(it.amount)
            : Math.round(rate * qty * 100) / 100;
        const rawDesc = String(it.description || '').trim();
        const cat = String(it.category || '').trim();
        const part = String(it.partNumber || '').trim();
        const name = String(it.name || '').trim();
        const cleanDesc =
          rawDesc &&
          cat &&
          part &&
          (rawDesc.toLowerCase() === `${cat} ${part}`.trim().toLowerCase() ||
            rawDesc.toLowerCase().startsWith(`${cat.toLowerCase()} `))
            ? name || part || rawDesc.slice(cat.length).trim()
            : rawDesc || name || part || 'Industrial Part';

        return {
          sno: idx + 1,
          partNumber: it.partNumber || '-',
          description: cleanDesc,
          hsn: it.hsn || '8482',
          qty,
          mrp,
          disc,
          rate,
          amount,
        };
      });
    }
    const qty = Number(data.quantity) || 1;
    const rate = Number(data.approvedPrice || data.targetPrice) || 0;
    return [
      {
        sno: 1,
        partNumber: data.partNumber || '-',
        description: `${data.brand ? data.brand + ' - ' : ''}${data.partNumber || data.subject || 'Industrial Part'}`,
        hsn: '8482',
        qty,
        mrp: rate * 2,
        disc: 50,
        rate,
        amount: rate * qty,
      },
    ];
  }, [data]);

  const subtotal = useMemo(
    () =>
      data.subtotal !== undefined && data.subtotal !== null
        ? Number(data.subtotal)
        : normalizedItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0),
    [data.subtotal, normalizedItems]
  );
  const deliveryCharge = Number(data.deliveryCharge) || 0;
  const taxRate = Number(data.taxRate) || 18;
  const taxableValue = subtotal + deliveryCharge;
  const taxAmount =
    data.taxAmount !== undefined && data.taxAmount !== null
      ? Number(data.taxAmount)
      : Math.round(taxableValue * (taxRate / 100) * 100) / 100;
  const grandTotal =
    data.totalAmount !== undefined && data.totalAmount !== null
      ? Number(data.totalAmount)
      : Math.round((taxableValue + taxAmount) * 100) / 100;

  const firstItemRow = 9;
  const lastItemRow = firstItemRow + normalizedItems.length - 1;
  const subtotalRow = lastItemRow + 1;
  const deliveryRow = lastItemRow + 2;
  const gstRow = lastItemRow + 3;
  const totalRow = lastItemRow + 4;

  const handleDownloadXlsx = () => {
    const aoa = [
      ['BALUMUNI AND ASSOCIATES — INDUSTRIAL POWER TRANSMISSION & BEARINGS'],
      ['45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur - 626125 | GSTIN: 33HONPK5547G2ZK'],
      [`Document Type: ${titleLabel}`, '', '', `QT No: ${qtNo}`, '', `Enq No: ${enqNo}`, '', `Date: ${formatDate(data.createdAt)}`],
      [`Client / Company: ${partyName}`, '', '', `Location: ${partyLocation}`, '', `GSTIN: ${data.gstin || 'N/A'}`, '', invNo ? `Invoice No: ${invNo}` : ''],
      [`Contact: ${partyContact || 'N/A'}`, '', '', `Payment Terms: ${data.paymentTerms || '7 DAYS CREDIT'}`, '', `Delivery Terms: ${data.deliveryTerms || 'DOORSTEP TO CLIENT'}`, '', `Status: ${(data.status || 'new').toUpperCase()}`],
      [],
      [`OFFICIAL ${titleLabel} ITEMIZED SCHEDULE (EXCEL FORMAT)`],
      ['S.No', 'Part Number', 'Item Description / Make', 'HSN Code', 'Qty', 'List MRP (₹)', 'Discount (%)', 'Net Rate (₹)', 'Amount (₹)'],
      ...normalizedItems.map((it) => [
        it.sno,
        it.partNumber,
        it.description,
        it.hsn,
        it.qty,
        it.mrp,
        it.disc,
        it.rate,
        it.amount,
      ]),
      
      ['', '', '', '', '', '', '', 'Sub Total (₹)', subtotal],
      ['', '', '', '', '', '', '', 'Freight / Delivery (₹)', deliveryCharge],
      ['', '', '', '', '', '', '', `GST @ ${taxRate}% (₹)`, taxAmount],
      ['', '', '', '', '', '', '', 'GRAND TOTAL (₹)', grandTotal],
      [],
      ['Bank Details: Federal Bank | A/C Name: Balumuni And Associates | A/C No: 25570200001934 | IFSC: FDRL0002557 | Srivilliputtur'],
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 7 },
      { wch: 16 },
      { wch: 36 },
      { wch: 11 },
      { wch: 8 },
      { wch: 14 },
      { wch: 13 },
      { wch: 15 },
      { wch: 16 },
    ];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
      { s: { r: 6, c: 0 }, e: { r: 6, c: 8 } },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isInvoiceMode ? 'Tax_Invoice' : 'Quotation_Sheet');
    const cleanFileNum = (invNo || qtNo || 'Quotation').replace(/[/\\:*?"<>|]/g, '-');
    XLSX.writeFile(wb, `Balumuni_${cleanFileNum}.xlsx`);
  };

  const columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

  return (
    <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
      {/* Excel-Style Green Title Ribbon */}
      <div className="bg-[#185C37] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-white/15 rounded-lg">
            <FileSpreadsheet className="w-5 h-5 text-emerald-200" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black tracking-wide uppercase">
              {qtNo} — EXCEL SPREADSHEET VIEW ({titleLabel})
            </h3>
            <p className="text-[11px] text-emerald-100 font-mono">
              {partyName} • {normalizedItems.length} Line Item{normalizedItems.length !== 1 ? 's' : ''} • Grand Total: ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {onGenerateInvoice && !data.invoiceGenerated && (
            <button
              type="button"
              onClick={onGenerateInvoice}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Generate Invoice</span>
            </button>
          )}
          {onSendEmail && (
            <button
              type="button"
              onClick={onSendEmail}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadXlsx}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/25 text-white cursor-pointer"
              title="Close Excel View"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Excel Formula Bar */}
      <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 flex items-center gap-2 text-xs font-mono">
        <span className="px-2.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 min-w-[60px] text-center">
          I{totalRow}
        </span>
        <span className="text-slate-400 font-serif italic font-bold px-1">fx</span>
        <div className="flex-1 bg-white border border-slate-300 rounded px-2.5 py-0.5 text-slate-800 truncate">
          =SUM(I{subtotalRow}:I{gstRow})  /* Grand Total (incl. {taxRate}% GST): ₹{grandTotal.toFixed(2)} */
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="overflow-auto flex-1 bg-slate-200 p-2 sm:p-4">
        <div className="bg-white border border-slate-400 shadow-sm min-w-[820px]">
          <table className="w-full border-collapse text-xs font-sans">
            <thead>
              <tr className="bg-slate-200 text-slate-700 font-mono text-[11px]">
                <th className="w-10 border border-slate-300 py-1 text-center bg-slate-200"></th>
                {columns.map((col) => (
                  <th key={col} className="border border-slate-300 py-1 text-center font-bold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Row 1: Company Name */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">1</td>
                <td colSpan={9} className="border border-slate-300 bg-[#0F3D68] text-white font-sans font-black text-sm px-3 py-2 text-center tracking-wider uppercase">
                  BALUMUNI AND ASSOCIATES — INDUSTRIAL POWER TRANSMISSION &amp; BEARINGS
                </td>
              </tr>

              {/* Row 2: Address */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1">2</td>
                <td colSpan={9} className="border border-slate-300 bg-slate-50 text-slate-700 font-semibold text-[11px] px-3 py-1 text-center">
                  45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur - 626125 | GSTIN: 33HONPK5547G2ZK | Phone: +91 74184 23238
                </td>
              </tr>

              {/* Row 3: Document Metadata */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">3</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-emerald-50 text-emerald-950">Doc Type</td>
                <td colSpan={2} className="border border-slate-300 px-2 py-1 font-black text-navy">{titleLabel}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-emerald-50 text-emerald-950">QT No</td>
                <td className="border border-slate-300 px-2 py-1 font-mono font-bold text-primary">{qtNo}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-emerald-50 text-emerald-950">Enq No</td>
                <td className="border border-slate-300 px-2 py-1 font-mono font-bold">{enqNo}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-emerald-50 text-emerald-950">Date</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{formatDate(isInvoiceMode ? (data.invoiceDate || data.quotationDate || data.createdAt) : (data.quotationDate || data.invoiceDate || data.createdAt))}</td>
              </tr>

              {/* Row 4: Client Details */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">4</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">Client</td>
                <td colSpan={2} className="border border-slate-300 px-2 py-1 font-bold text-slate-900">{partyName}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">City / Hub</td>
                <td className="border border-slate-300 px-2 py-1">{partyLocation}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">GSTIN</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{data.gstin || 'N/A'}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">Status</td>
                <td className="border border-slate-300 px-2 py-1 font-black uppercase text-emerald-700">{data.status || 'new'}</td>
              </tr>

              {/* Row 5: Terms */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">5</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">Contact</td>
                <td colSpan={2} className="border border-slate-300 px-2 py-1 font-mono text-[11px]">{partyContact || 'N/A'}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">Payment</td>
                <td colSpan={2} className="border border-slate-300 px-2 py-1 font-semibold">{data.paymentTerms || '7 DAYS CREDIT'}</td>
                <td className="border border-slate-300 px-2 py-1 font-bold bg-slate-50">Delivery</td>
                <td colSpan={2} className="border border-slate-300 px-2 py-1 font-semibold">{data.deliveryTerms || 'DOORSTEP TO CLIENT'}</td>
              </tr>

              {/* Row 6: Blank */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1">6</td>
                <td colSpan={9} className="border border-slate-300 bg-slate-50/50 py-1"></td>
              </tr>

              {/* Row 7: Section Banner */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">7</td>
                <td colSpan={9} className="border border-slate-300 bg-[#217346] text-white font-black px-3 py-1.5 uppercase tracking-wider text-[11px]">
                  ITEMIZED {titleLabel} SCHEDULE (ALL VALUES IN INR ₹)
                </td>
              </tr>

              {/* Row 8: Column Titles */}
              <tr className="bg-emerald-50 text-emerald-950 font-black uppercase text-[11px]">
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-slate-500 py-2">8</td>
                <td className="border border-slate-300 px-2 py-2 text-center">S.No</td>
                <td className="border border-slate-300 px-2 py-2">Part Number</td>
                <td className="border border-slate-300 px-2 py-2">Description / Make</td>
                <td className="border border-slate-300 px-2 py-2 text-center">HSN</td>
                <td className="border border-slate-300 px-2 py-2 text-right">Qty</td>
                <td className="border border-slate-300 px-2 py-2 text-right">List MRP (₹)</td>
                <td className="border border-slate-300 px-2 py-2 text-right">Disc %</td>
                <td className="border border-slate-300 px-2 py-2 text-right">Net Rate (₹)</td>
                <td className="border border-slate-300 px-2 py-2 text-right">Amount (₹)</td>
              </tr>

              {/* Item Rows */}
              {normalizedItems.map((it, idx) => (
                <tr key={`${it.partNumber}-${idx}`} className="hover:bg-emerald-50/40">
                  <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">
                    {firstItemRow + idx}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">{it.sno}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold text-navy">{it.partNumber}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-900 font-medium">{it.description}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">{it.hsn}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">{it.qty}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono text-slate-500">
                    {it.mrp.toFixed(2)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono text-amber-800 font-bold">
                    {it.disc}%
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                    {it.rate.toFixed(2)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-black text-slate-950 bg-emerald-50/20">
                    {it.amount.toFixed(2)}
                  </td>
                </tr>
              ))}

              {/* Summary Rows */}
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">{subtotalRow}</td>
                <td colSpan={7} className="border border-slate-300 px-2 py-1.5 text-slate-400 italic font-mono text-[11px]">
                  =SUM(I{firstItemRow}:I{lastItemRow})
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-bold bg-slate-50">Sub Total (₹)</td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">{subtotal.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">{deliveryRow}</td>
                <td colSpan={7} className="border border-slate-300 px-2 py-1.5"></td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-bold bg-slate-50">Delivery / Freight (₹)</td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">{deliveryCharge.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-100 text-center font-mono text-[11px] text-slate-500 py-1.5">{gstRow}</td>
                <td colSpan={7} className="border border-slate-300 px-2 py-1.5 text-slate-400 italic font-mono text-[11px]">
                  =(I{subtotalRow}+I{deliveryRow})*{taxRate}%
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-bold bg-slate-50">GST @ {taxRate}% (₹)</td>
                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">{taxAmount.toFixed(2)}</td>
              </tr>
              <tr className="bg-emerald-100">
                <td className="border border-slate-300 bg-slate-200 text-center font-mono text-[11px] text-slate-700 font-bold py-2">{totalRow}</td>
                <td colSpan={7} className="border border-slate-300 px-2 py-2 text-emerald-900 font-mono text-[11px] font-bold">
                  =SUM(I{subtotalRow}:I{gstRow})
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right font-black text-emerald-950 uppercase">GRAND TOTAL (₹)</td>
                <td className="border border-slate-300 px-2 py-2 text-right font-mono font-black text-sm text-emerald-950">
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Sheet Tabs Footer */}
      <div className="bg-slate-100 border-t border-slate-300 px-4 py-1.5 flex items-center justify-between text-[11px] text-slate-600">
        <div className="flex items-center gap-1">
          <span className="px-3 py-1 bg-white border border-b-2 border-b-[#217346] border-slate-300 rounded-t font-black text-[#185C37]">
            {isInvoiceMode ? 'Tax_Invoice' : 'Quotation_Sheet'}
          </span>
          <span className="px-3 py-1 text-slate-500">Summary</span>
        </div>
        <span className="font-mono font-semibold text-slate-500">
          Ready • Native .xlsx Export Enabled
        </span>
      </div>
    </div>
  );
};
