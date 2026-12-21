import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  User,
  LogOut,
  ShieldAlert,
  Calendar,
  Phone,
  Mail,
  FileSpreadsheet,
  LayoutDashboard,
  Ticket,
  TrainFront,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCart } from '../../context/CartContext';
import { getAssetUrl } from '../../services/api';

const CATALOG_DROPDOWN_ITEMS = [
  {
    id: 'belt',
    label: 'Belt',
    to: '/services?brand=JK%20Fenner',
  },
  {
    id: 'chains',
    label: 'Chains',
    to: '/services?brand=Diamond',
  },
  {
    id: 'bearings',
    label: 'Bearings',
    choices: [
      { label: 'NBC', to: '/services?brand=NBC' },
      { label: 'SKF', to: '/services?brand=SKF' },
      { label: 'FAG', to: '/services?brand=FAG' },
      { label: 'Timken', to: '/services?brand=Timken' },
      { label: 'NTN', to: '/services?brand=NTN' },
    ],
  },
  {
    id: 'motors',
    label: 'Motors',
    choices: [
      { label: 'Siemens', to: '/services?brand=Siemens' },
      { label: 'Crompton', to: '/services?brand=Crompton' },
      { label: 'ABB', to: '/services?brand=ABB' },
      { label: 'BBL (Bharat Bijlee)', to: '/services?brand=Bharat%20Bijlee' },
    ],
  },
  {
    id: 'gearbox',
    label: 'Gearbox',
    choices: [
      { label: 'Santhi Gears', to: '/brands/santhi-gears' },
      { label: 'Vignesh Gears', to: '/brands/vignesh-gears' },
    ],
  },
];

export const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { settings } = useSite();
  const { openCart, totalItemCount } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [openCatalogGroups, setOpenCatalogGroups] = useState([]);
  const [mobileCatalogGroup, setMobileCatalogGroup] = useState(null);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const categoryDropdownRef = useRef(null);
  const userDropdownRef = useRef(null);
  const dropdownCloseTimerRef = useRef(null);
  const lastHoverOpenRef = useRef({ id: null, time: 0 });

  const clearDropdownCloseTimer = () => {
    if (dropdownCloseTimerRef.current) {
      clearTimeout(dropdownCloseTimerRef.current);
      dropdownCloseTimerRef.current = null;
    }
  };

  const closeCategoryDropdown = () => {
    clearDropdownCloseTimer();
    setIsCategoryDropdownOpen(false);
    setOpenCatalogGroups([]);
  };

  const handleCategoryMouseEnter = () => {
    clearDropdownCloseTimer();
    setIsCategoryDropdownOpen(true);
  };

  const handleCategoryMouseLeave = () => {
    clearDropdownCloseTimer();
    dropdownCloseTimerRef.current = setTimeout(() => {
      setIsCategoryDropdownOpen(false);
      setOpenCatalogGroups([]);
    }, 180);
  };

  const handleCatalogGroupHover = (groupId) => {
    setOpenCatalogGroups((prev) => {
      if (prev.includes(groupId)) return prev;
      lastHoverOpenRef.current = { id: groupId, time: Date.now() };
      return [...prev, groupId];
    });
  };

  const handleCatalogGroupClick = (groupId) => {
    if (
      lastHoverOpenRef.current.id === groupId &&
      Date.now() - lastHoverOpenRef.current.time < 350
    ) {
      lastHoverOpenRef.current = { id: null, time: 0 };
      return;
    }
    setOpenCatalogGroups((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    );
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearDropdownCloseTimer();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        closeCategoryDropdown();
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target)) {
        setIsUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setIsUserDropdownOpen(false);
    setIsMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `px-2.5 lg:px-3.5 py-2 rounded-xl text-xs lg:text-sm xl:text-[15px] font-extrabold tracking-tight transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
      isActive
        ? 'text-primary bg-blue-100/80 font-black shadow-sm ring-1 ring-primary/20'
        : 'text-slate-700 hover:text-primary hover:bg-white'
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
      isActive ? 'bg-blue-50 text-primary font-bold' : 'text-slate-800 hover:bg-slate-50'
    }`;

  const companyName = settings?.siteName || 'BALUMUNI AND ASSOCIATES';
  const contactPhone = settings?.contactPhone || '+91 74184 23238';
  const contactEmail = settings?.contactEmail || 'balumuniandassociates@gmail.com';
  const gstin = settings?.gstin || '33HONPK5547G2ZK';

  return (
    <>
      {/* 1. Top Brand & Info Bar (Logo + Company Name on Left; Phone + GSTIN with Email below GST on Right) */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 text-white hidden md:flex items-center border-b border-blue-600/40 select-none print:hidden">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 lg:py-3 flex items-center justify-between gap-4">
          {/* Left: Logo & Company Name moved up */}
          <Link
            to="/"
            onClick={() => {
              setIsMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-3 group shrink-0 cursor-pointer"
            title="Go to Home Page"
          >
            <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-white border border-white/30 p-1 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0">
              <img
                src={getAssetUrl(settings?.logo || '/bm-logo.png') || '/bm-logo.png'}
                alt={`${companyName} Logo`}
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = '/bm-logo.png';
                }}
              />
            </div>
            <div className="flex flex-col">
              <span className="font-sans text-amber-300 group-hover:text-yellow-200 text-base md:text-lg lg:text-xl font-black tracking-wide leading-tight transition-colors uppercase whitespace-nowrap drop-shadow-xs">
                {companyName}
              </span>
              <span className="text-[10px] lg:text-[11px] text-blue-100 font-semibold tracking-wider uppercase hidden lg:block">
                {settings?.footerTagLine || 'Industrial Power Transmission & Bearings'}
              </span>
            </div>
          </Link>

          {/* Right: Phone + GSTIN & Email stacked directly below GST */}
          <div className="flex items-center gap-4 lg:gap-5 shrink-0">
            <a
              href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`}
              className="inline-flex items-center gap-2 text-amber-300 hover:text-yellow-200 text-sm lg:text-base font-black font-mono tracking-wide transition-colors whitespace-nowrap"
              title="Official Sales Hotline"
            >
              <Phone className="w-4 h-4 lg:w-5 lg:h-5 text-amber-300 shrink-0" />
              <span>{contactPhone}</span>
            </a>

            <span className="text-blue-400/70 font-normal">|</span>

            <div className="flex flex-col items-end leading-tight gap-0.5">
              <span className="inline-flex items-center gap-1.5 text-amber-300 text-xs lg:text-sm font-black font-mono tracking-wide whitespace-nowrap">
                <span>GSTIN:</span>
                <span>{gstin}</span>
              </span>
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-1.5 text-white hover:text-amber-200 transition-colors whitespace-nowrap text-xs lg:text-[13px] font-semibold"
                title="Official Business Email"
              >
                <Mail className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{contactEmail}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sticky Navigation Bar (Lower Nav Bar with Links + Cart + Login; Mobile Compact Bar on < md) */}
      <header
        className={`sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b transition-all duration-200 select-none print:hidden ${
          isScrolled ? 'shadow-md border-slate-300' : 'shadow-sm border-slate-200'
        }`}
      >
        {/* Mobile Header Row (< md only) */}
        <div className="md:hidden w-full max-w-[1440px] mx-auto px-3 h-16 flex items-center justify-between gap-2">
          <Link
            to="/"
            onClick={() => {
              setIsMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 shrink-0 cursor-pointer min-w-0"
            title="Go to Home Page"
          >
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center shadow-sm shrink-0">
              <img
                src={getAssetUrl(settings?.logo || '/bm-logo.png') || '/bm-logo.png'}
                alt={`${companyName} Logo`}
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = '/bm-logo.png';
                }}
              />
            </div>
            <span className="font-sans text-[#0F3D68] text-[11px] sm:text-sm font-black tracking-wide leading-tight uppercase truncate">
              {companyName}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openCart}
              className="relative p-2 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 cursor-pointer shrink-0"
              title="View Quotation Cart"
              aria-label="View Quotation Cart"
            >
              <ShoppingBag className="w-4 h-4 text-primary" />
              {totalItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-amber-400 text-slate-950 font-black text-[9px] min-w-3.5 h-3.5 px-0.5 rounded-full flex items-center justify-center shadow-sm">
                  {totalItemCount}
                </span>
              )}
            </button>

            {isAuthenticated ? (
              <Link
                to={isAdmin ? '/admin' : '/customer'}
                className="flex items-center gap-1.5 p-1 px-2 rounded-full border border-blue-200 bg-blue-50 shrink-0 text-xs font-bold text-blue-900"
                title="My Dashboard"
              >
                <div className="w-6 h-6 rounded-full bg-blue-100 text-primary border border-blue-200 flex items-center justify-center font-bold shrink-0">
                  <User className="w-3.5 h-3.5" />
                </div>
                <span className="hidden sm:inline font-bold">{isAdmin ? 'Admin' : 'Dashboard'}</span>
              </Link>
            ) : (
              <Link to="/login" className="shrink-0 whitespace-nowrap">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-500 shadow-sm cursor-pointer active:scale-95 transition-all"
                  title="Sign In"
                >
                  <User className="w-3 h-3 text-slate-950 shrink-0" />
                  <span>{t('nav_login') || 'Login'}</span>
                </button>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="p-1.5 sm:p-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Lower Navigation Bar (md+) with Links + Cart + Login */}
        <div className="hidden md:block bg-slate-50/95">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-2 lg:gap-4 py-2.5 lg:py-3 min-h-[62px] lg:min-h-[68px]">
              {/* Navigation Links */}
              <nav
                aria-label="Main navigation"
                className="flex items-center flex-wrap gap-1 lg:gap-2 xl:gap-3"
              >
                <NavLink to="/" end className={navLinkClass}>
                  <span>{t('nav_home') || 'Home'}</span>
                </NavLink>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    closeCategoryDropdown();
                    const footerEl = document.getElementById('footer') || document.querySelector('footer');
                    if (footerEl) footerEl.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={navLinkClass({ isActive: false })}
                >
                  <span>{t('nav_about') || 'About Us'}</span>
                </button>

                {/* Products Catalog with 5-Category Brand Dropdown */}
                <div
                  ref={categoryDropdownRef}
                  className="relative shrink-0 whitespace-nowrap"
                  onMouseEnter={handleCategoryMouseEnter}
                  onMouseLeave={handleCategoryMouseLeave}
                >
                  <div className="flex items-center">
                    <NavLink to="/services" className={navLinkClass}>
                      <span>{t('nav_products') || 'Products Catalog'}</span>
                    </NavLink>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        clearDropdownCloseTimer();
                        setIsCategoryDropdownOpen((prev) => {
                          if (prev) setOpenCatalogGroups([]);
                          return !prev;
                        });
                      }}
                      className="p-1 text-slate-500 hover:text-primary rounded-lg ml-0.5 cursor-pointer"
                      aria-expanded={isCategoryDropdownOpen}
                      aria-label="Toggle product categories"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isCategoryDropdownOpen ? 'rotate-180 text-primary' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {isCategoryDropdownOpen && (
                    <div
                      className="absolute top-full left-0 pt-1.5 w-64 z-50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 animate-fadeIn whitespace-normal max-h-[min(70vh,calc(100vh-10rem))] overflow-y-auto overscroll-contain">
                        <div className="space-y-1">
                          {CATALOG_DROPDOWN_ITEMS.map((item) => {
                            if (item.to) {
                              return (
                                <Link
                                  key={item.id}
                                  to={item.to}
                                  onClick={closeCategoryDropdown}
                                  className="flex items-center justify-between w-full px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:text-primary hover:bg-blue-50 rounded-xl transition-colors"
                                >
                                  <span className="flex items-center gap-2.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                                    <span>{item.label}</span>
                                  </span>
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                </Link>
                              );
                            }

                            const isGroupOpen = openCatalogGroups.includes(item.id);
                            return (
                              <div
                                key={item.id}
                                onMouseEnter={() => handleCatalogGroupHover(item.id)}
                                className="rounded-xl overflow-hidden"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCatalogGroupClick(item.id)}
                                  className={`flex items-center justify-between w-full px-3.5 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                                    isGroupOpen
                                      ? 'bg-blue-50 text-primary'
                                      : 'text-slate-800 hover:text-primary hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="flex items-center gap-2.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                                    <span>{item.label}</span>
                                  </span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                      isGroupOpen ? 'rotate-180 text-primary' : 'text-slate-400'
                                    }`}
                                  />
                                </button>

                                {isGroupOpen && (
                                  <div className="mt-1 mb-1.5 ml-4 pl-3 border-l-2 border-blue-200 space-y-0.5">
                                    {item.choices.map((choice) => (
                                      <Link
                                        key={choice.label}
                                        to={choice.to}
                                        onClick={closeCategoryDropdown}
                                        className="block px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-primary hover:bg-blue-50/70 rounded-lg transition-colors"
                                      >
                                        {choice.label}
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <NavLink to="/mrp-pricing" className={navLinkClass}>
                  <span>{t('nav_mrp_discounts') || 'MRP Discounts'}</span>
                </NavLink>

                <NavLink to="/rfq" className={navLinkClass}>
                  <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('nav_rfq') || 'Request RFQ'}</span>
                </NavLink>

                <NavLink to="/ticket-booking" className={navLinkClass}>
                  <TrainFront className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Travel Desk</span>
                </NavLink>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    closeCategoryDropdown();
                    const footerEl = document.getElementById('footer') || document.querySelector('footer');
                    if (footerEl) footerEl.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={navLinkClass({ isActive: false })}
                >
                  <span>{t('nav_contact') || 'Contact'}</span>
                </button>
              </nav>

              {/* Moved Cart & Login Actions into the Lower Nav Bar (Sign Up removed) */}
              <div className="flex items-center gap-2 lg:gap-2.5 shrink-0 whitespace-nowrap">
                <button
                  type="button"
                  onClick={openCart}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs lg:text-sm font-extrabold bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 shadow-sm transition-all cursor-pointer select-none shrink-0"
                  title="View Quotation Cart"
                >
                  <ShoppingBag className="w-4 h-4 text-primary shrink-0" />
                  <span>Cart</span>
                  {totalItemCount > 0 && (
                    <span className="bg-amber-400 text-slate-950 font-black text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center shadow-sm">
                      {totalItemCount}
                    </span>
                  )}
                </button>

                {isAuthenticated ? (
                  <div ref={userDropdownRef} className="relative shrink-0 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setIsUserDropdownOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 p-1 pl-2.5 rounded-full border border-slate-200 hover:border-slate-300 transition-colors bg-white whitespace-nowrap cursor-pointer shadow-sm"
                    >
                      <span className="text-xs font-bold text-slate-800 max-w-[110px] lg:max-w-[150px] truncate whitespace-nowrap">
                        {user?.name || 'My Account'}
                      </span>
                      <div className="w-7 h-7 rounded-full bg-blue-100 text-primary border border-blue-200 flex items-center justify-center font-bold shrink-0">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    </button>

                    {isUserDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-fadeIn whitespace-normal">
                        <div className="px-3 py-2 border-b border-slate-100">
                          <p className="text-xs font-bold text-slate-900 truncate">{user?.name || 'Customer'}</p>
                          <p className="text-[11px] text-slate-500 truncate">{user?.email || ''}</p>
                          <span className="inline-block mt-1 text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {user?.pricingTier === 'new_user' ? 'Wholesale Tier' : 'B2B Client'}
                          </span>
                        </div>

                        <div className="py-1 space-y-0.5">
                          <Link
                            to="/customer"
                            onClick={() => setIsUserDropdownOpen(false)}
                            className="inline-flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold text-slate-800 hover:text-primary hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <LayoutDashboard className="w-4 h-4 text-primary" />
                            <span>{t('nav_dashboard') || 'Dashboard'}</span>
                          </Link>

                          <Link
                            to="/customer/bookings"
                            onClick={() => setIsUserDropdownOpen(false)}
                            className="inline-flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <Calendar className="w-4 h-4 text-slate-400" />
                            <span>{t('nav_my_orders') || 'Orders & Invoices'}</span>
                          </Link>

                          <Link
                            to="/customer/ticket-bookings"
                            onClick={() => setIsUserDropdownOpen(false)}
                            className="inline-flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <Ticket className="w-4 h-4 text-slate-400" />
                            <span>My Ticket Bookings</span>
                          </Link>

                          <Link
                            to="/customer/profile"
                            onClick={() => setIsUserDropdownOpen(false)}
                            className="inline-flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <User className="w-4 h-4 text-slate-400" />
                            <span>{t('nav_profile') || 'Company Profile'}</span>
                          </Link>

                          {isAdmin && (
                            <Link
                              to="/admin"
                              onClick={() => setIsUserDropdownOpen(false)}
                              className="inline-flex items-center gap-2 w-full px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 rounded-xl transition-colors"
                            >
                              <ShieldAlert className="w-4 h-4 text-primary" />
                              <span>{t('nav_admin') || 'Admin Console'}</span>
                            </Link>
                          )}
                        </div>

                        <div className="h-px bg-slate-100 my-1" />

                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{t('nav_logout') || 'Sign Out'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link to="/login" className="shrink-0 whitespace-nowrap">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs lg:text-sm font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-500 shadow-sm hover:shadow-md active:scale-95 transition-all cursor-pointer select-none"
                      title="Sign In to Account"
                    >
                      <User className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                      <span>{t('nav_login') || 'Login'}</span>
                    </button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Mobile Drawer (< md) */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 pt-3 pb-8 space-y-3 animate-fadeIn shadow-xl max-h-[calc(100vh-4.5rem)] overflow-y-auto overscroll-contain">
            {!isAuthenticated ? (
              <div className="p-2 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm">
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm transition-colors w-full"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{t('nav_login') || 'Login'}</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 bg-blue-50/70 rounded-2xl border border-blue-100">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-primary border border-blue-200 flex items-center justify-center font-bold shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy truncate">{user?.name || 'Customer'}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email || ''}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer shrink-0 ml-2"
                >
                  Sign Out
                </button>
              </div>
            )}

            <div className="space-y-1">
              <NavLink to="/" end onClick={() => setIsMobileMenuOpen(false)} className={mobileNavLinkClass}>
                {t('nav_home') || 'Home'}
              </NavLink>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  const footerEl = document.getElementById('footer') || document.querySelector('footer');
                  if (footerEl) footerEl.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`${mobileNavLinkClass({ isActive: false })} w-full text-left`}
              >
                {t('nav_about') || 'About Us'}
              </button>

              <div className="space-y-1">
                <NavLink to="/services" onClick={() => setIsMobileMenuOpen(false)} className={mobileNavLinkClass}>
                  {t('nav_products') || 'Products Catalog'}
                </NavLink>
                <div className="pl-3 space-y-1">
                  {CATALOG_DROPDOWN_ITEMS.map((item) =>
                    item.to ? (
                      <Link
                        key={item.id}
                        to={item.to}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="block px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-primary"
                      >
                        • {item.label}
                      </Link>
                    ) : (
                      <div key={item.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setMobileCatalogGroup((prev) => (prev === item.id ? null : item.id))
                          }
                          className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-primary cursor-pointer"
                        >
                          <span>• {item.label}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              mobileCatalogGroup === item.id ? 'rotate-180 text-primary' : ''
                            }`}
                          />
                        </button>
                        {mobileCatalogGroup === item.id && (
                          <div className="pl-4 space-y-0.5 mt-0.5">
                            {item.choices.map((choice) => (
                              <Link
                                key={choice.label}
                                to={choice.to}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="block px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-primary"
                              >
                                {choice.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>

              <NavLink to="/mrp-pricing" onClick={() => setIsMobileMenuOpen(false)} className={mobileNavLinkClass}>
                {t('nav_mrp_discounts') || 'MRP Discounts'}
              </NavLink>

              <NavLink to="/rfq" onClick={() => setIsMobileMenuOpen(false)} className={mobileNavLinkClass}>
                {t('nav_rfq') || 'Request RFQ'}
              </NavLink>

              <NavLink to="/ticket-booking" onClick={() => setIsMobileMenuOpen(false)} className={mobileNavLinkClass}>
                Travel Desk (Train &amp; Flight)
              </NavLink>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  const footerEl = document.getElementById('footer') || document.querySelector('footer');
                  if (footerEl) footerEl.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`${mobileNavLinkClass({ isActive: false })} w-full text-left`}
              >
                {t('nav_contact') || 'Contact'}
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
              <a
                href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-50 rounded-xl text-primary font-bold"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Sales</span>
              </a>
              <a
                href={`mailto:${contactEmail}`}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 rounded-xl text-slate-800 font-bold"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Desk</span>
              </a>
            </div>
          </div>
        )}
      </header>
    </>
  );
};

export default Navbar;
