import React, { useEffect, useState } from 'react';
import { Image, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { adminService } from '../../services/adminService';
import { contentService } from '../../services/contentService';
import { showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { GEAR_BUSINESSES } from '../../data/gearBusinesses';

const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15';
const labelClass = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600';

const toFormValues = (page) => ({
  heroBadge: page.heroBadge || '',
  heroTitle: page.heroTitle || '',
  heroSubtitle: page.heroSubtitle || '',
  heroImage: page.heroImage || '',
  overviewTitle: page.overviewTitle || '',
  overviewDescription: page.overviewDescription || '',
  highlightsText: (page.highlights || []).join('\n'),
  productCategoriesText: (page.productCategories || []).join('\n'),
  products: (page.products || []).map((product) => ({
    name: product.name || '',
    partNumber: product.partNumber || '',
    category: product.category || '',
    description: product.description || '',
    image: product.image || '',
    price: product.price ?? '',
  })),
  contactPhone: page.contactPhone || '',
  contactEmail: page.contactEmail || '',
  contactAddress: page.contactAddress || '',
  ctaText: page.ctaText || '',
});

export const AdminGearBusinessPage = ({ businessKey }) => {
  const business = GEAR_BUSINESSES[businessKey];
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadPage = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await contentService.getGearBusinessPage(businessKey);
      if (!response.success || !response.data) {
        throw new Error('Business page details could not be loaded.');
      }
      setForm(toFormValues(response.data));
    } catch (error) {
      setLoadError(error.message || 'Unable to load this business page.');
      showErrorAlert('Unable to Load Business Page', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
  }, [businessKey]);

  const updateProduct = (index, field, value) => {
    setForm((current) => ({
      ...current,
      products: current.products.map((product, productIndex) =>
        productIndex === index ? { ...product, [field]: value } : product
      ),
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const products = form.products
        .filter((product) => product.name.trim())
        .map((product) => ({ ...product, price: Number(product.price) || 0 }));
      const payload = {
        ...form,
        highlights: form.highlightsText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        productCategories: form.productCategoriesText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        products,
      };
      delete payload.highlightsText;
      delete payload.productCategoriesText;

      await adminService.updateGearBusinessPage(businessKey, payload);
      showSuccessAlert(`${business.name} Page Saved`, 'The content and products have been saved to this business page only.');
      await loadPage();
    } catch (error) {
      showErrorAlert('Unable to Save Business Page', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!business) {
    return <div className="rounded-2xl bg-white p-8 text-center font-bold text-slate-600">Business page not found.</div>;
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  if (loadError || !form) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-bold text-rose-700">{loadError || 'Business page details are unavailable.'}</p>
        <Button type="button" className="mt-4" onClick={loadPage}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-primary">
            <Image className="h-5 w-5" />
            <span className="text-xs font-black uppercase tracking-widest">Dedicated business page</span>
          </div>
          <h1 className="mt-2 text-2xl font-black text-slate-900">Manage {business.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Content and products saved here are isolated from the other gear business page.
          </p>
        </div>
        <a
          href={`/brands/${businessKey}`}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-bold text-primary hover:underline"
        >
          Preview public page
        </a>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
          <div className="md:col-span-2">
            <h2 className="text-lg font-black text-slate-900">Hero and overview</h2>
            <p className="mt-1 text-xs text-slate-500">The banner, title, and overview shown on the public {business.name} page.</p>
          </div>
          <label>
            <span className={labelClass}>Hero badge</span>
            <input className={fieldClass} value={form.heroBadge} onChange={(event) => setForm({ ...form, heroBadge: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Hero image URL</span>
            <input className={fieldClass} value={form.heroImage} onChange={(event) => setForm({ ...form, heroImage: event.target.value })} placeholder="/bannerImages/..." />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Hero title *</span>
            <input required className={fieldClass} value={form.heroTitle} onChange={(event) => setForm({ ...form, heroTitle: event.target.value })} />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Hero description *</span>
            <textarea required rows={3} className={fieldClass} value={form.heroSubtitle} onChange={(event) => setForm({ ...form, heroSubtitle: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Overview heading</span>
            <input className={fieldClass} value={form.overviewTitle} onChange={(event) => setForm({ ...form, overviewTitle: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Quote button label</span>
            <input className={fieldClass} value={form.ctaText} onChange={(event) => setForm({ ...form, ctaText: event.target.value })} />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Overview details</span>
            <textarea rows={4} className={fieldClass} value={form.overviewDescription} onChange={(event) => setForm({ ...form, overviewDescription: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Product categories (one per line)</span>
            <textarea rows={5} className={fieldClass} value={form.productCategoriesText} onChange={(event) => setForm({ ...form, productCategoriesText: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Highlights (one per line)</span>
            <textarea rows={5} className={fieldClass} value={form.highlightsText} onChange={(event) => setForm({ ...form, highlightsText: event.target.value })} />
          </label>
        </section>

        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">{business.name} products</h2>
              <p className="mt-1 text-xs text-slate-500">These product cards are stored only under this business page.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setForm({ ...form, products: [...form.products, { name: '', partNumber: '', category: '', description: '', image: '', price: '' }] })}
            >
              <Plus className="mr-1 h-4 w-4" /> Add product
            </Button>
          </div>

          {form.products.length === 0 && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No dedicated products added yet.</p>
          )}

          {form.products.map((product, index) => (
            <div key={`${businessKey}-product-${index}`} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <div className="flex items-center justify-between md:col-span-2">
                <h3 className="text-sm font-black text-slate-800">Product {index + 1}</h3>
                <button
                  type="button"
                  aria-label={`Remove product ${index + 1}`}
                  onClick={() => setForm({ ...form, products: form.products.filter((_, productIndex) => productIndex !== index) })}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <label>
                <span className={labelClass}>Product name *</span>
                <input required className={fieldClass} value={product.name} onChange={(event) => updateProduct(index, 'name', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Part number</span>
                <input className={fieldClass} value={product.partNumber} onChange={(event) => updateProduct(index, 'partNumber', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Category</span>
                <input className={fieldClass} value={product.category} onChange={(event) => updateProduct(index, 'category', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Price (optional)</span>
                <input type="number" min="0" step="0.01" className={fieldClass} value={product.price} onChange={(event) => updateProduct(index, 'price', event.target.value)} />
              </label>
              <label className="md:col-span-2">
                <span className={labelClass}>Image URL</span>
                <input className={fieldClass} value={product.image} onChange={(event) => updateProduct(index, 'image', event.target.value)} placeholder="/brands/ or https://..." />
              </label>
              <label className="md:col-span-2">
                <span className={labelClass}>Product details</span>
                <textarea rows={2} className={fieldClass} value={product.description} onChange={(event) => updateProduct(index, 'description', event.target.value)} />
              </label>
            </div>
          ))}
        </section>

        <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-3">
          <div className="md:col-span-3">
            <h2 className="text-lg font-black text-slate-900">Contact details</h2>
          </div>
          <label>
            <span className={labelClass}>Phone</span>
            <input type="tel" className={fieldClass} value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Email</span>
            <input type="email" className={fieldClass} value={form.contactEmail} onChange={(event) => setForm({ ...form, contactEmail: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Address</span>
            <input className={fieldClass} value={form.contactAddress} onChange={(event) => setForm({ ...form, contactAddress: event.target.value })} />
          </label>
        </section>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" isLoading={saving}>
            <Save className="mr-2 h-4 w-4" /> Save {business.name} Page
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AdminGearBusinessPage;
