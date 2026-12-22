import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  ShieldCheck,
  Compass,
  HardHat,
  Info,
  X,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { getAssetUrl } from '../../services/api';

const VISITING_CARD_ADDRESS =
  '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125';

const DEFAULT_QUICK_LINKS = [
  { label: 'Home Portal', url: '/', isHighlighted: false, iconType: 'default' },
  { label: 'Explore Products', url: '/services', isHighlighted: false, iconType: 'default' },
  { label: 'Travel Desk (Train/Flight)', url: '/ticket-booking', isHighlighted: true, iconType: 'travel' },
  { label: 'Labour Insurance', url: '/labour-insurance', isHighlighted: true, iconType: 'insurance' },
  { label: 'Quotation', url: '/rfq', isHighlighted: true, iconType: 'default' },
  { label: 'About Our Mission', url: '/about', isHighlighted: false, iconType: 'default' },
  { label: 'Contact & Support', url: '/contact', isHighlighted: false, iconType: 'default' },
];

const DEFAULT_FOOTER_IMAGES = [
  {
    title: 'Official Visiting Card',
    url: '/balumuni-visiting-card.png',
    alt: 'Balumuni and Associates Corporate Visiting Card Front',
  },
  {
    title: 'Industrial Equipments & Services',
    url: '/industrial-equipments-services.png',
    alt: 'Industrial Equipments, Logistics & Insurance Services',
  },
];

export const Footer = () => {
  const { settings, categories } = useSite();
  const [previewImage, setPreviewImage] = useState(null);

  const isInitialized = Boolean(settings?.footerConfigInitialized);

  const resolvedAddress =
    settings?.address &&
    settings.address !== 'Industrial Estate, Near Delhivery Logistics Hub, India' &&
    settings.address !== 'Near Madurai Logistics Hub, Tamil Nadu, India'
      ? settings.address
      : VISITING_CARD_ADDRESS;

  const mapQuery =
    settings?.googleMapsLocation &&
    settings.googleMapsLocation !== 'Industrial Estate, Near Delhivery Logistics Hub, India' &&
    settings.googleMapsLocation !== 'Near Madurai Logistics Hub, Tamil Nadu, India'
      ? settings.googleMapsLocation
      : resolvedAddress;

  const googleMapsIframeSrc =
    settings?.googleMapsEmbedUrl ||
    `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  // Contact Items (Admin Add/Edit/Delete supported)
  const contactItems = isInitialized
    ? settings?.footerContactItems || []
    : [
        { label: 'Address:', value: resolvedAddress, type: 'address' },
        { label: 'Mail ID:', value: settings?.contactEmail || 'balumuniandassociates@gmail.com', type: 'email' },
        { label: 'GST Number:', value: settings?.gstin || '33HONPK5547G2ZK', type: 'gst' },
        { label: 'Phone Number:', value: settings?.contactPhone || '+91 74184 23238', type: 'phone' },
      ];

  // Footer Images (Visiting Card Front + Industrial Equipments Image)
  const rawFooterImages = isInitialized ? settings?.footerImages || [] : DEFAULT_FOOTER_IMAGES;
  const footerImages = rawFooterImages.map((img) =>
    img.url === '/balumuni-visiting-card-back.svg'
      ? {
          ...img,
          title: img.title || 'Industrial Equipments & Services',
          url: '/industrial-equipments-services.png',
          alt: 'Industrial Equipments, Logistics & Insurance Services',
        }
      : img
  );

  // Quick Links (normalize legacy DB values: remove MRP Discount links, rename Request RFQ -> Quotation, fix broken relative paths)
  const rawQuickLinks = isInitialized ? settings?.footerQuickLinks || [] : DEFAULT_QUICK_LINKS;
  const quickLinks = (rawQuickLinks.length > 0 ? rawQuickLinks : DEFAULT_QUICK_LINKS)
    .filter((l) => {
      const label = String(l.label || '').toLowerCase();
      const url = String(l.url || '').toLowerCase();
      if (label.includes('mrp discount') || label.includes('mrp price') || url === '/mrp-pricing' || url === '/price-list') {
        return false;
      }
      return true;
    })
    .map((l) => {
      let label = String(l.label || '');
      let url = String(l.url || '/').trim() || '/';
      if (/request\s*rfq/i.test(label)) {
        label = 'Quotation';
        url = '/rfq';
      }
      if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(url)) {
        url = `/${url}`;
      }
      return { ...l, label, url };
    });

  // Extra Custom Sections
  const extraSections = settings?.footerExtraSections || [];

  const renderContactIcon = (type) => {
    switch (type) {
      case 'address':
        return <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      case 'email':
        return <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      case 'gst':
        return <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      case 'phone':
        return <Phone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
    }
  };

  const renderContactValue = (item) => {
    if (item.type === 'email') {
      return (
        <a
          href={`mailto:${item.value}`}
          className="hover:text-amber-300 underline break-all font-semibold text-xs text-white"
        >
          {item.value}
        </a>
      );
    }
    if (item.type === 'gst') {
      return (
        <span className="font-mono text-xs text-amber-300 font-black bg-white/10 px-2 py-0.5 rounded border border-white/20 inline-block shadow-xs">
          {item.value}
        </span>
      );
    }
    if (item.type === 'phone') {
      return (
        <a
          href={`tel:${(item.value || '').replace(/[^0-9+]/g, '')}`}
          className="hover:text-amber-300 font-mono font-black text-sm text-amber-300 tracking-wide"
        >
          {item.value}
        </a>
      );
    }
    return (
      <span className="leading-relaxed break-words text-slate-200 font-medium text-xs">
        {item.value}
      </span>
    );
  };

  const renderQuickLink = (link, idx) => {
    const isExternal = /^(https?:\/\/|mailto:|tel:)/i.test(link.url || '');
    const baseClass = link.isHighlighted
      ? 'hover:text-white transition-colors text-amber-300 font-bold inline-flex items-center gap-1.5'
      : 'hover:text-amber-300 transition-colors inline-flex items-center gap-1.5';

    const icon =
      link.iconType === 'travel' ? (
        <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      ) : link.iconType === 'insurance' ? (
        <HardHat className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      ) : null;

    if (isExternal) {
      return (
        <li key={`${link.label}-${idx}`}>
          <a href={link.url} target="_blank" rel="noopener noreferrer" className={baseClass}>
            {icon}
            <span>{link.label}</span>
          </a>
        </li>
      );
    }

    return (
      <li key={`${link.label}-${idx}`}>
        <Link to={link.url || '/'} className={baseClass}>
          {icon}
          <span>{link.label}</span>
        </Link>
      </li>
    );
  };

  const showCategories = settings?.footerShowCategories !== false;
  const showMap = settings?.footerShowMap !== false;
  const showQuickLinks = quickLinks.length > 0;

  return (
    <footer
      id="footer"
      className="relative z-30 bg-gradient-to-b from-blue-950 via-[#0f2444] to-[#0a182d] text-white pt-16 pb-10 border-t border-blue-800/60 shadow-2xl select-none print:hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-12">
        {/* Top Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-12 border-b border-blue-800/50">
          {/* Col 1: Brand Info, Contact & Official Visiting Card + Attached Image */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="bg-white p-2 rounded-2xl shadow-md border border-white/20 shrink-0">
                <img
                  src={getAssetUrl(settings?.logo || '/bm-logo.png') || '/bm-logo.png'}
                  alt={settings?.siteName || 'Balumuni and Associates'}
                  className="h-14 sm:h-16 w-auto object-contain"
                  onError={(e) => {
                    e.target.src = '/bm-logo.png';
                  }}
                />
              </div>
              <div>
                <span className="font-sans text-xl sm:text-2xl font-black tracking-wide leading-tight flex items-center text-amber-400 drop-shadow-sm uppercase">
                  {settings?.siteName || 'BALUMUNI AND ASSOCIATES'}
                </span>
                {(settings?.footerTagLine === undefined || settings?.footerTagLine !== '') && (
                  <span className="text-[10px] text-blue-200 uppercase tracking-wider font-semibold">
                    {settings?.footerTagLine ?? 'Industrial Power Transmission & Bearings'}
                  </span>
                )}
              </div>
            </Link>

            {(settings?.proprietorName !== '' || settings?.footerDescription !== '') && (
              <div className="text-[11px] font-semibold text-slate-300 space-y-1">
                {settings?.proprietorName !== '' && (
                  <p className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-400">Proprietor:</span>{' '}
                    <strong className="text-amber-300 font-extrabold text-xs">
                      {settings?.proprietorName
                        ? settings.proprietorName.replace(/^K\.\s*/i, '').replace(/K$/i, '').trim() + ' K'
                        : 'Karthick Kumar K'}
                    </strong>
                    {(settings?.proprietorSubtitle === undefined || settings?.proprietorSubtitle !== '') && (
                      <span className="text-[10px] text-blue-300 font-normal">
                        {settings?.proprietorSubtitle ?? '(சப்பாணிமுத்து துணை)'}
                      </span>
                    )}
                  </p>
                )}
                {(settings?.footerDescription === undefined || settings?.footerDescription !== '') && (
                  <p className="text-slate-300 text-xs leading-relaxed">
                    {settings?.footerDescription ??
                      'Authorized industrial distributor for world-class mechanical transmission belts, bearings, taper pulleys, and industrial equipment.'}
                  </p>
                )}
              </div>
            )}

            {/* Dynamic Contact Items */}
            {contactItems.length > 0 && (
              <div className="pt-2 space-y-2.5 text-xs text-slate-200">
                {contactItems.map((item, idx) => (
                  <div key={`${item.label}-${idx}`} className="flex items-start gap-2.5">
                    {renderContactIcon(item.type)}
                    <div>
                      {item.label && (
                        <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                          {item.label}
                        </span>
                      )}
                      {renderContactValue(item)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Official Visiting Card + Attached Image Gallery */}
            {footerImages.length > 0 && (
              <div className="pt-2">
                {(settings?.footerShowcaseTitle === undefined || settings?.footerShowcaseTitle !== '') && (
                  <span className="text-[10px] uppercase font-extrabold text-amber-300 tracking-wider block mb-2">
                    {settings?.footerShowcaseTitle ?? 'Official Visiting Card:'}
                  </span>
                )}
                <div className="grid grid-cols-2 gap-3 max-w-[360px]">
                  {footerImages.map((img, idx) => (
                    <button
                      key={`${img.url}-${idx}`}
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="rounded-xl overflow-hidden border border-blue-700/80 shadow-md bg-white p-1 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-400"
                      title={img.title || 'Click to view full image'}
                    >
                      <img
                        src={getAssetUrl(img.url) || img.url}
                        alt={img.alt || img.title || 'Footer Showcase'}
                        className="w-full h-24 object-contain rounded-lg shadow-2xs group-hover:scale-[1.03] transition-transform"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Col 2: Quick Links */}
          {showQuickLinks && (
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                {settings?.footerQuickLinksTitle || 'Quick Links'}
              </h4>
              <ul className="space-y-2 text-xs text-slate-200 font-medium">
                {quickLinks.map((link, idx) => renderQuickLink(link, idx))}
              </ul>
            </div>
          )}

          {/* Col 3: Dynamic Categories & Optional Extra Footer Sections */}
          {(showCategories || extraSections.length > 0) && (
            <div className="lg:col-span-2 space-y-6">
              {showCategories && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    {settings?.footerCategoriesTitle || 'Categories'}
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-200 font-medium">
                    {(categories || []).slice(0, 6).map((cat) => (
                      <li key={cat._id}>
                        <Link
                          to={`/services?category=${cat._id}`}
                          className="hover:text-amber-300 transition-colors block truncate"
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {extraSections.map((sec, sIdx) => (
                <div key={`${sec.title}-${sIdx}`} className="space-y-2.5">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    {sec.title}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-200 font-medium">
                    {(sec.items || []).map((item, iIdx) => (
                      <li key={`${item.label}-${iIdx}`}>
                        {item.url ? (
                          /^(https?:\/\/|mailto:|tel:)/i.test(item.url) ? (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-amber-300 transition-colors block"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link to={item.url} className="hover:text-amber-300 transition-colors block">
                              {item.label}
                            </Link>
                          )
                        ) : (
                          <span className="text-slate-300 block">{item.label}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Col 4: Google Maps Location Embed */}
          {showMap && (
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-rose-400" />
                  <span>{settings?.footerMapTitle || 'Our Location (Google Maps)'}</span>
                </h4>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold text-blue-200 hover:text-white inline-flex items-center gap-1 transition-colors"
                  title="Open in Google Maps"
                >
                  <span>Directions</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Google Map Embedded Iframe */}
              <div className="w-full h-44 rounded-2xl overflow-hidden border border-blue-700/80 shadow-xl bg-slate-900 relative">
                <iframe
                  title="Company Google Maps Location"
                  src={googleMapsIframeSrc}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full filter saturate-125"
                />
              </div>

              {(settings?.footerLocationNote === undefined || settings?.footerLocationNote !== '') && (
                <p className="text-[11px] text-blue-200 leading-tight">
                  {settings?.footerLocationNote ??
                    'Located at Noorullah Mall, Srivilliputtur. Visitors and industrial client consultations welcome during working hours.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Credits & Copyright */}
        <div className="pt-4 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-blue-200/80">
          <p>
            {settings?.footerCopyrightText ||
              `© ${new Date().getFullYear()} ${settings?.siteName || 'Balumuni and Associates'}. All rights reserved.`}
          </p>

          {(settings?.footerDesignerName === undefined || settings?.footerDesignerName !== '') && (
            <p className="font-semibold text-blue-200/90">
              Designed by{' '}
              <a
                href={settings?.footerDesignerUrl || 'https://anjanainfotech.in/'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-300 hover:text-white underline underline-offset-2 transition-colors font-bold"
                title={`Visit ${settings?.footerDesignerName || 'Anjana Infotech'}`}
              >
                {settings?.footerDesignerName || 'Anjana Infotech'}
              </a>
              {settings?.footerDesignerLocation ?? ', Rajapalayam'}
            </p>
          )}

          <div className="flex items-center gap-4">
            {(settings?.footerCertificationText === undefined || settings?.footerCertificationText !== '') && (
              <span className="text-slate-300">
                {settings?.footerCertificationText ?? 'ISO 9001:2015 Certified Solutions Provider'}
              </span>
            )}
            {(settings?.footerTermsLabel === undefined || settings?.footerTermsLabel !== '') && (
              <Link to={settings?.footerTermsUrl || '/about'} className="hover:text-amber-300">
                {settings?.footerTermsLabel ?? 'Terms & Policies'}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Footer Showcase Images */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-white rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <h4 className="font-black text-sm text-navy">
                {previewImage.title || previewImage.alt || 'Image Preview'}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                aria-label="Close Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-center bg-slate-50 rounded-2xl p-2 max-h-[75vh] overflow-auto">
              <img
                src={getAssetUrl(previewImage.url) || previewImage.url}
                alt={previewImage.alt || previewImage.title || 'Preview'}
                className="max-w-full max-h-[68vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};

export default Footer;
