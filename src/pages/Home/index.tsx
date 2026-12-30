import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Star, Clock, Shield, Trophy, AlertCircle, ExternalLink, RefreshCw, Image as ImageIcon } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { ANT_TURF_ID, apiUrl, BRAND_NAME, getTurfDetailPath, resolveUploadUrl } from '../../lib/turfConfig';

interface TurfOverview {
    id: string;
    name: string;
    description?: string;
    location: string;
    city?: string;
    area?: string;
    latitude?: number | null;
    longitude?: number | null;
    sportType?: string;
    amenities?: string;
    startingPrice?: number | null;
    operatingHours?: string | null;
    image: string | null;
    turfCardImageUrl?: string | null;
    turfCardUpdatedAt?: string | null;
    heroBackgroundImageUrl?: string | null;
    heroBackgroundUpdatedAt?: string | null;
    ratingAvg?: number | null;
    reviewCount: number;
}

const parseOperatingHours = (activeSlotsRaw: unknown): string | null => {
    try {
        const list = typeof activeSlotsRaw === 'string' ? JSON.parse(activeSlotsRaw) : activeSlotsRaw;
        if (!Array.isArray(list) || list.length === 0) return null;
        const normalized = list.map((s) => String(s).trim()).filter(Boolean);
        if (normalized.length === 0) return null;
        const firstStart = normalized[0].split('-')[0]?.trim();
        const lastEnd = normalized[normalized.length - 1].split('-')[1]?.trim();
        if (firstStart && lastEnd) return `${firstStart} - ${lastEnd}`;
        return null;
    } catch {
        return null;
    }
};

const parseStartingPrice = (turf: any): number | null => {
    const prices: number[] = [];
    if (Number.isFinite(Number(turf?.pricePerHour)) && Number(turf.pricePerHour) > 0) {
        prices.push(Number(turf.pricePerHour));
    }
    try {
        if (turf?.slotPrices) {
            const raw = typeof turf.slotPrices === 'string' ? JSON.parse(turf.slotPrices) : turf.slotPrices;
            if (raw && typeof raw === 'object') {
                Object.values(raw).forEach((val) => {
                    const n = Number(val);
                    if (Number.isFinite(n) && n > 0) prices.push(n);
                });
            }
        }
    } catch {
        // ignore invalid slotPrices
    }
    return prices.length > 0 ? Math.min(...prices) : null;
};

const mapSingleTurf = (turf: any): TurfOverview => {
    const turfCardImageUrl = turf.turfCardImageUrl
        ? (() => {
            const resolved = turf.turfCardImageUrl.startsWith('/uploads')
                ? resolveUploadUrl(turf.turfCardImageUrl)
                : turf.turfCardImageUrl;
            const ver = turf.turfCardUpdatedAt
                ? new Date(turf.turfCardUpdatedAt).getTime()
                : '';
            return ver ? `${resolved}${resolved.includes('?') ? '&' : '?'}v=${ver}` : resolved;
        })()
        : null;

    let imageUrl: string | null = turfCardImageUrl;
    if (!imageUrl) {
        try {
            if (turf.images) {
                const parsed = typeof turf.images === 'string' ? JSON.parse(turf.images) : turf.images;
                if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]) {
                    const img = String(parsed[0]);
                    imageUrl = img.startsWith('/uploads') ? resolveUploadUrl(img) : img;
                }
            } else if (turf.imageUrl) {
                const img = String(turf.imageUrl);
                imageUrl = img.startsWith('/uploads') ? resolveUploadUrl(img) : img;
            }
        } catch (e) {
            console.error('Failed to parse turf images in Home:', e);
        }
    }

    const reviews = Array.isArray(turf.reviews) ? turf.reviews : [];
    const reviewCount = reviews.length;
    const ratingAvg = reviewCount > 0
        ? Number((reviews.reduce((sum: number, r: any) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
        : null;

    const heroBackgroundImageUrl = turf.heroBackgroundImageUrl
        ? (() => {
            const resolved = turf.heroBackgroundImageUrl.startsWith('/uploads')
                ? resolveUploadUrl(turf.heroBackgroundImageUrl)
                : turf.heroBackgroundImageUrl;
            const ver = turf.heroBackgroundUpdatedAt
                ? new Date(turf.heroBackgroundUpdatedAt).getTime()
                : '';
            return ver ? `${resolved}${resolved.includes('?') ? '&' : '?'}v=${ver}` : resolved;
        })()
        : null;

    return {
        id: turf.id,
        name: turf.name || BRAND_NAME,
        description: turf.description ? String(turf.description).trim() : undefined,
        location: turf.location || '',
        city: turf.city || undefined,
        area: turf.area || undefined,
        latitude: turf.latitude ?? null,
        longitude: turf.longitude ?? null,
        sportType: turf.sportType || undefined,
        amenities: turf.amenities || undefined,
        startingPrice: parseStartingPrice(turf),
        operatingHours: parseOperatingHours(turf.activeSlots),
        image: imageUrl,
        turfCardImageUrl,
        turfCardUpdatedAt: turf.turfCardUpdatedAt || null,
        heroBackgroundImageUrl,
        heroBackgroundUpdatedAt: turf.heroBackgroundUpdatedAt || null,
        ratingAvg,
        reviewCount,
    };
};

const Home: React.FC = () => {
    const t = useTranslation();
    const navigate = useNavigate();
    const [turf, setTurf] = React.useState<TurfOverview | null>(null);
    const [loading, setLoading] = React.useState<boolean>(true);
    const [error, setError] = React.useState<boolean>(false);
    const [heroImageFailed, setHeroImageFailed] = React.useState<boolean>(false);
    const [cardImageFailed, setCardImageFailed] = React.useState<boolean>(false);

    const fetchConfiguredTurf = React.useCallback(async () => {
        if (!ANT_TURF_ID) {
            console.error('[ANT Turf] VITE_TURF_ID is not configured.');
            setError(true);
            setTurf(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            setError(false);
            const response = await fetch(apiUrl(`/api/turfs/${encodeURIComponent(ANT_TURF_ID)}`));
            if (!response.ok) {
                console.error(`[ANT Turf] Failed to fetch turf ${ANT_TURF_ID}: HTTP ${response.status}`);
                throw new Error('Failed to load turf details');
            }
            const data = await response.json();
            if (data.status && String(data.status).toUpperCase() !== 'APPROVED') {
                console.error(`[ANT Turf] Turf ${ANT_TURF_ID} is not approved (status: ${data.status}).`);
                throw new Error('Turf is currently unavailable');
            }
            setTurf(mapSingleTurf(data));
            setHeroImageFailed(false);
            setCardImageFailed(false);
        } catch (err) {
            console.error('[ANT Turf] Error fetching turf details:', err);
            setError(true);
            setTurf(null);
        } finally {
            setLoading(false);
        }
    }, []);

    const lastFetchRef = React.useRef<number>(0);

    React.useEffect(() => {
        lastFetchRef.current = Date.now();
        fetchConfiguredTurf();

        const refreshIfStale = () => {
            if (document.hidden) return;
            if (Date.now() - lastFetchRef.current < 30000) return;
            lastFetchRef.current = Date.now();
            fetchConfiguredTurf();
        };

        window.addEventListener('focus', refreshIfStale);
        document.addEventListener('visibilitychange', refreshIfStale);

        return () => {
            window.removeEventListener('focus', refreshIfStale);
            document.removeEventListener('visibilitychange', refreshIfStale);
        };
    }, [fetchConfiguredTurf]);

    const turfDetailPath = getTurfDetailPath();
    const fullAddress = turf ? [turf.location, turf.area, turf.city].filter(Boolean).join(', ') : '';
    const mapsUrl = turf?.latitude && turf?.longitude
        ? `https://www.google.com/maps/search/?api=1&query=${turf.latitude},${turf.longitude}`
        : fullAddress
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
            : null;
    const amenitiesList = turf?.amenities
        ? turf.amenities.split(',').map((a) => a.trim()).filter(Boolean)
        : [];
    const sportsList = turf?.sportType
        ? turf.sportType.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    const hasPublishedHeroBg = Boolean(turf?.heroBackgroundImageUrl && !heroImageFailed);

    React.useEffect(() => {
        window.dispatchEvent(
            new CustomEvent('ant-turf-hero-state', {
                detail: { hasHeroBackground: hasPublishedHeroBg },
            })
        );
    }, [hasPublishedHeroBg]);

    return (
        <div className="pb-20">
            {/* Hero Section */}
            <section className={`relative min-h-[85svh] md:min-h-screen py-24 flex items-center justify-center overflow-hidden ${hasPublishedHeroBg ? 'bg-slate-950' : 'bg-white'}`}>
                {hasPublishedHeroBg && turf?.heroBackgroundImageUrl && (
                    <div className="absolute inset-0 z-0">
                        <img
                            src={turf.heroBackgroundImageUrl}
                            onError={() => setHeroImageFailed(true)}
                            className="w-full h-full object-cover object-center"
                            alt={`${turf.name || BRAND_NAME} Hero`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black/65 z-10" />
                    </div>
                )}

                <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 text-center">
                    <h1 className={`text-[clamp(2.35rem,8vw,6rem)] leading-[0.98] font-black mb-5 sm:mb-6 tracking-tighter italic animate-fade-in-up delay-100 mt-10 ${hasPublishedHeroBg ? 'text-white drop-shadow-sm' : 'text-text-heading'}`}>
                        {t.heroTitleStart}<span className={hasPublishedHeroBg ? 'text-emerald-400 italic' : 'text-primary italic'}>{t.heroTitleHighlight}</span>{t.heroTitleEnd}
                    </h1>

                    <p className={`text-base sm:text-xl max-w-2xl mx-auto mb-8 sm:mb-10 animate-fade-in-up delay-200 font-bold ${hasPublishedHeroBg ? 'text-gray-100' : 'text-text-secondary'}`}>
                        {t.heroSubtitle}
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-4 animate-fade-in-up delay-300">
                        <button
                            onClick={() => {
                                if (ANT_TURF_ID) {
                                    navigate(turfDetailPath);
                                } else {
                                    document.getElementById('ant-turf-overview')?.scrollIntoView({ behavior: 'smooth' });
                                }
                            }}
                            className="px-10 py-5 bg-primary hover:bg-primary-dark text-black font-black text-lg rounded-3xl transition-all flex items-center justify-center group active:scale-95 shadow-lg shadow-primary/25"
                        >
                            Book Now
                            <ArrowRight size={22} className="ml-2 transition-transform group-hover:translate-x-1" />
                        </button>
                    </div>
                </div>
            </section>

            {/* Dedicated ANT Turf Overview Section */}
            <section id="ant-turf-overview" className="max-w-7xl mx-auto px-4 mt-8 relative z-30">
                {loading ? (
                    <div className="bg-white rounded-[24px] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-gray-100 grid grid-cols-1 lg:grid-cols-12 animate-pulse">
                        <div className="lg:col-span-6 min-h-[300px] lg:min-h-[440px] bg-gray-200" />
                        <div className="lg:col-span-6 p-8 md:p-10 flex flex-col justify-between space-y-6">
                            <div className="space-y-4">
                                <div className="h-6 w-28 bg-gray-200 rounded-full" />
                                <div className="h-10 w-3/4 bg-gray-200 rounded-xl" />
                                <div className="h-4 w-full bg-gray-100 rounded" />
                                <div className="h-4 w-5/6 bg-gray-100 rounded" />
                                <div className="h-5 w-2/3 bg-gray-200 rounded mt-4" />
                                <div className="flex gap-2 pt-2">
                                    <div className="h-7 w-20 bg-gray-200 rounded-full" />
                                    <div className="h-7 w-24 bg-gray-200 rounded-full" />
                                    <div className="h-7 w-20 bg-gray-200 rounded-full" />
                                </div>
                            </div>
                            <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
                                <div className="flex-1 h-14 bg-gray-200 rounded-2xl" />
                                <div className="flex-1 h-14 bg-primary/30 rounded-2xl" />
                            </div>
                        </div>
                    </div>
                ) : error || !turf ? (
                    <div className="bg-white rounded-[24px] p-10 shadow-[0_10px_25px_rgba(0,0,0,0.08)] border border-gray-100 text-center max-w-2xl mx-auto">
                        <AlertCircle size={44} className="mx-auto text-red-500 mb-3" />
                        <h2 className="text-2xl font-black italic text-text-heading mb-2">Unable to Load Turf Details</h2>
                        <p className="text-text-secondary font-bold text-sm mb-6">
                            We are temporarily unable to load {BRAND_NAME} details. Please try again shortly.
                        </p>
                        <button
                            onClick={fetchConfiguredTurf}
                            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-primary hover:bg-primary-dark text-black font-black text-sm transition-all shadow-md shadow-primary/20 active:scale-95"
                        >
                            <RefreshCw size={16} className="mr-2" />
                            Try Again
                        </button>
                    </div>
                ) : (
                    <div className="bg-white rounded-[24px] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-gray-100 grid grid-cols-1 lg:grid-cols-12">
                        {/* Cover Image */}
                        <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[440px] bg-gray-100">
                            {turf.image && !cardImageFailed ? (
                                <>
                                    <img
                                        src={turf.image}
                                        alt={turf.name}
                                        onError={() => setCardImageFailed(true)}
                                        className="w-full h-full object-cover object-center"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent lg:hidden" />
                                </>
                            ) : (
                                <div className="w-full h-full min-h-[300px] lg:min-h-[440px] flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-gray-50 to-emerald-100/60 text-center px-6">
                                    <div className="w-16 h-16 rounded-2xl bg-white shadow-sm border border-emerald-100 flex items-center justify-center mb-3">
                                        <ImageIcon size={28} className="text-emerald-600" />
                                    </div>
                                    <p className="text-sm font-black text-text-heading">{turf.name}</p>
                                    <p className="text-xs font-semibold text-text-secondary mt-1">
                                        Turf venue photo not uploaded yet
                                    </p>
                                </div>
                            )}
                            {turf.startingPrice !== null && (
                                <div className="absolute top-5 left-5 z-10 px-4 py-2 rounded-full bg-white/95 backdrop-blur-md shadow-md text-text-heading font-black text-sm">
                                    Starting from <span className="text-primary">₹{turf.startingPrice}</span>/hr
                                </div>
                            )}
                        </div>

                        {/* Details */}
                        <div className="lg:col-span-6 p-8 md:p-10 flex flex-col justify-between space-y-6">
                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-black uppercase tracking-widest">
                                        Official Venue
                                    </span>
                                    {turf.ratingAvg !== null && (
                                        <div className="flex items-center space-x-1.5 bg-amber-50 px-3 py-1 rounded-full border border-amber-100">
                                            <Star size={14} className="text-amber-500 fill-amber-500" />
                                            <span className="text-xs font-black text-text-heading">{turf.ratingAvg}</span>
                                            <span className="text-xs font-bold text-text-secondary">({turf.reviewCount})</span>
                                        </div>
                                    )}
                                </div>

                                <h2 className="text-3xl md:text-4xl font-black italic tracking-tighter text-text-heading">
                                    {turf.name}
                                </h2>

                                {turf.description && (
                                    <p className="text-text-secondary font-medium leading-relaxed">
                                        {turf.description}
                                    </p>
                                )}

                                {fullAddress && (
                                    <div className="flex items-start space-x-2.5 text-sm font-bold text-text-primary">
                                        <MapPin size={18} className="text-primary shrink-0 mt-0.5" />
                                        <div>
                                            <span>{fullAddress}</span>
                                            {mapsUrl && (
                                                <a
                                                    href={mapsUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="ml-2 inline-flex items-center text-primary hover:underline text-xs font-black"
                                                >
                                                    Directions <ExternalLink size={12} className="ml-1" />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {turf.operatingHours && (
                                    <div className="flex items-center space-x-2.5 text-sm font-bold text-text-primary">
                                        <Clock size={18} className="text-primary shrink-0" />
                                        <span>Operating Hours: {turf.operatingHours}</span>
                                    </div>
                                )}

                                {sportsList.length > 0 && (
                                    <div className="pt-2">
                                        <p className="text-[11px] font-black uppercase tracking-widest text-text-description mb-2 flex items-center">
                                            <Trophy size={13} className="mr-1.5 text-primary" />
                                            Available Sports
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {sportsList.map((sport) => (
                                                <span key={sport} className="px-3 py-1 rounded-full bg-gray-100 text-text-heading text-xs font-bold">
                                                    {sport}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {amenitiesList.length > 0 && (
                                    <div className="pt-1">
                                        <p className="text-[11px] font-black uppercase tracking-widest text-text-description mb-2 flex items-center">
                                            <Shield size={13} className="mr-1.5 text-primary" />
                                            Facilities & Amenities
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {amenitiesList.map((amenity) => (
                                                <span key={amenity} className="px-3 py-1 rounded-full bg-primary/10 text-text-heading text-xs font-bold border border-primary/20">
                                                    {amenity}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
                                <button
                                    onClick={() => navigate(turfDetailPath)}
                                    className="flex-1 py-4 px-6 rounded-2xl border-2 border-gray-200 hover:border-primary text-text-heading font-black text-sm transition-all"
                                >
                                    View Turf Details
                                </button>
                                <button
                                    onClick={() => navigate(turfDetailPath)}
                                    className="flex-1 py-4 px-6 rounded-2xl bg-primary hover:bg-primary-dark text-black font-black text-sm transition-all flex items-center justify-center group shadow-lg shadow-primary/20"
                                >
                                    Book Now
                                    <ArrowRight size={18} className="ml-2 transition-transform group-hover:translate-x-1" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
};

export default Home;
