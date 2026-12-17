import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin, Package, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Spinner } from '../../components/common/Spinner';
import { contentService } from '../../services/contentService';
import { getAssetUrl } from '../../services/api';
import { GEAR_BUSINESSES } from '../../data/gearBusinesses';
import { ImageUploadSection } from '../../components/common/ImageUploadSection';

export const GearBusinessPage = ({ businessKey }) => {
  const business = GEAR_BUSINESSES[businessKey];
  const [page, setPage] = useState(null);
  const [publicImages, setPublicImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    contentService.getGearBusinessPage(businessKey)
      .then((response) => {
        if (active && response.success) setPage(response.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load this business page.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [businessKey]);

  useEffect(() => {
    let active = true;
    contentService.getPublicGearImages(businessKey)
      .then((response) => {
        if (active && response.success && Array.isArray(response.data)) {
          setPublicImages(response.data);
        }
      })
      .catch((requestError) => {
        console.error('[Gear Page Public Images Error]', requestError);
      });

    return () => {
      active = false;
    };
  }, [businessKey]);

  if (!business) {
    return <div className="mx-auto max-w-5xl p-8 text-center text-slate-600">Business page not found.</div>;
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  if (error || !page) {
    return (
      <div className="mx-auto max-w-5xl p-8 text-center">
        <p className="font-bold text-rose-700">{error || 'Business page details are unavailable.'}</p>
        <Link to="/" className="mt-4 inline-flex text-sm font-bold text-primary">Return home</Link>
      </div>
    );
  }

  const quoteLink = `/rfq?brand=${encodeURIComponent(business.rfqBrand)}`;

  return (
    <main className="bg-slate-50">
      <section className="relative isolate overflow-hidden bg-slate-950 text-white">
        <img
          src={getAssetUrl(page.heroImage) || business.logo}
          alt={page.businessName}
          className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950 via-slate-950/85 to-blue-950/45" />
        <div className="mx-auto grid min-h-[430px] max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-12">
          <div className="space-y-6">
            <span className="inline-flex rounded-full border border-amber-300/40 bg-amber-300/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-amber-300">
              {page.heroBadge}
            </span>
            <h1 className="max-w-3xl text-3xl font-black leading-tight sm:text-5xl">{page.heroTitle}</h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">{page.heroSubtitle}</p>
            <div className="flex flex-wrap gap-3">
              <Link
                to={quoteLink}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:bg-amber-300"
              >
                {page.ctaText}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#business-products"
                className="rounded-xl border border-white/40 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Explore products
              </a>
            </div>
          </div>
          <div className="flex justify-center">
            <img
              src={business.logo}
              alt={`${page.businessName} logo`}
              className="max-h-48 max-w-[80%] rounded-3xl bg-white p-5 object-contain shadow-2xl sm:max-h-64"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_0.8fr] lg:px-12">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">About {page.businessName}</p>
          <h2 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">{page.overviewTitle}</h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600">{page.overviewDescription}</p>
          {page.productCategories?.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {page.productCategories.map((category) => (
                <span key={category} className="rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-bold text-blue-900">
                  {category}
                </span>
              ))}
            </div>
          )}
        </div>
        {page.highlights?.length > 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-black text-slate-900">What we supply</h2>
            <ul className="mt-5 space-y-4">
              {page.highlights.map((highlight) => (
                <li key={highlight} className="flex items-start gap-3 text-sm font-semibold text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 sm:px-8 lg:px-12">
        <ImageUploadSection key={businessKey} businessKey={businessKey} />
      </section>

      {publicImages.length > 0 && (
        <section className="bg-white py-14">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Approved part photos</p>
            <h2 className="mt-2 text-2xl font-black text-slate-900">Photos from {page.businessName} enquiries</h2>
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {publicImages.map((image) => (
                <figure key={image._id} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <img
                    src={getAssetUrl(image.imageUrl)}
                    alt={`${page.businessName} part`}
                    className="h-64 w-full bg-white object-contain p-3"
                    loading="lazy"
                  />
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="business-products" className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Dedicated product list</p>
              <h2 className="mt-2 text-2xl font-black text-slate-900">Products from {page.businessName}</h2>
            </div>
            <Link to={quoteLink} className="inline-flex items-center gap-2 text-sm font-black text-primary hover:underline">
              Request a quotation <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {page.products?.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {page.products.map((product) => (
                <article key={product._id || `${product.partNumber}-${product.name}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  {product.image && (
                    <img src={getAssetUrl(product.image)} alt={product.name} className="h-48 w-full bg-white object-contain p-4" />
                  )}
                  <div className="space-y-2 p-5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-500">
                      <Package className="h-3.5 w-3.5" /> {product.category || page.businessName}
                    </span>
                    <h3 className="font-black text-slate-900">{product.name}</h3>
                    {product.partNumber && <p className="text-xs font-bold text-blue-800">Part number: {product.partNumber}</p>}
                    {product.description && <p className="text-sm leading-6 text-slate-600">{product.description}</p>}
                    {Number(product.price) > 0 && <p className="pt-1 text-sm font-black text-slate-900">₹{Number(product.price).toLocaleString('en-IN')}</p>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
              <p className="font-bold text-slate-700">Product details are being updated.</p>
              <p className="mt-1 text-sm text-slate-500">Contact our team for current availability and pricing.</p>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
        <div className="grid gap-6 rounded-3xl bg-slate-900 p-6 text-white sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <h2 className="text-lg font-black">Talk to our {page.businessName} desk</h2>
            <p className="mt-2 text-sm text-slate-300">Send your specifications for availability, pricing, and delivery assistance.</p>
          </div>
          {page.contactPhone && (
            <a href={`tel:${page.contactPhone}`} className="flex items-center gap-3 text-sm font-bold text-slate-100 hover:text-amber-300">
              <Phone className="h-5 w-5 text-amber-300" /> {page.contactPhone}
            </a>
          )}
          {page.contactEmail && (
            <a href={`mailto:${page.contactEmail}`} className="flex items-center gap-3 break-all text-sm font-bold text-slate-100 hover:text-amber-300">
              <Mail className="h-5 w-5 shrink-0 text-amber-300" /> {page.contactEmail}
            </a>
          )}
          {page.contactAddress && (
            <p className="flex items-start gap-3 text-sm font-semibold text-slate-300 sm:col-span-2 lg:col-span-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" /> {page.contactAddress}
            </p>
          )}
        </div>
      </section>
    </main>
  );
};

export default GearBusinessPage;
