import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Copy } from 'lucide-react';
import api from '../../services/api';
import { Modal } from './Modal';
import { Button } from './Button';
import { formatCurrency } from '../../utils/formatters';
import { showErrorAlert, showSuccessAlert } from '../../utils/alerts';

const toDateInputValue = (rawDate) => {
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDefaultEnquiryNo = (q) => {
  if (!q) return '';
  if (q.enquiryNumber && String(q.enquiryNumber).trim()) return String(q.enquiryNumber).trim();
  const createdAt = q.createdAt ? new Date(q.createdAt) : new Date();
  const month = createdAt.getMonth() + 1;
  const year = String(createdAt.getFullYear()).slice(-2);
  if (q.monthlySequence) return `${q.monthlySequence}/${month}/${year}`;
  const raw = q.quotationNumber || '';
  const match = raw.match(/(\d+)[/-](\d+)[/-](\d+)/);
  if (match) return `${match[1]}/${match[2]}/${match[3]}`;
  return `1/${month}/${year}`;
};

const resolveCleanDescription = (it) => {
  if (!it) return '';
  const rawDesc = String(it.description || '').trim();
  const cat = String(it.category || '').trim();
  const part = String(it.partNumber || '').trim();
  const name = String(it.name || '').trim();
  if (rawDesc && cat && part) {
    const lowerDesc = rawDesc.toLowerCase();
    if (lowerDesc === `${cat} ${part}`.trim().toLowerCase() || lowerDesc.startsWith(`${cat.toLowerCase()} `)) {
      return name || part || rawDesc.slice(cat.length).trim();
    }
  }
  return rawDesc || name || part || '';
};

export const EditQuotationModal = ({
  isOpen,
  quotation,
  mode = 'quotation',
  onClose,
  onSaved,
}) => {
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(null);

  useEffect(() => {
    if (!isOpen || !quotation) return;

    const partyName = quotation.companyName || quotation.name || '';
    const partyAddress = quotation.deliveryLocation || '';
    const partyPhone = quotation.phone || '';
    const partyGstin = quotation.gstin || '';
    const isInv = mode === 'invoice' || Boolean(quotation.invoiceGenerated);
    const activeDate = isInv
      ? quotation.invoiceDate || quotation.quotationDate || quotation.createdAt
      : quotation.quotationDate || quotation.invoiceDate || quotation.createdAt;

    const existingItems =
      Array.isArray(quotation.items) && quotation.items.length > 0
        ? quotation.items.map((it) => {
            const qty = Number(it.quantity) || 1;
            const mrp = Number(it.mrp) || 0;
            const disc = it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
            const rate = it.rate !== undefined ? Number(it.rate) : Math.round(mrp * (1 - disc / 100));
            const amount = it.amount !== undefined ? Number(it.amount) : Math.round(rate * qty * 100) / 100;
            const desc = resolveCleanDescription(it);
            return {
              category: it.category || '',
              brand: it.brand || '',
              image: it.image || '',
              partNumber: it.partNumber || '',
              name: desc,
              description: desc,
              hsn: it.hsn || '8482',
              quantity: qty,
              mrp,
              discountPercentage: disc,
              rate,
              amount,
            };
          })
        : [
            {
              category: quotation.brand || 'Industrial Parts',
              partNumber: quotation.partNumber || 'PART-001',
              name: quotation.subject || 'Standard Industrial Product',
              description: quotation.subject || quotation.message || 'Standard Industrial Product',
              hsn: '8482',
              quantity: quotation.quantity || 1,
              mrp: quotation.targetPrice || 1000,
              discountPercentage: 48,
              rate: Math.round((quotation.targetPrice || 1000) * 0.52),
              amount: Math.round((quotation.targetPrice || 1000) * 0.52) * (quotation.quantity || 1),
            },
          ];

    setFormData({
      billingName: quotation.billingName || partyName,
      billingAddress: quotation.billingAddress || partyAddress,
      billingPhone: quotation.billingPhone || partyPhone,
      billingGstin: quotation.billingGstin || partyGstin,
      name: quotation.name || '',
      companyName: quotation.companyName || '',
      deliveryLocation: partyAddress,
      phone: partyPhone,
      email: quotation.email || '',
      gstin: partyGstin,
      invoiceNumber: quotation.invoiceNumber || '',
      docDate: toDateInputValue(activeDate || new Date()),
      quotationNumber: quotation.quotationNumber || '',
      enquiryNumber: getDefaultEnquiryNo(quotation),
      deliveryTerms: quotation.deliveryTerms || 'DOORSTEP TO CLIENT',
      paymentTerms: quotation.paymentTerms || '7 DAYS CREDIT',
      status: quotation.status || 'new',
      internalNotes: quotation.internalNotes || '',
      deliveryCharge: String(quotation.deliveryCharge ?? 0),
      taxRate: String(quotation.taxRate ?? 18),
      items: existingItems,
    });
  }, [isOpen, quotation, mode]);

  if (!isOpen || !quotation || !formData) return null;

  const handleCopyToBilling = () => {
    setFormData((prev) => ({
      ...prev,
      billingName: prev.companyName || prev.name || '',
      billingAddress: prev.deliveryLocation || '',
      billingPhone: prev.phone || '',
      billingGstin: prev.gstin || '',
    }));
  };

  const handleUpdateItem = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      const item = { ...updated[index], [field]: value };

      if (field === 'description') {
        item.name = value;
      }
      if (field === 'description' || field === 'partNumber') {
        item.image = '';
      }

      if (field === 'mrp' || field === 'discountPercentage') {
        const mrp = Number(item.mrp) || 0;
        const disc = Number(item.discountPercentage) || 0;
        const qty = Number(item.quantity) || 1;
        const rate = Math.round(mrp * (1 - disc / 100) * 100) / 100;
        item.rate = rate;
        item.amount = Math.round(rate * qty * 100) / 100;
      } else if (field === 'rate' || field === 'quantity') {
        const rate = Number(item.rate) || 0;
        const qty = Number(item.quantity) || 1;
        item.amount = Math.round(rate * qty * 100) / 100;
      }

      updated[index] = item;
      return { ...prev, items: updated };
    });
  };

  const handleAddItem = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          category: 'PIX V-Belt',
          partNumber: '',
          name: '',
          description: '',
          hsn: '8482',
          quantity: 1,
          mrp: 1000,
          discountPercentage: 48,
          rate: 520,
          amount: 520,
        },
      ],
    }));
  };

  const handleRemoveItem = (index) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const itemsSubtotal = formData.items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
  const deliveryChargeNum = Number(formData.deliveryCharge) || 0;
  const taxRateNum = Number(formData.taxRate) || 0;
  const taxableTotal = itemsSubtotal + deliveryChargeNum;
  const taxAmount = Math.round(taxableTotal * (taxRateNum / 100) * 100) / 100;
  const grandTotal = Math.round((taxableTotal + taxAmount) * 100) / 100;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        billingName: formData.billingName,
        billingAddress: formData.billingAddress,
        billingPhone: formData.billingPhone,
        billingGstin: formData.billingGstin,
        name: formData.name || formData.companyName,
        companyName: formData.companyName,
        deliveryLocation: formData.deliveryLocation,
        phone: formData.phone,
        email: formData.email,
        gstin: formData.gstin,
        invoiceNumber: formData.invoiceNumber,
        quotationNumber: formData.quotationNumber,
        enquiryNumber: formData.enquiryNumber,
        quotationDate: formData.docDate || null,
        deliveryTerms: formData.deliveryTerms,
        paymentTerms: formData.paymentTerms,
        status: formData.status,
        internalNotes: formData.internalNotes,
        deliveryCharge: deliveryChargeNum,
        taxRate: taxRateNum,
        items: formData.items.map((it) => ({
          ...it,
          description: (it.description || it.name || it.partNumber || 'Industrial Item').trim(),
          name: (it.description || it.name || it.partNumber || 'Industrial Item').trim(),
          quantity: Number(it.quantity) || 1,
          mrp: Number(it.mrp) || 0,
          discountPercentage: Number(it.discountPercentage) || 0,
          rate: Number(it.rate) || 0,
          amount: Number(it.amount) || 0,
        })),
        subtotal: itemsSubtotal,
        taxAmount,
        totalAmount: grandTotal,
        approvedPrice: grandTotal,
      };

      if (mode === 'invoice' || quotation.invoiceGenerated || formData.invoiceNumber) {
        payload.invoiceDate = formData.docDate || null;
      }

      const res = await api.put(`/enquiries/${quotation._id}`, payload);
      if (res.data?.success) {
        showSuccessAlert('Updated!', 'Quotation / Invoice details have been updated.');
        if (onSaved) onSaved(res.data.data);
        onClose();
      }
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`EDIT ${mode === 'invoice' || quotation.invoiceGenerated ? 'INVOICE / QUOTATION' : 'QUOTATION'}: ${formData.quotationNumber || formData.enquiryNumber || ''}`}
      maxWidth="max-w-4xl"
      zIndexClass="z-[250]"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Column 1: Billing Address */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-navy uppercase tracking-wider text-[11px]">
              Billing Address (Left Column)
            </span>
            <button
              type="button"
              onClick={handleCopyToBilling}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Copy from To</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Billing Party / Company</label>
              <input
                type="text"
                value={formData.billingName}
                onChange={(e) => setFormData({ ...formData, billingName: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                placeholder="e.g. SIVA SAKTHI PAPER BOARD"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Billing Address / Location</label>
              <input
                type="text"
                value={formData.billingAddress}
                onChange={(e) => setFormData({ ...formData, billingAddress: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                placeholder="e.g. Aamathur"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Billing Phone</label>
              <input
                type="text"
                value={formData.billingPhone}
                onChange={(e) => setFormData({ ...formData, billingPhone: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Billing GSTIN</label>
              <input
                type="text"
                value={formData.billingGstin}
                onChange={(e) => setFormData({ ...formData, billingGstin: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono uppercase"
              />
            </div>
          </div>
        </div>

        {/* Column 2: To / Customer Details */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
          <span className="font-black text-navy uppercase tracking-wider text-[11px] block">
            To Address / Customer Details (Middle Column)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">To Party / Company Name</label>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                placeholder="e.g. SIVA SAKTHI PAPER BOARD"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Contact Person Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">To Address / City</label>
              <input
                type="text"
                value={formData.deliveryLocation}
                onChange={(e) => setFormData({ ...formData, deliveryLocation: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                placeholder="e.g. Aamathur"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Phone Number *</label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Email Address</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">GSTIN Number</label>
              <input
                type="text"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono uppercase"
              />
            </div>
          </div>
        </div>

        {/* Column 3: Invoice / Date / Enq No / Delivery / Payment / Status */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
          <span className="font-black text-navy uppercase tracking-wider text-[11px] block">
            Document Meta Details (Right Column)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Quotation No.</label>
              <input
                type="text"
                value={formData.quotationNumber}
                onChange={(e) => setFormData({ ...formData, quotationNumber: e.target.value })}
                placeholder="e.g. QUO-001-12-2026"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Invoice No.</label>
              <input
                type="text"
                value={formData.invoiceNumber}
                onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                placeholder="e.g. INV-001-12-2026"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Date</label>
              <input
                type="date"
                value={formData.docDate}
                onChange={(e) => setFormData({ ...formData, docDate: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Enq No.</label>
              <input
                type="text"
                value={formData.enquiryNumber}
                onChange={(e) => setFormData({ ...formData, enquiryNumber: e.target.value })}
                placeholder="e.g. 4/12/26"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Delivery</label>
              <input
                type="text"
                value={formData.deliveryTerms}
                onChange={(e) => setFormData({ ...formData, deliveryTerms: e.target.value })}
                placeholder="e.g. DOORSTEP TO AAMATHUR"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Payment Terms</label>
              <input
                type="text"
                value={formData.paymentTerms}
                onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Quotation Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
              >
                <option value="new">Pending Review (New)</option>
                <option value="in_progress">In Progress</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="closed">Closed / Fulfilled</option>
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="font-bold text-slate-700">Notes / Remarks</label>
              <input
                type="text"
                value={formData.internalNotes}
                onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })}
                placeholder="Optional internal notes or remarks"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Line Items Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-black text-navy uppercase tracking-wider text-xs">
              Line Items &amp; Pricing Configuration
            </span>
            <button
              type="button"
              onClick={handleAddItem}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line Item</span>
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {formData.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-12 gap-2 items-center"
              >
                <div className="col-span-2">
                  <label className="text-[10px] text-slate-500 font-bold block">Part #</label>
                  <input
                    type="text"
                    value={item.partNumber}
                    onChange={(e) => handleUpdateItem(idx, 'partNumber', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-3">
                  <label className="text-[10px] text-slate-500 font-bold block">Description</label>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => handleUpdateItem(idx, 'description', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-500 font-bold block">HSN</label>
                  <input
                    type="text"
                    value={item.hsn}
                    onChange={(e) => handleUpdateItem(idx, 'hsn', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-500 font-bold block">MRP</label>
                  <input
                    type="number"
                    value={item.mrp}
                    onChange={(e) => handleUpdateItem(idx, 'mrp', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-500 font-bold block">Disc%</label>
                  <input
                    type="number"
                    value={item.discountPercentage}
                    onChange={(e) => handleUpdateItem(idx, 'discountPercentage', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-500 font-bold block">Rate</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) => handleUpdateItem(idx, 'rate', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-500 font-bold block">Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
                <div className="col-span-1 text-right">
                  <label className="text-[10px] text-slate-500 font-bold block">Amount</label>
                  <span className="font-mono font-bold text-xs text-navy">₹{item.amount}</span>
                </div>
                <div className="col-span-1 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    disabled={formData.items.length === 1}
                    className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    title="Delete Item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery Charge, Tax & Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center bg-blue-50/70 border border-blue-200 rounded-xl p-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Delivery Charge (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={formData.deliveryCharge}
                onChange={(e) => setFormData({ ...formData, deliveryCharge: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">GST / Tax Rate (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.taxRate}
                onChange={(e) => setFormData({ ...formData, taxRate: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-slate-600 block">
              Items + Delivery: {formatCurrency(taxableTotal)} • GST ({taxRateNum}%): {formatCurrency(taxAmount)}
            </span>
            <span className="text-base font-black font-mono text-primary">
              Grand Total: {formatCurrency(grandTotal)}
            </span>
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="accent"
            size="sm"
            isLoading={saving}
            className="bg-navy hover:bg-slate-800 text-white font-black"
          >
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
};
