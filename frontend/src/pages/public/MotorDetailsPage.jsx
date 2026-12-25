import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cog, Send, CheckCircle2, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { showSuccessAlert, showErrorAlert } from '../../utils/alerts';

const MOTOR_TYPE_OPTIONS = ['KW', 'HP', 'Others'];
const MOTOR_EFFICIENCY_OPTIONS = ['IE2', 'IE3', 'IE4', 'IE5', 'Others'];
const MOTOR_POLE_OPTIONS = ['2', '4', '6', '8', 'Others'];
const MOTOR_RPM_OPTIONS = ['150', '1000', '1500', '30000', 'Others'];
const MOTOR_MATERIAL_OPTIONS = ['Cast Iron', 'Aluminium', 'Others'];
const MOTOR_FRAME_OPTIONS = ['Foot', 'Flange', 'Others'];
const MOTOR_BRAND_OPTIONS = ['Siemens', 'Crompton', 'ABB', 'Bharat Bijlee', 'Others'];

const OTHERS_FIELD_KEYS = ['type', 'efficiency', 'pole', 'rpm', 'material', 'frame', 'brand'];

export const MotorDetailsPage = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const createInitialForm = (brandParam = '') => ({
    brand: brandParam || '',
    type: 'KW',
    efficiency: 'IE2',
    pole: '4',
    rpm: '1500',
    material: 'Cast Iron',
    ip: '',
    frame: 'Foot',
    frameLength: '',
    ratingValue: '',
    quantity: '1',
    companyName: user?.companyName || '',
    customerName: user?.name || '',
    customerPhone: user?.phone || '',
    customerEmail: user?.email || '',
    notes: '',
  });

  const createInitialOthers = () => ({
    brand: '',
    type: '',
    efficiency: '',
    pole: '',
    rpm: '',
    material: '',
    frame: '',
  });

  const [formData, setFormData] = useState(() => createInitialForm(searchParams.get('brand') || ''));
  const [otherValues, setOtherValues] = useState(createInitialOthers);
  const [submitting, setSubmitting] = useState(false);
  const [submittedEntry, setSubmittedEntry] = useState(null);

  useEffect(() => {
    const brandParam = searchParams.get('brand');
    if (brandParam) {
      const matchedPreset = MOTOR_BRAND_OPTIONS.find(
        (opt) => opt !== 'Others' && opt.toLowerCase() === brandParam.toLowerCase()
      );
      if (matchedPreset) {
        setFormData((prev) => ({ ...prev, brand: matchedPreset }));
      } else {
        setFormData((prev) => ({ ...prev, brand: 'Others' }));
        setOtherValues((prev) => ({ ...prev, brand: brandParam }));
      }
    }
  }, [searchParams]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleOtherChange = (field, value) => {
    setOtherValues((prev) => ({ ...prev, [field]: value }));
  };

  const resolveFieldValue = (field) => {
    if (OTHERS_FIELD_KEYS.includes(field) && formData[field] === 'Others') {
      return (otherValues[field] || '').trim();
    }
    return String(formData[field] || '').trim();
  };

  const handleReset = () => {
    setFormData(createInitialForm(searchParams.get('brand') || ''));
    setOtherValues(createInitialOthers());
    setSubmittedEntry(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    for (const key of ['type', 'efficiency', 'pole', 'rpm', 'material', 'frame']) {
      if (formData[key] === 'Others' && !(otherValues[key] || '').trim()) {
        showErrorAlert('Validation Error', `Please specify your custom value for ${key}.`);
        return;
      }
    }
    if (formData.brand === 'Others' && !(otherValues.brand || '').trim()) {
      showErrorAlert('Validation Error', 'Please enter the brand name when "Others" is selected.');
      return;
    }
    if (!formData.ip.trim()) {
      showErrorAlert('Validation Error', 'Please enter the IP value manually.');
      return;
    }
    if (!formData.frameLength.trim()) {
      showErrorAlert('Validation Error', 'Please enter the Frame Length manually.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        type: resolveFieldValue('type'),
        efficiency: resolveFieldValue('efficiency'),
        pole: resolveFieldValue('pole'),
        rpm: resolveFieldValue('rpm'),
        material: resolveFieldValue('material'),
        frame: resolveFieldValue('frame'),
        brand: resolveFieldValue('brand'),
        ip: formData.ip.trim(),
        frameLength: formData.frameLength.trim(),
        quantity: Number(formData.quantity) || 1,
      };
      const res = await api.post('/motors', payload);
      if (res.data?.success) {
        setSubmittedEntry(res.data.data);
        showSuccessAlert(
          'Motor Details Submitted!',
          res.data.data?.quotationNumber
            ? `Your motor specifications have been saved and synced to Quotations (${res.data.data.quotationNumber}).`
            : 'Your motor specifications have been saved and sent to the Admin Panel under the Motor section and Quotations.'
        );
      }
    } catch (err) {
      showErrorAlert('Submission Failed', err.response?.data?.message || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-blue-800/50">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <Cog className="w-8 h-8" />
          </div>
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-amber-300 text-[11px] font-black uppercase tracking-wider mb-1">
              Industrial Motors • Dedicated Specification Desk
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Motor Details Form
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-1">
              Select or enter your exact motor specifications below. All submissions are saved directly to our Admin Motor section and Quotation desk for review.
            </p>
          </div>
        </div>
      </div>

      {/* Confirmation Banner */}
      {submittedEntry && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fadeIn">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-emerald-950">
              <p className="font-black">
                Motor details saved successfully!
                {submittedEntry.quotationNumber ? ` (Ref: ${submittedEntry.quotationNumber})` : ''}
              </p>
              <p className="mt-0.5 font-medium">
                {submittedEntry.brand ? `${submittedEntry.brand} • ` : ''}
                {submittedEntry.type} • {submittedEntry.efficiency} • {submittedEntry.pole} Pole • {submittedEntry.rpm} RPM • {submittedEntry.material || submittedEntry.cast} • IP: {submittedEntry.ip} • {submittedEntry.frame} Frame ({submittedEntry.frameLength})
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="shrink-0">
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Submit Another
          </Button>
        </div>
      )}

      {/* Main Motor Details Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-lg font-black text-navy uppercase tracking-wide">
            Motor Specifications
          </h2>
          <p className="text-xs text-secondaryText mt-0.5">
            Fill in the motor parameters below. Choose &ldquo;Others&rdquo; in any dropdown to enter a custom value.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* 1. Type */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">1. Type</label>
            <select
              name="type"
              required
              value={formData.type}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.type === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.type}
                onChange={(e) => handleOtherChange('type', e.target.value)}
                placeholder="Enter custom Type"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 2. Efficiency */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">2. Efficiency</label>
            <select
              name="efficiency"
              required
              value={formData.efficiency}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_EFFICIENCY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.efficiency === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.efficiency}
                onChange={(e) => handleOtherChange('efficiency', e.target.value)}
                placeholder="Enter custom Efficiency"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 3. Pole */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">3. Pole</label>
            <select
              name="pole"
              required
              value={formData.pole}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_POLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.pole === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.pole}
                onChange={(e) => handleOtherChange('pole', e.target.value)}
                placeholder="Enter custom Pole"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 4. RPM */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">4. RPM</label>
            <select
              name="rpm"
              required
              value={formData.rpm}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_RPM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.rpm === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.rpm}
                onChange={(e) => handleOtherChange('rpm', e.target.value)}
                placeholder="Enter custom RPM"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 5. Material */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">5. Material</label>
            <select
              name="material"
              required
              value={formData.material}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_MATERIAL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.material === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.material}
                onChange={(e) => handleOtherChange('material', e.target.value)}
                placeholder="Enter custom Material"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 6. IP (Manual text input) */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">6. IP</label>
            <input
              type="text"
              name="ip"
              required
              value={formData.ip}
              onChange={handleChange}
              placeholder="e.g. IP55"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* 7. Frame */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">7. Frame</label>
            <select
              name="frame"
              required
              value={formData.frame}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {MOTOR_FRAME_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {formData.frame === 'Others' && (
              <input
                type="text"
                required
                value={otherValues.frame}
                onChange={(e) => handleOtherChange('frame', e.target.value)}
                placeholder="Enter custom Frame"
                className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          {/* 8. Frame Length (Manual text input) */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">8. Frame Length</label>
            <input
              type="text"
              name="frameLength"
              required
              value={formData.frameLength}
              onChange={handleChange}
              placeholder="e.g. 132M / 160L"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {/* Optional Details */}
        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div>
            <h3 className="text-sm font-black text-navy uppercase tracking-wide">
              Additional &amp; Contact Details
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Preferred Brand</label>
              <select
                name="brand"
                value={formData.brand}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 font-semibold"
              >
                <option value="">Any Brand</option>
                {MOTOR_BRAND_OPTIONS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              {formData.brand === 'Others' && (
                <input
                  type="text"
                  required
                  value={otherValues.brand}
                  onChange={(e) => handleOtherChange('brand', e.target.value)}
                  placeholder="Enter custom Brand"
                  className="w-full px-3.5 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              )}
            </div>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">
                Power Rating ({resolveFieldValue('type') || 'KW/HP'})
              </span>
              <input
                type="text"
                name="ratingValue"
                value={formData.ratingValue}
                onChange={handleChange}
                placeholder={`e.g. 7.5 ${resolveFieldValue('type') || 'KW'}`}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Quantity</span>
              <input
                type="number"
                name="quantity"
                min="1"
                value={formData.quantity}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Company Name</span>
              <input
                type="text"
                name="companyName"
                value={formData.companyName}
                onChange={handleChange}
                placeholder="Company / Mill name"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Your Name</span>
              <input
                type="text"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Phone Number</span>
              <input
                type="text"
                name="customerPhone"
                value={formData.customerPhone}
                onChange={handleChange}
                placeholder="+91 XXXXX XXXXX"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
              />
            </label>

            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="font-bold text-slate-700 block">Email Address</span>
              <input
                type="email"
                name="customerEmail"
                value={formData.customerEmail}
                onChange={handleChange}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-bold text-slate-700 block">Additional Notes</span>
            <textarea
              name="notes"
              rows={3}
              value={formData.notes}
              onChange={handleChange}
              placeholder="Mounting notes, voltage/frequency, delivery location, etc."
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={handleReset}>
            <RotateCcw className="w-4 h-4 mr-1.5" />
            <span>Reset Form</span>
          </Button>
          <Button type="submit" variant="primary" isLoading={submitting}>
            <Send className="w-4 h-4 mr-1.5" />
            <span>Submit Motor Details</span>
          </Button>
        </div>
      </form>
    </div>
  );
};

export default MotorDetailsPage;
