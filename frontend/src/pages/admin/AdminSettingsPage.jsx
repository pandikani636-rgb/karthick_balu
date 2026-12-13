import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Save,
  Building,
  Mail,
  MapPin,
  Upload,
  Eye,
  Percent,
  Receipt,
  Tag,
  Plus,
  Trash2,
  Link as LinkIcon,
  Image as ImageIcon,
  Layout,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { contentService } from '../../services/contentService';
import { adminService } from '../../services/adminService';
import { useSite } from '../../context/SiteContext';
import { getAssetUrl } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';

const FOURTEEN_BRANDS = [
  'PIX',
  'JK Fenner',
  'Diamond',
  'NBC',
  'FAG',
  'SKF',
  'Timken',
  'NTN',
  'Siemens',
  'Crompton',
  'ABB',
  'Bharat Bijlee',
  'Shanthi Gears',
  'Vignesh Gears',
];

const VISITING_CARD_ADDRESS =
  '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125';

const DEFAULT_FOOTER_CONTACTS = [
  { label: 'Address:', value: VISITING_CARD_ADDRESS, type: 'address' },
  { label: 'Mail ID:', value: 'balumuniandassociates@gmail.com', type: 'email' },
  { label: 'GST Number:', value: '33HONPK5547G2ZK', type: 'gst' },
  { label: 'Phone Number:', value: '+91 74184 23238', type: 'phone' },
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

const DEFAULT_FOOTER_QUICK_LINKS = [
  { label: 'Home Portal', url: '/', isHighlighted: false, iconType: 'default' },
  { label: 'Explore Products', url: '/services', isHighlighted: false, iconType: 'default' },
  { label: 'Travel Desk (Train/Flight)', url: '/ticket-booking', isHighlighted: true, iconType: 'travel' },
  { label: 'Labour Insurance', url: '/labour-insurance', isHighlighted: true, iconType: 'insurance' },
  { label: 'MRP Price List & Discounts', url: '/mrp-pricing', isHighlighted: true, iconType: 'default' },
  { label: 'Request RFQ', url: '/rfq', isHighlighted: true, iconType: 'default' },
  { label: 'About Our Mission', url: '/about', isHighlighted: false, iconType: 'default' },
  { label: 'Contact & Support', url: '/contact', isHighlighted: false, iconType: 'default' },
];

export const AdminSettingsPage = () => {
  const { refreshSiteData } = useSite();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFooterImgIdx, setUploadingFooterImgIdx] = useState(null);
  const logoInputRef = useRef(null);
  const footerImgInputRef = useRef(null);

  const [settings, setSettings] = useState({
    siteName: 'Balumuni and Associates',
    siteNameFirstPart: 'Balumuni',
    siteNameRemainingPart: 'and Associates',
    tagLine: 'Industrial Power Transmission & Bearings Solutions Partner',
    logo: '/bm-logo.png',
    contactEmail: 'balumuniandassociates@gmail.com',
    contactPhone: '+91 74184 23238',
    address: VISITING_CARD_ADDRESS,
    googleMapsLocation: VISITING_CARD_ADDRESS,
    googleMapsEmbedUrl: '',
    footerDescription:
      'Authorized industrial distributor for world-class mechanical transmission belts, bearings, taper pulleys, and industrial equipment.',
    proprietorName: 'Karthick Kumar K',
    proprietorSubtitle: '(சப்பாணிமுத்து துணை)',
    footerTagLine: 'Industrial Power Transmission & Bearings',
    gstin: '33HONPK5547G2ZK',
    businessHours: 'Mon - Sat: 9:00 AM - 7:00 PM',
    currency: 'INR',
    currencySymbol: '₹',
    defaultTaxRate: 18,
    existingUserDiscountPercentage: 48,
    newUserDiscountPercentage: 40,
    categoryDiscounts: {
      Belts: 48,
      Pulleys: 25,
      Bearings: 48,
    },
    showScrapPriceCard: true,
    footerConfigInitialized: true,
    footerContactItems: DEFAULT_FOOTER_CONTACTS,
    footerShowcaseTitle: 'Official Visiting Card:',
    footerImages: DEFAULT_FOOTER_IMAGES,
    footerQuickLinksTitle: 'Quick Links',
    footerQuickLinks: DEFAULT_FOOTER_QUICK_LINKS,
    footerShowCategories: true,
    footerCategoriesTitle: 'Categories',
    footerExtraSections: [],
    footerShowMap: true,
    footerMapTitle: 'Our Location (Google Maps)',
    footerLocationNote:
      'Located at Noorullah Mall, Srivilliputtur. Visitors and industrial client consultations welcome during working hours.',
    footerCopyrightText: '',
    footerDesignerName: 'Anjana Infotech',
    footerDesignerUrl: 'https://anjanainfotech.in/',
    footerDesignerLocation: ', Rajapalayam',
    footerCertificationText: 'ISO 9001:2015 Certified Solutions Provider',
    footerTermsLabel: 'Terms & Policies',
    footerTermsUrl: '/about',
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await contentService.getSettings();
        if (res.success && res.data) {
          const data = res.data;
          const isInit = Boolean(data.footerConfigInitialized);
          setSettings((prev) => ({
            ...prev,
            ...data,
            siteNameFirstPart: data.siteNameFirstPart || 'Balumuni',
            siteNameRemainingPart: data.siteNameRemainingPart || 'and Associates',
            defaultTaxRate: data.defaultTaxRate ?? 18,
            existingUserDiscountPercentage: data.existingUserDiscountPercentage ?? 48,
            newUserDiscountPercentage: data.newUserDiscountPercentage ?? 40,
            categoryDiscounts: data.categoryDiscounts || {
              Belts: 48,
              Pulleys: 25,
              Bearings: 48,
            },
            showScrapPriceCard: data.showScrapPriceCard !== false,
            googleMapsLocation: data.googleMapsLocation || data.address || VISITING_CARD_ADDRESS,
            footerDescription:
              data.footerDescription !== undefined
                ? data.footerDescription
                : prev.footerDescription,
            proprietorName:
              data.proprietorName !== undefined ? data.proprietorName : 'Karthick Kumar K',
            proprietorSubtitle:
              data.proprietorSubtitle !== undefined
                ? data.proprietorSubtitle
                : '(சப்பாணிமுத்து துணை)',
            footerTagLine:
              data.footerTagLine !== undefined
                ? data.footerTagLine
                : 'Industrial Power Transmission & Bearings',
            gstin: data.gstin || '33HONPK5547G2ZK',
            footerContactItems: isInit
              ? data.footerContactItems || []
              : DEFAULT_FOOTER_CONTACTS,
            footerImages: isInit ? data.footerImages || [] : DEFAULT_FOOTER_IMAGES,
            footerQuickLinks: isInit
              ? data.footerQuickLinks || []
              : DEFAULT_FOOTER_QUICK_LINKS,
            footerExtraSections: data.footerExtraSections || [],
            footerShowCategories: data.footerShowCategories !== false,
            footerShowMap: data.footerShowMap !== false,
            footerShowcaseTitle:
              data.footerShowcaseTitle !== undefined
                ? data.footerShowcaseTitle
                : 'Official Visiting Card:',
            footerQuickLinksTitle: data.footerQuickLinksTitle || 'Quick Links',
            footerCategoriesTitle: data.footerCategoriesTitle || 'Categories',
            footerMapTitle: data.footerMapTitle || 'Our Location (Google Maps)',
            footerLocationNote:
              data.footerLocationNote !== undefined
                ? data.footerLocationNote
                : prev.footerLocationNote,
            footerCopyrightText: data.footerCopyrightText || '',
            footerDesignerName:
              data.footerDesignerName !== undefined
                ? data.footerDesignerName
                : 'Anjana Infotech',
            footerDesignerUrl:
              data.footerDesignerUrl !== undefined
                ? data.footerDesignerUrl
                : 'https://anjanainfotech.in/',
            footerDesignerLocation:
              data.footerDesignerLocation !== undefined
                ? data.footerDesignerLocation
                : ', Rajapalayam',
            footerCertificationText:
              data.footerCertificationText !== undefined
                ? data.footerCertificationText
                : 'ISO 9001:2015 Certified Solutions Provider',
            footerTermsLabel:
              data.footerTermsLabel !== undefined
                ? data.footerTermsLabel
                : 'Terms & Policies',
            footerTermsUrl:
              data.footerTermsUrl !== undefined ? data.footerTermsUrl : '/about',
          }));
        }
      } catch (err) {
        console.error('[Settings Error]', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    setUploadingLogo(true);
    try {
      const res = await adminService.uploadImage(formData);
      const newUrl = res.url || res.data?.url;
      if (newUrl) {
        setSettings((prev) => ({ ...prev, logo: newUrl }));
        showToast('Logo uploaded! Click Save All Settings to apply changes.');
      }
    } catch (err) {
      showErrorAlert('Upload Failed', err.response?.data?.message || err.message);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleFooterImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || uploadingFooterImgIdx === null) return;

    const formData = new FormData();
    formData.append('image', file);

    const targetIdx = uploadingFooterImgIdx;
    try {
      const res = await adminService.uploadImage(formData);
      const newUrl = res.url || res.data?.url;
      if (newUrl) {
        setSettings((prev) => {
          const updated = [...(prev.footerImages || [])];
          if (targetIdx === -1) {
            updated.push({
              title: file.name.replace(/\.[^.]+$/, ''),
              url: newUrl,
              alt: file.name,
            });
          } else if (updated[targetIdx]) {
            updated[targetIdx] = { ...updated[targetIdx], url: newUrl };
          }
          return { ...prev, footerImages: updated };
        });
        showToast('Footer image uploaded! Click Save All Settings to publish.');
      }
    } catch (err) {
      showErrorAlert('Upload Failed', err.response?.data?.message || err.message);
    } finally {
      setUploadingFooterImgIdx(null);
      if (footerImgInputRef.current) footerImgInputRef.current.value = '';
    }
  };

  // Contact item helpers (Add / Edit / Delete)
  const addContactItem = () => {
    setSettings((prev) => ({
      ...prev,
      footerContactItems: [
        ...(prev.footerContactItems || []),
        { label: 'New Info:', value: '', type: 'custom' },
      ],
    }));
  };

  const updateContactItem = (idx, field, val) => {
    setSettings((prev) => {
      const next = [...(prev.footerContactItems || [])];
      const updatedItem = { ...next[idx], [field]: val };
      next[idx] = updatedItem;

      // Keep top-level core contact fields synced when matching types are edited
      const patch = { footerContactItems: next };
      if (field === 'value') {
        if (updatedItem.type === 'address') patch.address = val;
        if (updatedItem.type === 'email') patch.contactEmail = val;
        if (updatedItem.type === 'gst') patch.gstin = val.toUpperCase();
        if (updatedItem.type === 'phone') patch.contactPhone = val;
      }
      return { ...prev, ...patch };
    });
  };

  const deleteContactItem = (idx) => {
    setSettings((prev) => ({
      ...prev,
      footerContactItems: (prev.footerContactItems || []).filter((_, i) => i !== idx),
    }));
  };

  // Footer Image helpers (Add / Edit / Delete)
  const addFooterImage = () => {
    setSettings((prev) => ({
      ...prev,
      footerImages: [
        ...(prev.footerImages || []),
        { title: 'New Footer Image', url: '', alt: 'Footer Image' },
      ],
    }));
  };

  const updateFooterImage = (idx, field, val) => {
    setSettings((prev) => {
      const next = [...(prev.footerImages || [])];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, footerImages: next };
    });
  };

  const deleteFooterImage = (idx) => {
    setSettings((prev) => ({
      ...prev,
      footerImages: (prev.footerImages || []).filter((_, i) => i !== idx),
    }));
  };

  // Footer Quick Link helpers (Add / Edit / Delete)
  const addQuickLink = () => {
    setSettings((prev) => ({
      ...prev,
      footerQuickLinks: [
        ...(prev.footerQuickLinks || []),
        { label: 'New Link', url: '/services', isHighlighted: false, iconType: 'default' },
      ],
    }));
  };

  const updateQuickLink = (idx, field, val) => {
    setSettings((prev) => {
      const next = [...(prev.footerQuickLinks || [])];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, footerQuickLinks: next };
    });
  };

  const deleteQuickLink = (idx) => {
    setSettings((prev) => ({
      ...prev,
      footerQuickLinks: (prev.footerQuickLinks || []).filter((_, i) => i !== idx),
    }));
  };

  // Extra Footer Sections helpers (Add / Edit / Delete)
  const addExtraSection = () => {
    setSettings((prev) => ({
      ...prev,
      footerExtraSections: [
        ...(prev.footerExtraSections || []),
        { title: 'New Section', items: [{ label: 'Item 1', url: '' }] },
      ],
    }));
  };

  const updateExtraSectionTitle = (sIdx, title) => {
    setSettings((prev) => {
      const next = [...(prev.footerExtraSections || [])];
      next[sIdx] = { ...next[sIdx], title };
      return { ...prev, footerExtraSections: next };
    });
  };

  const deleteExtraSection = (sIdx) => {
    setSettings((prev) => ({
      ...prev,
      footerExtraSections: (prev.footerExtraSections || []).filter((_, i) => i !== sIdx),
    }));
  };

  const addExtraSectionItem = (sIdx) => {
    setSettings((prev) => {
      const next = [...(prev.footerExtraSections || [])];
      next[sIdx] = {
        ...next[sIdx],
        items: [...(next[sIdx].items || []), { label: 'New Item', url: '' }],
      };
      return { ...prev, footerExtraSections: next };
    });
  };

  const updateExtraSectionItem = (sIdx, iIdx, field, val) => {
    setSettings((prev) => {
      const next = [...(prev.footerExtraSections || [])];
      const items = [...(next[sIdx].items || [])];
      items[iIdx] = { ...items[iIdx], [field]: val };
      next[sIdx] = { ...next[sIdx], items };
      return { ...prev, footerExtraSections: next };
    });
  };

  const deleteExtraSectionItem = (sIdx, iIdx) => {
    setSettings((prev) => {
      const next = [...(prev.footerExtraSections || [])];
      next[sIdx] = {
        ...next[sIdx],
        items: (next[sIdx].items || []).filter((_, i) => i !== iIdx),
      };
      return { ...prev, footerExtraSections: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fullSiteName = `${settings.siteNameFirstPart || ''} ${settings.siteNameRemainingPart || ''}`.trim();
      const updatedPayload = {
        ...settings,
        siteName: fullSiteName || settings.siteName,
        footerConfigInitialized: true,
      };

      await adminService.updateSettings(updatedPayload);
      showSuccessAlert(
        'Settings Saved!',
        'Homepage banner card toggle, navigation bar branding, and all footer content have been updated.'
      );
      refreshSiteData();
    } catch (err) {
      showErrorAlert('Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const mapQuery = settings.googleMapsLocation || settings.address || VISITING_CARD_ADDRESS;
  const previewMapSrc =
    settings.googleMapsEmbedUrl ||
    `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hidden input for footer image file uploads */}
      <input
        type="file"
        ref={footerImgInputRef}
        onChange={handleFooterImageUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-navy flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary" />
          <span>Platform Global Branding, Homepage &amp; Footer Content Manager</span>
        </h2>
        <p className="text-xs text-secondaryText mt-1">
          Control the Homepage Hero right-side Scrap Rate Card visibility, Navigation Bar branding, and add, edit, or delete every part of the Footer dynamically.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6 text-xs text-darkText">
        {/* 0. Homepage Hero Right-Side Scrap Rate Card Toggle */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="border-b pb-3 flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
              <Layout className="w-4 h-4 text-primary" />
              <span>Homepage Hero Banner — Right-Side Scrap Rate Card</span>
            </h3>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                settings.showScrapPriceCard
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {settings.showScrapPriceCard ? 'Enabled on Homepage' : 'Disabled on Homepage'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="space-y-1">
              <p className="font-bold text-slate-900 text-xs sm:text-sm">
                Show "Today's Scrap Rate Card" on the Right Side of Home Banner
              </p>
              <p className="text-[11px] text-slate-600">
                {settings.showScrapPriceCard
                  ? 'Enabled: The Scrap Rate Card appears on the right side and the Next Slide arrow sits on the left side of the card.'
                  : 'Disabled: The Scrap Rate Card is hidden, all banner text content is centered in the middle, and the Next Slide arrow stays on the right edge.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  showScrapPriceCard: !prev.showScrapPriceCard,
                }))
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs shadow-sm transition-all cursor-pointer shrink-0 ${
                settings.showScrapPriceCard
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-700 hover:bg-slate-800 text-white'
              }`}
            >
              {settings.showScrapPriceCard ? (
                <>
                  <ToggleRight className="w-5 h-5" />
                  <span>Enabled (Click to Disable)</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-5 h-5" />
                  <span>Disabled (Click to Enable)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 1. Navigation Bar & Brand Lockup */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-5">
          <div className="border-b pb-3 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4 text-primary" />
              <span>1. Navigation Bar Logo &amp; Branding</span>
            </h3>
            <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
              Header &amp; Footer Brand
            </span>
          </div>

          {/* Logo Upload Section */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <label className="font-bold text-slate-800 block">
              Website Logo (Navigation Bar &amp; Footer)
            </label>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border border-slate-300 p-2 flex items-center justify-center shadow-xs shrink-0">
                <img
                  src={getAssetUrl(settings.logo) || settings.logo}
                  alt="Logo Preview"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.target.src = '/bm-logo.png';
                  }}
                />
              </div>

              <div className="flex-1 w-full space-y-2">
                <input
                  type="text"
                  value={settings.logo}
                  onChange={(e) => setSettings({ ...settings, logo: e.target.value })}
                  placeholder="Paste Logo Image URL or Upload New..."
                  className="w-full px-3 py-2 border rounded-xl bg-white text-xs font-mono"
                />

                <input
                  type="file"
                  ref={logoInputRef}
                  onChange={handleLogoUpload}
                  accept="image/*"
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => logoInputRef.current?.click()}
                    isLoading={uploadingLogo}
                  >
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    <span>Upload New Logo File</span>
                  </Button>
                  <span className="text-[10px] text-slate-500">
                    Recommended: Transparent PNG or SVG
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Company Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-amber-700">Company Name (First Part) *</label>
              <input
                type="text"
                required
                value={settings.siteNameFirstPart}
                onChange={(e) =>
                  setSettings({ ...settings, siteNameFirstPart: e.target.value })
                }
                placeholder="e.g. Balumuni"
                className="w-full px-3.5 py-2.5 border border-amber-300 bg-amber-50/40 font-black rounded-xl text-amber-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-900">Company Name (Remaining Part) *</label>
              <input
                type="text"
                required
                value={settings.siteNameRemainingPart}
                onChange={(e) =>
                  setSettings({ ...settings, siteNameRemainingPart: e.target.value })
                }
                placeholder="e.g. and Associates"
                className="w-full px-3.5 py-2.5 border border-slate-300 bg-slate-50 font-black rounded-xl text-slate-950"
              />
            </div>
          </div>
        </div>

        {/* 2. Dynamic Footer Content Manager (Add / Edit / Delete Everything) */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
          <div className="border-b pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                <span>2. Footer Content Manager (Add / Edit / Delete)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Add, edit, or delete all footer text, contact rows, visiting card / showcase images, quick links, extra sections, map note, and bottom credits.
              </p>
            </div>
          </div>

          {/* Brand Tagline, Proprietor & Description */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Footer Brand Tagline</label>
              <input
                type="text"
                value={settings.footerTagLine}
                onChange={(e) => setSettings({ ...settings, footerTagLine: e.target.value })}
                placeholder="Leave blank to hide"
                className="w-full px-3 py-2 border rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Proprietor Name</label>
              <input
                type="text"
                value={settings.proprietorName}
                onChange={(e) => setSettings({ ...settings, proprietorName: e.target.value })}
                placeholder="Leave blank to hide"
                className="w-full px-3 py-2 border rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Proprietor Subtitle</label>
              <input
                type="text"
                value={settings.proprietorSubtitle}
                onChange={(e) => setSettings({ ...settings, proprietorSubtitle: e.target.value })}
                placeholder="Leave blank to hide"
                className="w-full px-3 py-2 border rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Footer About Description</label>
            <textarea
              rows={2}
              value={settings.footerDescription}
              onChange={(e) => setSettings({ ...settings, footerDescription: e.target.value })}
              className="w-full px-3.5 py-2 border rounded-xl"
              placeholder="Leave blank to hide description..."
            />
          </div>

          {/* Core Contact Fields (used in Navbar, Invoices & Map) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-blue-50/50 border border-blue-100">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Primary Email (Navbar &amp; System)</label>
              <input
                type="email"
                required
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Primary Phone (Navbar &amp; System)</label>
              <input
                type="text"
                required
                value={settings.contactPhone}
                onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Official GSTIN</label>
              <input
                type="text"
                value={settings.gstin}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border rounded-xl font-mono uppercase font-bold bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Primary Address</label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl bg-white"
              />
            </div>
          </div>

          {/* 2A. Dynamic Footer Contact Rows (Add / Edit / Delete) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-xs text-navy uppercase tracking-wider">
                  Footer Contact Rows ({(settings.footerContactItems || []).length})
                </h4>
                <p className="text-[10px] text-slate-500">
                  Add, edit, or delete any contact item displayed in the left column of the footer.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addContactItem}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Add Contact Item</span>
              </Button>
            </div>

            <div className="space-y-2">
              {(settings.footerContactItems || []).map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200"
                >
                  <select
                    value={item.type || 'custom'}
                    onChange={(e) => updateContactItem(idx, 'type', e.target.value)}
                    className="sm:col-span-2 px-2.5 py-2 border rounded-lg text-xs font-semibold bg-slate-50"
                  >
                    <option value="address">Address</option>
                    <option value="email">Email</option>
                    <option value="gst">GST</option>
                    <option value="phone">Phone</option>
                    <option value="custom">Custom</option>
                  </select>
                  <input
                    type="text"
                    value={item.label || ''}
                    onChange={(e) => updateContactItem(idx, 'label', e.target.value)}
                    placeholder="Label (e.g. Address:)"
                    className="sm:col-span-3 px-2.5 py-2 border rounded-lg text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={item.value || ''}
                    onChange={(e) => updateContactItem(idx, 'value', e.target.value)}
                    placeholder="Value..."
                    className="sm:col-span-6 px-2.5 py-2 border rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => deleteContactItem(idx)}
                    className="sm:col-span-1 p-2 text-rose-600 hover:bg-rose-50 rounded-lg flex items-center justify-center cursor-pointer"
                    title="Delete Contact Row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(settings.footerContactItems || []).length === 0 && (
                <p className="text-[11px] text-slate-400 italic py-2 text-center">
                  No footer contact items. Click "Add Contact Item" to add one.
                </p>
              )}
            </div>
          </div>

          {/* 2B. Dynamic Footer Images / Visiting Card Gallery (Add / Edit / Delete) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-xs text-navy uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-primary" />
                  <span>Footer Visiting Card &amp; Showcase Images ({(settings.footerImages || []).length})</span>
                </h4>
                <p className="text-[10px] text-slate-500">
                  Add, replace, edit titles, or delete images shown under the footer contact section.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addFooterImage}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Add Image</span>
              </Button>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 text-[11px]">Gallery Section Heading</label>
              <input
                type="text"
                value={settings.footerShowcaseTitle}
                onChange={(e) => setSettings({ ...settings, footerShowcaseTitle: e.target.value })}
                placeholder="e.g. Official Visiting Card: (leave blank to hide)"
                className="w-full sm:w-80 px-3 py-1.5 border rounded-xl bg-white text-xs"
              />
            </div>

            <div className="space-y-2.5">
              {(settings.footerImages || []).map((img, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3 rounded-xl border border-slate-200"
                >
                  <div className="w-20 h-14 rounded-lg bg-slate-100 border border-slate-200 p-1 flex items-center justify-center shrink-0">
                    {img.url ? (
                      <img
                        src={getAssetUrl(img.url) || img.url}
                        alt={img.title || 'Preview'}
                        className="w-full h-full object-contain rounded"
                      />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                    <input
                      type="text"
                      value={img.title || ''}
                      onChange={(e) => updateFooterImage(idx, 'title', e.target.value)}
                      placeholder="Image Title"
                      className="px-2.5 py-1.5 border rounded-lg text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={img.url || ''}
                      onChange={(e) => updateFooterImage(idx, 'url', e.target.value)}
                      placeholder="Image URL or /path.png"
                      className="px-2.5 py-1.5 border rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setUploadingFooterImgIdx(idx);
                        footerImgInputRef.current?.click();
                      }}
                    >
                      <Upload className="w-3.5 h-3.5 mr-1" />
                      <span>Upload</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteFooterImage(idx)}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Delete Image"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {(settings.footerImages || []).length === 0 && (
                <p className="text-[11px] text-slate-400 italic py-2 text-center">
                  No footer showcase images. Click "Add Image" to attach one.
                </p>
              )}
            </div>
          </div>

          {/* 2C. Dynamic Footer Quick Links (Add / Edit / Delete) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-xs text-navy uppercase tracking-wider flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-primary" />
                  <span>Footer Quick Links ({(settings.footerQuickLinks || []).length})</span>
                </h4>
                <p className="text-[10px] text-slate-500">
                  Add, edit, highlight, or delete links in the Quick Links column.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addQuickLink}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Add Link</span>
              </Button>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 text-[11px]">Quick Links Column Heading</label>
              <input
                type="text"
                value={settings.footerQuickLinksTitle}
                onChange={(e) => setSettings({ ...settings, footerQuickLinksTitle: e.target.value })}
                className="w-full sm:w-80 px-3 py-1.5 border rounded-xl bg-white text-xs"
              />
            </div>

            <div className="space-y-2">
              {(settings.footerQuickLinks || []).map((link, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200"
                >
                  <input
                    type="text"
                    value={link.label || ''}
                    onChange={(e) => updateQuickLink(idx, 'label', e.target.value)}
                    placeholder="Link Label"
                    className="sm:col-span-4 px-2.5 py-1.5 border rounded-lg text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={link.url || ''}
                    onChange={(e) => updateQuickLink(idx, 'url', e.target.value)}
                    placeholder="/path or https://..."
                    className="sm:col-span-4 px-2.5 py-1.5 border rounded-lg text-xs font-mono"
                  />
                  <select
                    value={link.iconType || 'default'}
                    onChange={(e) => updateQuickLink(idx, 'iconType', e.target.value)}
                    className="sm:col-span-2 px-2 py-1.5 border rounded-lg text-xs bg-slate-50"
                  >
                    <option value="default">No Icon</option>
                    <option value="travel">Travel Icon</option>
                    <option value="insurance">Insurance Icon</option>
                  </select>
                  <label className="sm:col-span-1 flex items-center justify-center gap-1 text-[10px] font-bold text-amber-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(link.isHighlighted)}
                      onChange={(e) => updateQuickLink(idx, 'isHighlighted', e.target.checked)}
                    />
                    <span>Gold</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => deleteQuickLink(idx)}
                    className="sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg flex items-center justify-center cursor-pointer"
                    title="Delete Link"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 2D. Categories Column & Extra Custom Footer Sections (Add / Edit / Delete) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3 flex-wrap">
                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.footerShowCategories !== false}
                    onChange={(e) =>
                      setSettings({ ...settings, footerShowCategories: e.target.checked })
                    }
                  />
                  <span>Show Dynamic Categories Column</span>
                </label>
                <input
                  type="text"
                  value={settings.footerCategoriesTitle}
                  onChange={(e) =>
                    setSettings({ ...settings, footerCategoriesTitle: e.target.value })
                  }
                  placeholder="Categories Title"
                  className="px-3 py-1.5 border rounded-xl bg-white text-xs w-48"
                />
              </div>

              <Button type="button" variant="outline" size="sm" onClick={addExtraSection}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Add Custom Footer Section</span>
              </Button>
            </div>

            {(settings.footerExtraSections || []).map((sec, sIdx) => (
              <div key={sIdx} className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={sec.title || ''}
                    onChange={(e) => updateExtraSectionTitle(sIdx, e.target.value)}
                    placeholder="Section Heading"
                    className="px-3 py-1.5 border rounded-lg text-xs font-black text-navy flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addExtraSectionItem(sIdx)}
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    <span>Add Item</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => deleteExtraSection(sIdx)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    title="Delete Section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5 pl-2">
                  {(sec.items || []).map((item, iIdx) => (
                    <div key={iIdx} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                      <input
                        type="text"
                        value={item.label || ''}
                        onChange={(e) =>
                          updateExtraSectionItem(sIdx, iIdx, 'label', e.target.value)
                        }
                        placeholder="Item Text / Label"
                        className="sm:col-span-5 px-2.5 py-1.5 border rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={item.url || ''}
                        onChange={(e) =>
                          updateExtraSectionItem(sIdx, iIdx, 'url', e.target.value)
                        }
                        placeholder="Optional URL (/path or https://...)"
                        className="sm:col-span-5 px-2.5 py-1.5 border rounded-lg text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => deleteExtraSectionItem(sIdx, iIdx)}
                        className="sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg flex items-center justify-center cursor-pointer"
                        title="Delete Item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 2E. Bottom Footer Copyright, Designer Credit & Legal */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <h4 className="font-black text-xs text-navy uppercase tracking-wider">
              Bottom Footer Bar (Copyright, Designer &amp; Policies)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 text-[11px]">
                  Custom Copyright Text (Leave blank for automatic year + site name)
                </label>
                <input
                  type="text"
                  value={settings.footerCopyrightText}
                  onChange={(e) =>
                    setSettings({ ...settings, footerCopyrightText: e.target.value })
                  }
                  placeholder="e.g. © 2026 Balumuni and Associates. All rights reserved."
                  className="w-full px-3 py-1.5 border rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 text-[11px]">
                  Certification Badge Text (Leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settings.footerCertificationText}
                  onChange={(e) =>
                    setSettings({ ...settings, footerCertificationText: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 text-[11px]">
                  Designer Credit Name (Leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settings.footerDesignerName}
                  onChange={(e) =>
                    setSettings({ ...settings, footerDesignerName: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 text-[11px]">Designer Website URL</label>
                <input
                  type="text"
                  value={settings.footerDesignerUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, footerDesignerUrl: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border rounded-xl bg-white font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 text-[11px]">Designer Location Suffix</label>
                <input
                  type="text"
                  value={settings.footerDesignerLocation}
                  onChange={(e) =>
                    setSettings({ ...settings, footerDesignerLocation: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border rounded-xl bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Terms Link Label</label>
                  <input
                    type="text"
                    value={settings.footerTermsLabel}
                    onChange={(e) =>
                      setSettings({ ...settings, footerTermsLabel: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Terms Link URL</label>
                  <input
                    type="text"
                    value={settings.footerTermsUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, footerTermsUrl: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border rounded-xl bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Company Location & Google Maps Integration */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-5">
          <div className="border-b pb-3 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-500" />
              <span>3. Footer Google Maps Location &amp; Note</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.footerShowMap !== false}
                onChange={(e) =>
                  setSettings({ ...settings, footerShowMap: e.target.checked })
                }
              />
              <span>Show Map in Footer</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Map Section Heading</label>
              <input
                type="text"
                value={settings.footerMapTitle}
                onChange={(e) => setSettings({ ...settings, footerMapTitle: e.target.value })}
                className="w-full px-3.5 py-2 border rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-800">
                Google Maps Search Location / Address Landmark *
              </label>
              <input
                type="text"
                required
                value={settings.googleMapsLocation}
                onChange={(e) =>
                  setSettings({ ...settings, googleMapsLocation: e.target.value })
                }
                placeholder={VISITING_CARD_ADDRESS}
                className="w-full px-3.5 py-2 border rounded-xl text-xs font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">
                Custom Google Maps Embed URL (Optional Override)
              </label>
              <input
                type="text"
                value={settings.googleMapsEmbedUrl}
                onChange={(e) =>
                  setSettings({ ...settings, googleMapsEmbedUrl: e.target.value })
                }
                placeholder="Leave blank to use automatic search location embed"
                className="w-full px-3.5 py-2 border rounded-xl text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-800">
                Footer Location Note (Below Map — Leave blank to hide)
              </label>
              <input
                type="text"
                value={settings.footerLocationNote}
                onChange={(e) =>
                  setSettings({ ...settings, footerLocationNote: e.target.value })
                }
                className="w-full px-3.5 py-2 border rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Live Google Maps Preview */}
          <div className="space-y-2 pt-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-primary" />
              <span>Live Footer Google Map Preview:</span>
            </span>

            <div className="w-full h-44 rounded-2xl overflow-hidden border border-slate-300 shadow-sm bg-slate-900 relative">
              <iframe
                title="Google Map Preview"
                src={previewMapSrc}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                className="w-full h-full"
              />
            </div>
          </div>
        </div>

        {/* 4. Tax Assignment & Customer Wholesale Discount Policy */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
          <div className="border-b pb-3 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <span>4. Tax Assignment &amp; Customer Discount Policy</span>
            </h3>
            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Live Price Subtraction
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <label className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-slate-600" />
                <span>Tax Assignment (% GST Rate) *</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  required
                  value={settings.defaultTaxRate}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultTaxRate: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3.5 py-2.5 pr-8 border border-slate-300 rounded-xl text-sm font-bold bg-white focus:ring-2 focus:ring-primary"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400">%</span>
              </div>
            </div>

            <div className="space-y-1.5 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <label className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-emerald-600" />
                <span>Existing User Discount (%) *</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  required
                  value={settings.existingUserDiscountPercentage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      existingUserDiscountPercentage: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3.5 py-2.5 pr-8 border border-emerald-300 rounded-xl text-sm font-bold bg-white focus:ring-2 focus:ring-emerald-500 text-emerald-900"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-emerald-600">%</span>
              </div>
            </div>

            <div className="space-y-1.5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <label className="font-bold text-xs text-amber-950 flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-amber-600" />
                <span>New User Discount (%) *</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  required
                  value={settings.newUserDiscountPercentage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      newUserDiscountPercentage: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3.5 py-2.5 pr-8 border border-amber-300 rounded-xl text-sm font-bold bg-white focus:ring-2 focus:ring-amber-500 text-amber-900"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-amber-600">%</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h4 className="font-bold text-xs text-navy uppercase tracking-wider flex items-center gap-1.5">
              <Percent className="w-3.5 h-3.5 text-primary" />
              <span>Product Category Wholesale Discount Matrix</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-black text-xs text-slate-800 block">Belt Category Discount</span>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={settings.categoryDiscounts?.Belts ?? 48}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setSettings((prev) => ({
                        ...prev,
                        categoryDiscounts: {
                          ...(prev.categoryDiscounts || {}),
                          Belts: val,
                          'Power Transmission Belts': val,
                        },
                      }));
                    }}
                    className="w-full px-3 py-1.5 pr-8 border border-slate-300 rounded-lg text-sm font-bold bg-white text-navy"
                  />
                  <span className="absolute right-3 top-1.5 text-xs font-bold text-slate-400">%</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-black text-xs text-slate-800 block">Pulley Category Discount</span>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={settings.categoryDiscounts?.Pulleys ?? 25}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setSettings((prev) => ({
                        ...prev,
                        categoryDiscounts: {
                          ...(prev.categoryDiscounts || {}),
                          Pulleys: val,
                          'Bush Pulleys & Taper Bushes': val,
                        },
                      }));
                    }}
                    className="w-full px-3 py-1.5 pr-8 border border-slate-300 rounded-lg text-sm font-bold bg-white text-navy"
                  />
                  <span className="absolute right-3 top-1.5 text-xs font-bold text-slate-400">%</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-black text-xs text-slate-800 block">Bearing Category Discount</span>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={settings.categoryDiscounts?.Bearings ?? 48}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setSettings((prev) => ({
                        ...prev,
                        categoryDiscounts: {
                          ...(prev.categoryDiscounts || {}),
                          Bearings: val,
                          'Industrial Bearings': val,
                        },
                      }));
                    }}
                    className="w-full px-3 py-1.5 pr-8 border border-slate-300 rounded-lg text-sm font-bold bg-white text-navy"
                  />
                  <span className="absolute right-3 top-1.5 text-xs font-bold text-slate-400">%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h4 className="font-bold text-xs text-navy uppercase tracking-wider flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-primary" />
              <span>14 Authorized Industrial Makes &amp; Brands Discount Configuration</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 pt-1">
              {FOURTEEN_BRANDS.map((brandName) => {
                const currentDisc =
                  settings.brandDiscounts?.[brandName] ??
                  (brandName === 'SKF' ? 10 : brandName === 'JK Fenner' ? 25 : 48);
                return (
                  <div
                    key={brandName}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <span className="block font-black text-xs text-slate-800 truncate" title={brandName}>
                      {brandName}
                    </span>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={currentDisc}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setSettings((prev) => ({
                            ...prev,
                            brandDiscounts: {
                              ...(prev.brandDiscounts || {}),
                              [brandName]: val,
                            },
                          }));
                        }}
                        className="w-full px-2 py-1 pr-6 border border-slate-300 rounded-lg text-xs font-bold bg-white text-navy"
                      />
                      <span className="absolute right-2 top-1 text-[11px] font-bold text-slate-400">%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="pt-2 flex justify-end sticky bottom-4 z-20">
          <Button type="submit" variant="primary" size="lg" isLoading={saving} className="font-extrabold px-8 shadow-xl">
            <Save className="w-4 h-4 mr-2" />
            <span>Save All Settings Dynamically</span>
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AdminSettingsPage;
