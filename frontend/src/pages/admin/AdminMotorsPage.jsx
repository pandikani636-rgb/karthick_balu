import React, { useState, useEffect } from 'react';
import { Cog, Search, Plus, Eye, Edit3, Trash2, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { formatDate } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';

const TYPE_OPTIONS = ['KW', 'HP'];
const EFFICIENCY_OPTIONS = ['IE2', 'IE3', 'IE4', 'IE5'];
const POLE_OPTIONS = ['2', '4', '6', '8'];
const RPM_OPTIONS = ['150', '1000', '1500', '30000'];
const CAST_OPTIONS = ['Iron', 'Aluminium'];
const FRAME_OPTIONS = ['Foot', 'Flange'];
const STATUS_OPTIONS = ['new', 'reviewed', 'quoted', 'closed'];

const createEmptyMotor = () => ({
  brand: '',
  type: 'KW',
  efficiency: 'IE2',
  pole: '4',
  rpm: '1500',
  cast: 'Iron',
  ip: '',
  frame: 'Foot',
  frameLength: '',
  ratingValue: '',
  quantity: '1',
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  notes: '',
  status: 'new',
});

export const AdminMotorsPage = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [efficiencyFilter, setEfficiencyFilter] = useState('');
  const [castFilter, setCastFilter] = useState('');
  const [frameFilter, setFrameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [viewingEntry, setViewingEntry] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(createEmptyMotor);
  const [saving, setSaving] = useState(false);

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const res = await api.get('/motors', {
        params: {
          search: search.trim() || undefined,
          type: typeFilter || undefined,
          efficiency: efficiencyFilter || undefined,
          cast: castFilter || undefined,
          frame: frameFilter || undefined,
          status: statusFilter || undefined,
        },
      });
      if (res.data?.success) {
        setEntries(res.data.data || []);
      }
    } catch (err) {
      showErrorAlert('Load Failed', err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntries();
  }, [typeFilter, efficiencyFilter, castFilter, frameFilter, statusFilter]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(createEmptyMotor());
    setIsFormOpen(true);
  };

  const handleOpenEdit = (entry) => {
    setEditingId(entry._id);
    setFormData({
      brand: entry.brand || '',
      type: entry.type || 'KW',
      efficiency: entry.efficiency || 'IE2',
      pole: entry.pole || '4',
      rpm: entry.rpm || '1500',
      cast: entry.cast || 'Iron',
      ip: entry.ip || '',
      frame: entry.frame || 'Foot',
      frameLength: entry.frameLength || '',
      ratingValue: entry.ratingValue || '',
      quantity: String(entry.quantity || 1),
      customerName: entry.customerName || '',
      customerPhone: entry.customerPhone || '',
      customerEmail: entry.customerEmail || '',
      notes: entry.notes || '',
      status: entry.status || 'new',
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.ip.trim() || !formData.frameLength.trim()) {
      showErrorAlert('Validation Error', 'IP and Frame Length are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        quantity: Math.max(1, Number(formData.quantity) || 1),
      };
      if (editingId) {
        await api.put(`/motors/${editingId}`, payload);
        showSuccessAlert('Motor Updated', 'Motor entry updated successfully.');
      } else {
        await api.post('/motors', payload);
        showSuccessAlert('Motor Added', 'Motor entry saved successfully.');
      }
      setIsFormOpen(false);
      fetchEntries();
    } catch (err) {
      showErrorAlert('Save Failed', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry) => {
    const confirmed = await showConfirmDialog(
      'Delete Motor Entry?',
      `Delete ${entry.type} / ${entry.efficiency} / ${entry.pole} Pole motor entry?`
    );
    if (!confirmed) return;
    try {
      await api.delete(`/motors/${entry._id}`);
      showToast('Motor entry deleted');
      fetchEntries();
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  const getStatusBadge = (st) => {
    switch (st) {
      case 'quoted':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'reviewed':
        return 'bg-blue-50 text-primary border-blue-200';
      case 'closed':
        return 'bg-slate-100 text-slate-600 border-slate-300';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
            BALUMUNI AND ASSOCIATES • DEDICATED MOTOR SECTION
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <Cog className="w-6 h-6 text-primary" />
            <span>Motor Details Management</span>
          </h1>
          <p className="text-xs text-secondaryText mt-1">
            View and manage all motor specifications submitted from the dedicated Motor Details page.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchEntries}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Button variant="primary" size="sm" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Add Motor Entry</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchEntries();
          }}
          className="flex items-center gap-2 flex-1 min-w-[220px]"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search IP, frame length, brand, customer..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">Search</Button>
        </form>

        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
          <option value="">All Types</option>
          {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>

        <select value={efficiencyFilter} onChange={(e) => setEfficiencyFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
          <option value="">All Efficiency</option>
          {EFFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>

        <select value={castFilter} onChange={(e) => setCastFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
          <option value="">All Cast</option>
          {CAST_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>

        <select value={frameFilter} onChange={(e) => setFrameFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
          <option value="">All Frame</option>
          {FRAME_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
          <option value="">All Status</option>
          {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o.toUpperCase()}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center"><Spinner size="lg" /></div>
        ) : entries.length === 0 ? (
          <div className="p-16 text-center text-xs text-slate-500">
            No motor entries submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-navy font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Efficiency</th>
                  <th className="py-3.5 px-4">Pole</th>
                  <th className="py-3.5 px-4">RPM</th>
                  <th className="py-3.5 px-4">Cast</th>
                  <th className="py-3.5 px-4">IP</th>
                  <th className="py-3.5 px-4">Frame</th>
                  <th className="py-3.5 px-4">Frame Length</th>
                  <th className="py-3.5 px-4">Customer / Brand</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-black text-navy">{entry.type}</td>
                    <td className="py-3 px-4 font-bold text-primary">{entry.efficiency}</td>
                    <td className="py-3 px-4 font-mono">{entry.pole}</td>
                    <td className="py-3 px-4 font-mono">{entry.rpm}</td>
                    <td className="py-3 px-4">{entry.cast}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">{entry.ip}</td>
                    <td className="py-3 px-4">{entry.frame}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">{entry.frameLength}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-800">{entry.customerName || '—'}</p>
                      <p className="text-[11px] text-slate-500">
                        {entry.brand || ''}{entry.brand && entry.customerPhone ? ' • ' : ''}{entry.customerPhone || ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusBadge(entry.status)}`}>
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(entry.createdAt)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingEntry(entry)}
                          className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-primary border border-blue-200 cursor-pointer"
                          title="View"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(entry)}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Edit Motor Entry' : 'Add Motor Entry'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs text-darkText">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Type *</span>
              <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Efficiency *</span>
              <select value={formData.efficiency} onChange={(e) => setFormData({ ...formData, efficiency: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {EFFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Pole *</span>
              <select value={formData.pole} onChange={(e) => setFormData({ ...formData, pole: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {POLE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">RPM *</span>
              <select value={formData.rpm} onChange={(e) => setFormData({ ...formData, rpm: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {RPM_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Cast *</span>
              <select value={formData.cast} onChange={(e) => setFormData({ ...formData, cast: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {CAST_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">IP *</span>
              <input required value={formData.ip} onChange={(e) => setFormData({ ...formData, ip: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Frame *</span>
              <select value={formData.frame} onChange={(e) => setFormData({ ...formData, frame: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {FRAME_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Frame Length *</span>
              <input required value={formData.frameLength} onChange={(e) => setFormData({ ...formData, frameLength: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Brand</span>
              <input value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Rating Value</span>
              <input value={formData.ratingValue} onChange={(e) => setFormData({ ...formData, ratingValue: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Status</span>
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold uppercase">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer Name</span>
              <input value={formData.customerName} onChange={(e) => setFormData({ ...formData, customerName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Phone</span>
              <input value={formData.customerPhone} onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Email</span>
              <input type="email" value={formData.customerEmail} onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Notes</span>
            <textarea rows={2} value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
          </label>

          <div className="pt-2 border-t flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              {editingId ? 'Update Entry' : 'Save Entry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title="Motor Entry Details"
        maxWidth="max-w-lg"
      >
        {viewingEntry && (
          <div className="space-y-3 text-xs text-darkText">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div><span className="text-slate-500 block">Type</span><strong className="text-navy">{viewingEntry.type}</strong></div>
              <div><span className="text-slate-500 block">Efficiency</span><strong className="text-primary">{viewingEntry.efficiency}</strong></div>
              <div><span className="text-slate-500 block">Pole</span><strong className="font-mono">{viewingEntry.pole}</strong></div>
              <div><span className="text-slate-500 block">RPM</span><strong className="font-mono">{viewingEntry.rpm}</strong></div>
              <div><span className="text-slate-500 block">Cast</span><strong>{viewingEntry.cast}</strong></div>
              <div><span className="text-slate-500 block">IP</span><strong className="font-mono">{viewingEntry.ip}</strong></div>
              <div><span className="text-slate-500 block">Frame</span><strong>{viewingEntry.frame}</strong></div>
              <div><span className="text-slate-500 block">Frame Length</span><strong className="font-mono">{viewingEntry.frameLength}</strong></div>
              <div><span className="text-slate-500 block">Brand</span><strong>{viewingEntry.brand || '—'}</strong></div>
              <div><span className="text-slate-500 block">Quantity</span><strong className="font-mono">{viewingEntry.quantity || 1}</strong></div>
              <div><span className="text-slate-500 block">Customer Name</span><strong>{viewingEntry.customerName || '—'}</strong></div>
              <div><span className="text-slate-500 block">Phone</span><strong className="font-mono">{viewingEntry.customerPhone || '—'}</strong></div>
              <div className="col-span-2"><span className="text-slate-500 block">Email</span><strong>{viewingEntry.customerEmail || '—'}</strong></div>
              {viewingEntry.notes && <div className="col-span-2"><span className="text-slate-500 block">Notes</span><p>{viewingEntry.notes}</p></div>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setViewingEntry(null)}>Close</Button>
              <Button variant="primary" size="sm" onClick={() => { const e = viewingEntry; setViewingEntry(null); handleOpenEdit(e); }}>Edit</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminMotorsPage;
