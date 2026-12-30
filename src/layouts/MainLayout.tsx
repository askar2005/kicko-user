import React, { useEffect, useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { MapPin, ExternalLink } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useTranslation } from '../hooks/useTranslation';
import { ANT_TURF_ID, API_BASE_URL, BRAND_NAME } from '../lib/turfConfig';

const MainLayout: React.FC = () => {
    const t = useTranslation();
    const [turfInfo, setTurfInfo] = useState<{ location?: string; city?: string; area?: string; latitude?: number; longitude?: number } | null>(null);

    useEffect(() => {
        if (!ANT_TURF_ID) return;
        let cancelled = false;
        fetch(`${API_BASE_URL}/api/turfs/${ANT_TURF_ID}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!cancelled && data) setTurfInfo(data);
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, []);

    const address = [turfInfo?.location, turfInfo?.area, turfInfo?.city].filter(Boolean).join(', ');
    const mapsUrl = turfInfo?.latitude && turfInfo?.longitude
        ? `https://www.google.com/maps/search/?api=1&query=${turfInfo.latitude},${turfInfo.longitude}`
        : address
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
            : null;

    return (
        <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-grow">
                <Outlet />
            </main>
            <footer className="bg-white/50 py-12 border-t border-green-100">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="flex flex-col md:flex-row justify-between items-center gap-8 mb-8 text-sm text-text-description font-black uppercase tracking-widest">
                        <div className="flex flex-wrap justify-center gap-8">
                            <Link to="/about" className="hover:text-primary transition-colors">{t.aboutUsLabel}</Link>
                            <Link to="/privacy" className="hover:text-primary transition-colors">{t.privacyPolicyLabel}</Link>
                            <Link to="/terms" className="hover:text-primary transition-colors">{t.termsConditionsLabel}</Link>
                        </div>
                        <div className="text-2xl font-black text-primary italic tracking-tighter">{BRAND_NAME}</div>
                    </div>
                    {address && (
                        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-text-secondary font-bold mb-4">
                            <span className="inline-flex items-center gap-1.5">
                                <MapPin size={14} className="text-primary" />
                                {address}
                            </span>
                            {mapsUrl && (
                                <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                >
                                    Directions <ExternalLink size={12} />
                                </a>
                            )}
                        </div>
                    )}
                    <p className="text-center text-text-secondary text-xs font-bold tracking-wide">
                        &copy; {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
};

export default MainLayout;
