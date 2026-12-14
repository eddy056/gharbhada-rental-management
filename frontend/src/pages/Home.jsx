import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  Home as HomeIcon,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { cn } from '../lib/format';

const TYPE_LABELS = {
  apartment: 'Apartment',
  house: 'House',
  hostel: 'Hostel',
  commercial: 'Commercial',
  land: 'Land',
};

// Shown until the API returns the saved owner profile.
const OWNER_FALLBACK = {
  name: 'GharBhada Rental',
  phone: '+977 9819775537',
  whatsapp: '+977 9819775537',
  viber: '+977 9819775537',
  email: 'eddytiano@gmail.com',
  address: 'Ratnanagar Tandi-02, Chitwan',
  tagline: 'Comfortable rental homes in Ratnanagar, Chitwan.',
};

const FALLBACK_AMENITIES = {
  apartment: ['Water supply', 'Parking', 'Power backup'],
  house: ['Private entrance', 'Water supply', 'Parking'],
  hostel: ['Furnished rooms', 'Shared kitchen', 'Water supply'],
  commercial: ['Road access', 'Power backup', 'Parking'],
  land: ['Road access', 'Clear title'],
};

const FALLBACKS = [
  {
    name: 'Shanti Apartments',
    address: 'Baluwatar, Kathmandu',
    type: 'apartment',
    description: 'Bright 1BHK and 2BHK flats with round-the-clock water and easy access to the ring road.',
    amenities: FALLBACK_AMENITIES.apartment,
    totalRooms: 8,
    availableRooms: 2,
  },
  {
    name: 'Lakeside Family Home',
    address: 'Lakeside, Pokhara',
    type: 'house',
    description: 'Quiet family home with a garden, covered parking and a short walk to the lakeside market.',
    amenities: FALLBACK_AMENITIES.house,
    totalRooms: 4,
    availableRooms: 1,
  },
];

function digits(value) {
  return String(value || '').replace(/[^\d+]/g, '');
}

function displayFallback(listings) {
  if (listings.length > 0) return { rows: listings, demo: false };
  return { rows: FALLBACKS.map((f, i) => ({ ...f, id: `fallback-${i}` })), demo: true };
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .get('/public/site')
      .then(({ data }) => alive && setSite(data))
      .catch(() => alive && setSite(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const owner = useMemo(() => {
    const merged = { ...OWNER_FALLBACK };
    Object.entries(site?.owner || {}).forEach(([key, value]) => {
      if (value) merged[key] = value;
    });
    return merged;
  }, [site]);
  const { rows: listings, demo } = useMemo(() => displayFallback(site?.properties || []), [site]);

  const whatsapp = digits(owner.whatsapp || owner.phone);
  const viber = digits(owner.viber || owner.phone);
  const phone = digits(owner.phone);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-violet-600 text-white shadow-glow">
              <HomeIcon size={18} strokeWidth={2.4} />
            </span>
            <span>
              <span className="block text-[15px] font-bold leading-none tracking-tight">{owner.name || 'GharBhada'}</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Rental homes in Nepal
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            <a
              href="#properties"
              className="hidden rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 sm:block dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Properties
            </a>
            <a
              href="#contact"
              className="hidden rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 sm:block dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Contact
            </a>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm" iconRight={ArrowRight}>
                  Go to Dashboard
                </Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button size="sm" icon={ShieldCheck}>
                  Tenant / Admin Login
                </Button>
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden mesh-hero text-white">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-20" />
        <div className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 animate-float-slow rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-64 w-64 animate-float-slow rounded-full bg-fuchsia-500/20 blur-3xl [animation-delay:3s]" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_.85fr] lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-200 backdrop-blur">
              <Sparkles size={12} /> {owner.address || 'Kathmandu, Nepal'}
            </div>
            <h1 className="text-balance text-[36px] font-extrabold leading-[1.08] tracking-tight sm:text-[48px]">
              Find a comfortable rental home,
              <span className="block bg-gradient-to-r from-brand-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">
                managed with care.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-300/90">
              {owner.tagline || 'Well-kept apartments, houses and rooms across Nepal. Clear rent, verified tenants and a simple tenant portal.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#properties">
                <Button size="lg" iconRight={ArrowRight}>
                  View Properties
                </Button>
              </a>
              <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                <Button size="lg" variant="secondary" icon={ShieldCheck}>
                  {isAuthenticated ? 'Go to Dashboard' : 'Portal Login'}
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="grid gap-3 self-center"
          >
            {[
              { icon: Building2, label: 'Properties', value: listings.filter((l) => l.id && !String(l.id).startsWith('fallback')).length || listings.length },
              { icon: DoorOpen, label: 'Rooms available', value: listings.reduce((sum, l) => sum + Number(l.availableRooms || 0), 0) },
              { icon: CalendarDays, label: 'Monthly billing', value: 'Bikram Sambat' },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-sm"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-200">
                  <item.icon size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</p>
                  <p className="text-lg font-bold text-white">{item.value}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Listings */}
      <section id="properties" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500 dark:text-brand-400">
              Our properties
            </p>
            <h2 className="text-[26px] font-bold tracking-tight">Available rental homes</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              {demo
                ? 'Sample listings are shown until the owner publishes real properties from the dashboard.'
                : 'Live listings managed from the property dashboard. Contact the owner to schedule a visit.'}
            </p>
          </div>
          {demo ? (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              <Sparkles size={12} /> Sample listing
            </span>
          ) : null}
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/60" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((property, idx) => {
              const amenities =
                property.amenities?.length > 0
                  ? property.amenities
                  : FALLBACK_AMENITIES[property.type] || FALLBACK_AMENITIES.apartment;
              const description =
                property.description ||
                `${TYPE_LABELS[property.type] || 'Rental'} in ${property.city || 'Nepal'}. Details and photos can be shared on request.`;
              return (
                <motion.article
                  key={property.id || property.name}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lift dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="relative h-40 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-violet-800">
                    {property.imageUrl ? (
                      <img
                        src={property.imageUrl}
                        alt={property.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <>
                        <div className="absolute inset-0 grid-lines opacity-30" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Building2 size={38} className="text-white/40" />
                        </div>
                      </>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                      {TYPE_LABELS[property.type] || 'Rental'}
                    </span>
                    <span
                      className={cn(
                        'absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                        Number(property.availableRooms) > 0
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-900/80 text-white'
                      )}
                    >
                      {Number(property.availableRooms) > 0
                        ? `${property.availableRooms} room${Number(property.availableRooms) > 1 ? 's' : ''} free`
                        : 'Full'}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-[16px] font-bold tracking-tight">{property.name}</h3>
                    <p className="mt-1 flex items-center gap-1 text-[12px] text-slate-500 dark:text-slate-400">
                      <MapPin size={12} /> {property.address}
                      {property.city ? `, ${property.city}` : ''}
                    </p>
                    <p className="mt-3 flex-1 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {amenities.slice(0, 4).map((amenity) => (
                        <span
                          key={amenity}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <CheckCircle2 size={10} /> {amenity}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">
                        {property.totalRooms || 0} rooms · {property.availableRooms || 0} available
                      </span>
                      <a href="#contact" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                        Enquire
                      </a>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Owner contact */}
      <section id="contact" className="border-t border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500 dark:text-brand-400">
              Owner & management
            </p>
            <h2 className="text-[26px] font-bold tracking-tight">Talk to {owner.name || 'the owner'}</h2>
            <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              Call, message or email to check availability, rent and visit times. We reply during office hours, every
              working day.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {phone ? (
                <a href={`tel:${phone}`}>
                  <Button icon={Phone}>Call now</Button>
                </a>
              ) : null}
              {whatsapp ? (
                <a href={`https://wa.me/${whatsapp.replace('+', '')}`} target="_blank" rel="noreferrer">
                  <Button variant="success" icon={MessageCircle}>
                    WhatsApp
                  </Button>
                </a>
              ) : null}
              {viber ? (
                <a href={`viber://chat?number=${viber}`} target="_blank" rel="noreferrer">
                  <Button variant="secondary" icon={MessageCircle}>
                    Viber
                  </Button>
                </a>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3">
            {[
              { icon: Phone, label: 'Phone', value: owner.phone, href: phone ? `tel:${phone}` : null },
              {
                icon: MessageCircle,
                label: 'WhatsApp / Viber',
                value: owner.whatsapp || owner.viber || owner.phone,
                href: whatsapp ? `https://wa.me/${whatsapp.replace('+', '')}` : null,
              },
              { icon: Mail, label: 'Email', value: owner.email, href: owner.email ? `mailto:${owner.email}` : null },
              { icon: MapPin, label: 'Office / property location', value: owner.address, href: null },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                  <row.icon size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{row.label}</p>
                  {row.href ? (
                    <a href={row.href} className="break-words text-[13px] font-semibold text-slate-800 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400">
                      {row.value || 'Not set'}
                    </a>
                  ) : (
                    <p className="break-words text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                      {row.value || 'Not set'}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/70 py-8 dark:border-slate-800">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 text-[11px] text-slate-400 sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} {owner.name || 'GharBhada Rental'} · All rights reserved</span>
          <div className="flex items-center gap-4">
            <Link to="/login" className="font-semibold hover:text-brand-600 dark:hover:text-brand-400">
              Tenant / Admin login
            </Link>
            <span>Managed with GharBhada</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
