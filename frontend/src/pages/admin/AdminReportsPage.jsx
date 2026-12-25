import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Calendar,
  Layers,
  Filter,
  CheckCircle2,
  Clock,
  CreditCard,
  Users,
  Camera,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Package,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';
import * as XLSX from 'xlsx';

const getTodayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getCurrentMonthInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const getCurrentWeekInput = () => {
  const d = new Date();
  const temp = new Date(d.getTime());
  temp.setHours(0, 0, 0, 0);
  temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
  const week1 = new Date(temp.getFullYear(), 0, 4);
  const weekNo =
    1 +
    Math.round(
      ((temp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7
    );
  return `${temp.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

export const AdminReportsPage = () => {
  const [loading, setLoading] = useState(false);
  const [reportResult, setReportResult] = useState(null);

  // Generate Report Selection Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reportType, setReportType] = useState('comprehensive');
  const [selectedModules, setSelectedModules] = useState([
    'purchases',
    'orders',
    'payments',
    'quotations',
    'customers',
    'uploads',
  ]);
  const [dateRange, setDateRange] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayInput);
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeekInput);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthInput);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exportFormat, setExportFormat] = useState('json');

  const PERIOD_OPTIONS = [
    { id: 'daily', label: 'Daily Report', sub: 'Pick a Day' },
    { id: 'weekly', label: 'Weekly Report', sub: 'Pick a Week' },
    { id: 'monthly', label: 'Monthly Report', sub: 'Pick a Month' },
    { id: 'annually', label: 'Annual Report', sub: 'Current Year' },
    { id: 'total', label: 'Total Report', sub: 'All Time' },
  ];

  // Initial load — open Daily Report for today
  useEffect(() => {
    handleRunReport('comprehensive', ['purchases', 'orders', 'payments', 'quotations', 'customers', 'uploads'], 'daily', 'all', {
      selectedDate: getTodayInput(),
    });
  }, []);

  const handleModuleToggle = (mod) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleRunReport = async (type, mods, range, st, overrides = {}) => {
    setLoading(true);
    const activeRange = range || dateRange;
    try {
      const res = await api.post('/stats/dynamic-report', {
        reportType: type || reportType,
        modules: mods || selectedModules,
        dateRange: activeRange,
        selectedDate: overrides.selectedDate !== undefined ? overrides.selectedDate : selectedDate,
        selectedWeek: overrides.selectedWeek !== undefined ? overrides.selectedWeek : selectedWeek,
        selectedMonth: overrides.selectedMonth !== undefined ? overrides.selectedMonth : selectedMonth,
        startDate: overrides.startDate !== undefined ? overrides.startDate : startDate || undefined,
        endDate: overrides.endDate !== undefined ? overrides.endDate : endDate || undefined,
        status: st || statusFilter,
        format: 'json',
      });

      if (res.data?.success) {
        setReportResult(res.data.data);
      }
    } catch (err) {
      console.error('[Report Gen Error]', err);
      showErrorAlert('Report Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPeriod = async (periodId) => {
    setDateRange(periodId);
    await handleRunReport(reportType, selectedModules, periodId, statusFilter);
    const matched = PERIOD_OPTIONS.find((p) => p.id === periodId);
    if (matched) showToast(`${matched.label} generated`);
  };

  const handleDownloadCurrentExcel = async () => {
    try {
      const response = await api.post(
        '/stats/dynamic-report',
        {
          reportType,
          modules: selectedModules,
          dateRange,
          selectedDate: selectedDate || undefined,
          selectedWeek: selectedWeek || undefined,
          selectedMonth: selectedMonth || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          status: statusFilter,
          format: 'excel',
        },
        { responseType: 'blob' }
      );

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Balumuni_${dateRange}_Report_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showSuccessAlert('Excel Generated', `Your ${dateRange} Excel report has been downloaded successfully.`);
    } catch (err) {
      showErrorAlert('Download Error', err.message);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (exportFormat === 'excel') {
      try {
        await handleDownloadCurrentExcel();
        setIsModalOpen(false);
      } catch (err) {
        showErrorAlert('Download Error', err.message);
      }
      return;
    }

    // JSON / Printable Report
    await handleRunReport(reportType, selectedModules, dateRange, statusFilter);
    setIsModalOpen(false);
    showToast('Report generated successfully');
  };

  const s = reportResult?.summary || {};

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Banner with Generate Report Action Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-navy flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <span>Dynamic Report Generation System</span>
          </h2>
          <p className="text-xs text-secondaryText mt-1">
            Generate customized audit reports across all website modules: Orders, Payments, Quotations, Customer Rates, and Uploaded Images.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadCurrentExcel}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
          >
            <Download className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report (PDF)</span>
          </Button>

          {/* Trigger Generate Report Selection Interface (Requirement 2) */}
          <Button
            variant="accent"
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="font-black inline-flex items-center gap-2 shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Custom Report</span>
          </Button>
        </div>
      </div>

      {/* Quick Period Report Generator Bar (Daily, Weekly, Monthly, Annual, Total) */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-black uppercase tracking-wider text-navy">
              Quick Generate Report by Period
            </h3>
          </div>
          {reportResult?.periodLabel && (
            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-lightBlue text-primary border border-blue-200">
              Active: {reportResult.periodLabel}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PERIOD_OPTIONS.map((period) => {
            const isActive = dateRange === period.id;
            return (
              <button
                key={period.id}
                type="button"
                onClick={() => handleQuickPeriod(period.id)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-navy text-white border-navy shadow-md'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
                }`}
              >
                <span className="block text-xs font-black">{period.label}</span>
                <span className={`block text-[10px] mt-0.5 ${isActive ? 'text-amber-300' : 'text-slate-500'}`}>
                  {period.sub}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setDateRange('custom');
              setIsModalOpen(true);
            }}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
              dateRange === 'custom'
                ? 'bg-navy text-white border-navy shadow-md'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
            }`}
          >
            <span className="block text-xs font-black">Custom Range</span>
            <span className={`block text-[10px] mt-0.5 ${dateRange === 'custom' ? 'text-amber-300' : 'text-slate-500'}`}>
              Pick Start &amp; End
            </span>
          </button>
        </div>

        {/* Dedicated Date / Week / Month Picker Filter Bar */}
        {(dateRange === 'daily' || dateRange === 'weekly' || dateRange === 'monthly') && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
            {dateRange === 'daily' && (
              <label className="flex items-center gap-2 font-bold text-navy">
                <span>Select Day:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedDate(val);
                    if (val) handleRunReport(reportType, selectedModules, 'daily', statusFilter, { selectedDate: val });
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                />
              </label>
            )}
            {dateRange === 'weekly' && (
              <label className="flex items-center gap-2 font-bold text-navy">
                <span>Select Week:</span>
                <input
                  type="week"
                  value={selectedWeek}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedWeek(val);
                    if (val) handleRunReport(reportType, selectedModules, 'weekly', statusFilter, { selectedWeek: val });
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                />
              </label>
            )}
            {dateRange === 'monthly' && (
              <label className="flex items-center gap-2 font-bold text-navy">
                <span>Select Month:</span>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMonth(val);
                    if (val) handleRunReport(reportType, selectedModules, 'monthly', statusFilter, { selectedMonth: val });
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                />
              </label>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleRunReport(reportType, selectedModules, dateRange, statusFilter)}
            >
              Apply Filter
            </Button>
          </div>
        )}
      </div>

      {/* Verified Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">Purchase Spend</p>
          <p className="text-2xl font-black text-emerald-700 font-mono">{formatCurrency(s.purchases?.totalSpend || 0)}</p>
          <p className="text-[11px] text-slate-600 font-semibold">
            {s.purchases?.totalRecords || 0} Purchases • Disc: {formatCurrency(s.purchases?.totalDiscount || 0)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">Gross Bookings Volume</p>
          <p className="text-2xl font-black text-navy">{s.orders?.totalOrders || 0}</p>
          <p className="text-[11px] text-emerald-600 font-semibold">{s.orders?.confirmedOrders || 0} Confirmed / Settled</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">Settled Net Revenue</p>
          <p className="text-2xl font-black text-navy font-mono">{formatCurrency(s.financial?.settledRevenue || 0)}</p>
          <p className="text-[11px] text-secondaryText">{s.financial?.totalTransactions || 0} Transactions</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">Customer Accounts</p>
          <p className="text-2xl font-black text-navy">{s.customers?.totalCustomers || 0}</p>
          <p className="text-[11px] text-amber-700 font-semibold">{s.customers?.newUsersOnboardingRate || 0} New User Rate</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">Quotations &amp; Inquiries</p>
          <p className="text-2xl font-black text-purple-700">{s.quotations?.totalRequests || 0}</p>
          <p className="text-[11px] text-purple-800 font-semibold">{s.quotations?.approvedQuotations || 0} Approved</p>
        </div>
      </div>

      {/* Generated Report Data Display */}
      {loading ? (
        <div className="py-24 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : reportResult ? (
        <div className="space-y-8">
          
          {/* Printable Report Header */}
          <div className="hidden print:block text-center border-b-2 border-slate-900 pb-4">
            <h1 className="text-2xl font-black uppercase text-[#0F3D68]">BALUMUNI AND ASSOCIATES</h1>
            <p className="text-xs font-bold">45B/16 Noorullah Mall, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125</p>
            <p className="text-xs font-bold">
              {reportResult.periodLabel || 'Comprehensive Business & Financial Audit Report'} • {new Date().toLocaleDateString()}
            </p>
          </div>

          {/* Empty state if selected period has 0 records */}
          {!reportResult.purchases?.length &&
            !reportResult.orders?.length &&
            !reportResult.payments?.length &&
            !reportResult.quotations?.length &&
            !reportResult.customers?.length &&
            !reportResult.uploads?.length && (
              <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
                <p className="font-black text-navy text-sm">
                  No records found for {reportResult.periodLabel || 'the selected period'}
                </p>
                <p className="text-xs text-slate-500">
                  Try choosing another day, week, month, or switching to Annual / Total Report to inspect records.
                </p>
              </div>
            )}

          {/* 0. Purchases & Procurement Ledger */}
          {reportResult.purchases?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-600" />
                  <span>Purchases &amp; Procurement Ledger ({reportResult.purchases.length} Entries)</span>
                </h3>
                <div className="text-xs font-mono space-x-3">
                  <span className="text-slate-600">Gross: {formatCurrency(s.purchases?.grossSpend || 0)}</span>
                  <span className="text-amber-700 font-bold">Discount: -{formatCurrency(s.purchases?.totalDiscount || 0)}</span>
                  <span className="text-emerald-700 font-black">Final: {formatCurrency(s.purchases?.totalSpend || 0)}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Company / Supplier</th>
                      <th className="py-2.5 px-3">Product &amp; Category</th>
                      <th className="py-2.5 px-3">Invoice #</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-right">Discount</th>
                      <th className="py-2.5 px-3 text-right">Final Amount</th>
                      <th className="py-2.5 px-3 text-center">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.purchases.map((p, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{p.date}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-navy block">{p.companyName}</span>
                          <span className="text-[11px] text-slate-500">{p.supplierName}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-darkText block">{p.productName}</span>
                          <span className="text-[10px] text-slate-500">{p.productCategory}{p.brand && p.brand !== '—' ? ` • ${p.brand}` : ''}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono">{p.invoiceNumber}</td>
                        <td className="py-2.5 px-3 text-center font-mono">{p.quantity} {p.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(p.unitPrice)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-800 whitespace-nowrap">
                          {p.discountPercentage}%{p.discountAmount > 0 ? ` (-${formatCurrency(p.discountAmount)})` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">{formatCurrency(p.totalPrice)}</td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[10px]">{p.paymentStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 1. Orders Table (if included) */}
          {reportResult.orders?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-primary" />
                  <span>Orders & Bookings Ledger ({reportResult.orders.length} Records)</span>
                </h3>
                <span className="text-xs font-black text-navy font-mono">
                  Gross: {formatCurrency(s.orders?.grossOrderValue || 0)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Order Ref</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Part / Service</th>
                      <th className="py-2.5 px-3 text-right">Base Price</th>
                      <th className="py-2.5 px-3 text-right">GST (18%)</th>
                      <th className="py-2.5 px-3 text-right">Total Amount</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.orders.map((o, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-primary">#{o.bookingNumber}</td>
                        <td className="py-2.5 px-3">{o.customerName}</td>
                        <td className="py-2.5 px-3 font-semibold">{o.serviceName}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(o.baseAmount)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(o.taxAmount)}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-navy">{formatCurrency(o.totalAmount)}</td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[10px]">{o.status}</td>
                        <td className="py-2.5 px-3 text-slate-500">{o.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 1.5 Payments & Financial Ledger (if included) */}
          {reportResult.payments?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  <span>Payments &amp; Financial Ledger ({reportResult.payments.length} Transactions)</span>
                </h3>
                <span className="text-xs font-black text-emerald-700 font-mono">
                  Settled: {formatCurrency(s.financial?.settledRevenue || 0)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Transaction ID</th>
                      <th className="py-2.5 px-3">Order Ref</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.payments.map((p, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-primary">{p.transactionId || 'N/A'}</td>
                        <td className="py-2.5 px-3 font-mono">{p.bookingNumber}</td>
                        <td className="py-2.5 px-3">{p.customerName}</td>
                        <td className="py-2.5 px-3 uppercase text-[10px] font-bold">{p.paymentMethod}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-navy">{formatCurrency(p.amount)}</td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[10px]">{p.status}</td>
                        <td className="py-2.5 px-3 text-slate-500">{p.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. Quotations Table (if included) */}
          {reportResult.quotations?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-accent" />
                  <span>Quotations & RFQs Pipeline ({reportResult.quotations.length} Requests)</span>
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Quotation #</th>
                      <th className="py-2.5 px-3">Client / Company</th>
                      <th className="py-2.5 px-3">Requested Parts</th>
                      <th className="py-2.5 px-3 text-right">Target Price</th>
                      <th className="py-2.5 px-3 text-right">Approved Price</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.quotations.map((q, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-primary">{q.quotationNumber}</td>
                        <td className="py-2.5 px-3 font-bold">{q.clientName} ({q.companyName})</td>
                        <td className="py-2.5 px-3 font-semibold">{q.partNumbers} (Qty: {q.quantity})</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(q.targetPrice)}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                          {q.approvedPrice > 0 ? formatCurrency(q.approvedPrice) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[10px]">{q.status}</td>
                        <td className="py-2.5 px-3 text-slate-500">{q.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. Customers & Assigned Rates Table (if included) */}
          {reportResult.customers?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  <span>Customer Directory & Assigned Pricing Rates ({reportResult.customers.length} Accounts)</span>
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Customer Name</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">City</th>
                      <th className="py-2.5 px-3 text-center">Assigned Rate Tier</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Joined Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.customers.map((c, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-darkText">{c.name}</td>
                        <td className="py-2.5 px-3 text-secondaryText">{c.email}</td>
                        <td className="py-2.5 px-3">{c.city}</td>
                        <td className="py-2.5 px-3 text-center font-bold">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] ${
                            c.markupPercentage > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                          }`}>
                            {c.assignedRateLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">{c.status}</td>
                        <td className="py-2.5 px-3 text-slate-500">{c.joinedDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. Uploaded Images Specs Table (if included) */}
          {reportResult.uploads?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-base text-navy flex items-center gap-2">
                  <Camera className="w-5 h-5 text-accent" />
                  <span>User Uploaded Part Specifications ({reportResult.uploads.length} Records)</span>
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b">
                    <tr>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">City</th>
                      <th className="py-2.5 px-3">File / Image</th>
                      <th className="py-2.5 px-3">Resolution (MP)</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Upload Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {reportResult.uploads.map((u, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold">{u.customerName}</td>
                        <td className="py-2.5 px-3">{u.city}</td>
                        <td className="py-2.5 px-3 text-secondaryText">{u.fileName}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{u.resolution}</td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[10px]">{u.status}</td>
                        <td className="py-2.5 px-3 text-slate-500">{u.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Printable Tamil Tagline at Report Footer */}
          <div className="p-4 rounded-2xl bg-slate-50 border text-center">
            <p className="text-sm font-black text-[#7D0038]">
              உங்கள் நம்பிக்கையில் எங்கள் பயணம்!
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Balumuni & Associates • Srivilliputtur, Virudhunagar Dist, Tamil Nadu
            </p>
          </div>
        </div>
      ) : null}

      {/* Generate Report Selection Interface Modal (Requirement 2) */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Generate Dynamic Report - Selection Interface"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-6 text-xs text-darkText">
          {/* Report Category */}
          <div className="space-y-1.5">
            <label className="block font-bold text-navy uppercase text-[11px] tracking-wider">
              1. Select Report Category
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-bold bg-slate-50 text-navy"
            >
              <option value="comprehensive">Comprehensive Executive Audit (All Modules Combined)</option>
              <option value="purchases">Purchases &amp; Procurement Ledger</option>
              <option value="orders">Orders & Bookings Ledger</option>
              <option value="financial">Financial & Revenue Ledger</option>
              <option value="quotations">Quotations & RFQs Pipeline</option>
              <option value="customers">Customer Directory & Assigned Rates</option>
              <option value="uploads">User Uploaded Images & Spec Tracker</option>
            </select>
          </div>

          {/* Module Checkboxes */}
          <div className="space-y-1.5">
            <label className="block font-bold text-navy uppercase text-[11px] tracking-wider">
              2. Include Modules
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border">
              {[
                { id: 'purchases', label: 'Purchase Entries' },
                { id: 'orders', label: 'Orders & Bookings' },
                { id: 'payments', label: 'Payments & Revenue' },
                { id: 'quotations', label: 'Quotations / RFQs' },
                { id: 'customers', label: 'Customers & Rates' },
                { id: 'uploads', label: 'Uploaded Images' },
              ].map((m) => (
                <label key={m.id} className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={selectedModules.includes(m.id)}
                    onChange={() => handleModuleToggle(m.id)}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Date Range & Status Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-bold text-navy uppercase text-[11px] tracking-wider">
                3. Date Range Filter
              </label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-slate-50"
              >
                <option value="daily">Daily Report (Today)</option>
                <option value="weekly">Weekly Report (Last 7 Days)</option>
                <option value="monthly">Monthly Report (Current Month)</option>
                <option value="annually">Annual Report (Current Year)</option>
                <option value="total">Total Report (All Available Records)</option>
                <option value="last30days">Last 30 Days</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-navy uppercase text-[11px] tracking-wider">
                4. Status Filter
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-slate-50"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed / Approved Only</option>
                <option value="pending">Pending Only</option>
                <option value="completed">Completed Only</option>
              </select>
            </div>
          </div>

          {dateRange === 'custom' && (
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-2xl border">
              <div>
                <label className="block text-[11px] font-bold text-slate-700">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-1.5 border rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-1.5 border rounded-xl"
                />
              </div>
            </div>
          )}

          {/* Export Format (PDF vs Excel) */}
          <div className="space-y-1.5">
            <label className="block font-bold text-navy uppercase text-[11px] tracking-wider">
              5. Select Export Format
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label
                className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 cursor-pointer transition-smooth ${
                  exportFormat === 'json' ? 'border-primary bg-lightBlue/50' : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="format"
                  value="json"
                  checked={exportFormat === 'json'}
                  onChange={() => setExportFormat('json')}
                  className="text-primary focus:ring-primary"
                />
                <div>
                  <p className="font-black text-navy text-xs">Printable / PDF Format</p>
                  <p className="text-[10px] text-secondaryText">Formatted view with Balumuni letterhead</p>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 cursor-pointer transition-smooth ${
                  exportFormat === 'excel' ? 'border-emerald-600 bg-emerald-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="format"
                  value="excel"
                  checked={exportFormat === 'excel'}
                  onChange={() => setExportFormat('excel')}
                  className="text-emerald-600 focus:ring-emerald-600"
                />
                <div>
                  <p className="font-black text-emerald-900 text-xs">Excel Spreadsheet (.xlsx)</p>
                  <p className="text-[10px] text-secondaryText">Multi-sheet workbook with formulas</p>
                </div>
              </label>
            </div>
          </div>

          <div className="pt-4 border-t flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="accent"
              size="md"
              className="font-black inline-flex items-center gap-2 shadow-sm"
            >
              {exportFormat === 'excel' ? (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download Excel Report (.xlsx)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Dynamic Report</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
