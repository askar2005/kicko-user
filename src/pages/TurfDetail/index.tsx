import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, MapPin, Clock, Shield, Wifi, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Timer, AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import AuthModal from '../../components/auth/AuthModal';
import { ANT_TURF_ID, apiUrl, BRAND_NAME, isAllowedTurfId, resolveUploadUrl } from '../../lib/turfConfig';
import { classifyFrontendSlotTime, getIstDateString, getNowWithServerOffset } from '../../lib/istTime';

const formatTimer = (seconds: number) => {
    if (typeof seconds !== 'number') return '';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const SLOT_TIMES = [
    "06:00 - 07:00", "07:00 - 08:00", "08:00 - 09:00", "09:00 - 10:00",
    "10:00 - 11:00", "11:00 - 12:00", "12:00 - 13:00", "13:00 - 14:00",
    "14:00 - 15:00", "15:00 - 16:00", "16:00 - 17:00", "17:00 - 18:00",
    "18:00 - 19:00", "19:00 - 20:00", "20:00 - 21:00", "21:00 - 22:00",
    "22:00 - 23:00", "23:00 - 00:00"
];

const normalizeSlotLabel = (slot: string) => slot.replace(/\s*[-\u2013\u2014]\s*/, ' - ').trim();

const safeSlotStates = (value: unknown): Array<{ slot: string; state: string; releaseAt?: string }> => {
    if (!value || !Array.isArray(value)) return [];
    return value
        .map((item: any) => ({
            slot: normalizeSlotLabel(String(item?.slot || '')),
            state: String(item?.state || '').toUpperCase(),
            releaseAt: item?.releaseAt ? String(item.releaseAt) : undefined
        }))
        .filter((item) => item.slot && ['OPEN', 'BOOKED', 'OWNER_BOOKED', 'BLOCKED', 'EXPIRED', 'STARTED'].includes(item.state));
};

type SlotUiStatus = 'available' | 'booked' | 'blocked' | 'expired' | 'started';

const TurfDetail: React.FC = () => {
    const t = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [serverOffsetMs, setServerOffsetMs] = useState(0);
    const [minIstDate, setMinIstDate] = useState(() => getIstDateString());
    const [selectedDate, setSelectedDate] = useState(() => getIstDateString());
    const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
    const [slotTimers, setSlotTimers] = useState<{ [key: string]: number }>({});
    const [slotNotice, setSlotNotice] = useState<string | null>(null);
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

    const [turf, setTurf] = useState<any>(null);
    const [dynamicSlots, setDynamicSlots] = useState<{ time: string, status: SlotUiStatus }[]>([]);
    const [loading, setLoading] = useState(true);
    const [reviews, setReviews] = useState<any[]>([]);
    const [userRating, setUserRating] = useState(5);
    const [userComment, setUserComment] = useState('');
    const [submittingReview, setSubmittingReview] = useState(false);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [bogoOffer, setBogoOffer] = useState<{ hasBogo: boolean; offer: any } | null>(null);
    const [slotDiscounts, setSlotDiscounts] = useState<any[]>([]);
    const [retryTick, setRetryTick] = useState(0);

    React.useEffect(() => {
        if (!ANT_TURF_ID) {
            setLoading(false);
            setTurf(null);
            return;
        }
        if (id && !isAllowedTurfId(id)) {
            navigate(`/turf/${ANT_TURF_ID}`, { replace: true });
            return;
        }
        const targetTurfId = ANT_TURF_ID;

        const storedUser = localStorage.getItem('kicko_user');
        if (storedUser) {
            setCurrentUser(JSON.parse(storedUser));
        }

        const fetchTurfAndSlots = async () => {
            setLoading(true);
            try {
                let turfData = null;
                try {
                    const turfRes = await fetch(apiUrl(`/api/turfs/${encodeURIComponent(targetTurfId)}`));
                    if (turfRes.ok) {
                        turfData = await turfRes.json();
                    }
                } catch (e) {
                    console.error("Backend not running or turf not found", e);
                    setTurf(null);
                    setLoading(false);
                    return;
                }

                if (turfData) {
                    let parsedImages = [];
                    try {
                        if (turfData.images) {
                            parsedImages = typeof turfData.images === 'string' ? JSON.parse(turfData.images) : turfData.images;
                        }
                    } catch (e) {
                        console.error("Failed to parse images in TurfDetail", e);
                    }
                    if (!Array.isArray(parsedImages) || parsedImages.length === 0) {
                        parsedImages = turfData.imageUrl ? [turfData.imageUrl] : ['https://images.unsplash.com/photo-1529900948633-14664539659a?w=1200&auto=format&fit=crop'];
                    }
                    parsedImages = parsedImages.map((img: string) => img.startsWith('/uploads') ? resolveUploadUrl(img) : img);

                    let parsedSlotPrices: Record<string, number> = {};
                    try {
                        if (turfData.slotPrices) {
                            const rawPrices = typeof turfData.slotPrices === 'string' ? JSON.parse(turfData.slotPrices) : turfData.slotPrices;
                            Object.keys(rawPrices).forEach(key => {
                                parsedSlotPrices[key] = parseFloat(String(rawPrices[key]));
                            });
                        }
                    } catch (e) {
                        console.error("Failed to parse slotPrices in TurfDetail", e);
                    }

                    let parsedActiveSlots: string[] = [];
                    try {
                        if (turfData.activeSlots) {
                            parsedActiveSlots = typeof turfData.activeSlots === 'string' ? JSON.parse(turfData.activeSlots) : turfData.activeSlots;
                        }
                    } catch (e) {
                        console.error("Failed to parse activeSlots in TurfDetail", e);
                    }

                    turfData.images = parsedImages;
                    turfData.slotPrices = parsedSlotPrices;
                    turfData.activeSlots = parsedActiveSlots;
                    try {
                        if (turfData.blockedSlots) {
                            turfData.blockedSlots = typeof turfData.blockedSlots === 'string' ? JSON.parse(turfData.blockedSlots) : turfData.blockedSlots;
                        } else {
                            turfData.blockedSlots = [];
                        }
                    } catch (e) {
                        turfData.blockedSlots = [];
                    }
                }

                setTurf(turfData ? {
                    ...turfData,
                    rating: 4.8,
                    reviews: 124,
                    description: turfData.description || 'Premium turf facility...',
                    amenities: [
                        { icon: <Shield size={20} />, name: 'amenityChangingRoom' },
                        { icon: <Wifi size={20} />, name: 'amenityWiFi' }
                    ]
                } : {
                    id: '1',
                    name: 'Green Field Arena (Fallback)',
                    location: 'Sector 62, Noida',
                    pricePerHour: 1200,
                    price: 1200,
                    rating: 4.8,
                    reviews: 124,
                    description: 'Start backend to see real DB data.',
                    images: ['https://images.unsplash.com/photo-1529900948633-14664539659a?w=1200&auto=format&fit=crop'],
                    slotPrices: {},
                    activeSlots: SLOT_TIMES,
                    amenities: []
                });

                let availabilityData: {
                    serverTime?: string;
                    istDate?: string;
                    activeSlots: string[];
                    blockedSlots: string[];
                    bookedSlots: string[];
                    ownerBookedSlots: Array<{ slot: string; date?: string; releaseAt?: string }>;
                    slotStates: Array<{ slot: string; state: string; releaseAt?: string }>;
                } = {
                    activeSlots: [],
                    blockedSlots: [],
                    bookedSlots: [],
                    ownerBookedSlots: [],
                    slotStates: [],
                };
                try {
                    const availabilityRes = await fetch(apiUrl(`/api/turfs/${encodeURIComponent(targetTurfId)}/availability?date=${selectedDate}`));
                    if (availabilityRes.ok) {
                        availabilityData = await availabilityRes.json();
                    }
                } catch (e) { }

                let currentOffset = serverOffsetMs;
                if (availabilityData.serverTime) {
                    const parsedServerMs = Date.parse(availabilityData.serverTime);
                    if (Number.isFinite(parsedServerMs)) {
                        currentOffset = parsedServerMs - Date.now();
                        setServerOffsetMs(currentOffset);
                    }
                }
                const authoritativeTodayIst = availabilityData.istDate || getIstDateString(getNowWithServerOffset(currentOffset));
                setMinIstDate(authoritativeTodayIst);
                if (selectedDate < authoritativeTodayIst) {
                    setSelectedDate(authoritativeTodayIst);
                }

                const activeSlotsList = (turfData && turfData.activeSlots && turfData.activeSlots.length > 0)
                    ? turfData.activeSlots
                    : SLOT_TIMES;

                const effectiveSlots = Array.isArray(availabilityData.activeSlots) && availabilityData.activeSlots.length > 0
                    ? availabilityData.activeSlots
                    : activeSlotsList;
                const slotStateMap = new Map(
                    safeSlotStates(availabilityData.slotStates).map((item) => [item.slot, item.state] as const)
                );

                const effectiveNow = getNowWithServerOffset(currentOffset);
                const baseSlots = effectiveSlots.map((slot: string) => {
                    const normalizedSlot = normalizeSlotLabel(slot);
                    const slotState = slotStateMap.get(normalizedSlot);
                    const isBooked = slotState === 'BOOKED' || slotState === 'OWNER_BOOKED';
                    const isBlocked = slotState === 'BLOCKED';
                    const timeStatus = classifyFrontendSlotTime(selectedDate, normalizedSlot, effectiveNow);

                    let status: SlotUiStatus = 'available';
                    if (isBooked) status = 'booked';
                    else if (isBlocked) status = 'blocked';
                    else if (slotState === 'EXPIRED' || timeStatus === 'expired') status = 'expired';
                    else if (slotState === 'STARTED' || timeStatus === 'started') status = 'started';

                    return {
                        time: normalizedSlot,
                        status
                    };
                });
                setDynamicSlots(baseSlots);

                // Fetch reviews
                try {
                    const revRes = await fetch(apiUrl(`/api/turfs/${encodeURIComponent(targetTurfId)}/reviews`));
                    if (revRes.ok) {
                        setReviews(await revRes.json());
                    }
                } catch (e) { }

                // Check BOGO offer for selected date
                try {
                    const bogoRes = await fetch(apiUrl(`/api/bogo-offers/check?turfId=${encodeURIComponent(targetTurfId)}&date=${selectedDate}`));
                    if (bogoRes.ok) {
                        const bogoData = await bogoRes.json();
                        setBogoOffer(bogoData);
                    } else {
                        setBogoOffer({ hasBogo: false, offer: null });
                    }
                } catch (e) {
                    setBogoOffer({ hasBogo: false, offer: null });
                }

                // Check Slot Discounts for selected date
                try {
                    const discRes = await fetch(apiUrl(`/api/slot-discounts/check?turfId=${encodeURIComponent(targetTurfId)}&date=${selectedDate}`));
                    if (discRes.ok) {
                        const discData = await discRes.json();
                        setSlotDiscounts(discData);
                    } else {
                        setSlotDiscounts([]);
                    }
                } catch (e) {
                    setSlotDiscounts([]);
                }

            } catch (err) {
                console.error("Failed to fetch turf details:", err);
            } finally {
                setLoading(false);
            }
        };

        if (id) {
            fetchTurfAndSlots();
        }
    }, [id, selectedDate, navigate, retryTick]);

    // Automatic 15s slot eligibility recalculation + midnight IST date rollover
    React.useEffect(() => {
        const revalidateSlots = () => {
            const nowIst = getNowWithServerOffset(serverOffsetMs);
            const todayIst = getIstDateString(nowIst);

            setMinIstDate((prev) => (prev !== todayIst ? todayIst : prev));

            if (selectedDate < todayIst) {
                setSelectedDate(todayIst);
                setSelectedSlots([]);
                setSlotTimers({});
                setSlotNotice('This time slot is no longer available for booking. Please select another slot.');
                return;
            }

            setDynamicSlots((prevSlots) => {
                let changed = false;
                const nextSlots = prevSlots.map((slot) => {
                    if (slot.status === 'booked' || slot.status === 'blocked') {
                        return slot;
                    }
                    const timeStatus = classifyFrontendSlotTime(selectedDate, slot.time, nowIst);
                    if (timeStatus !== slot.status) {
                        changed = true;
                        return { ...slot, status: timeStatus as SlotUiStatus };
                    }
                    return slot;
                });
                return changed ? nextSlots : prevSlots;
            });

            setSelectedSlots((prevSelected) => {
                const invalid = prevSelected.filter(
                    (slotTime) => classifyFrontendSlotTime(selectedDate, slotTime, nowIst) !== 'available'
                );
                if (invalid.length === 0) return prevSelected;

                const invalidSet = new Set(invalid);
                setSlotTimers((timers) => {
                    const next = { ...timers };
                    invalid.forEach((s) => delete next[s]);
                    return next;
                });
                setSlotNotice('This time slot is no longer available for booking. Please select another slot.');
                return prevSelected.filter((s) => !invalidSet.has(s));
            });
        };

        const interval = setInterval(revalidateSlots, 15000);
        return () => clearInterval(interval);
    }, [selectedDate, serverOffsetMs]);

    // Re-sync with backend server time & availability periodically (60s) and when tab regains focus (30s cooldown)
    const lastSyncRef = React.useRef<number>(Date.now());
    React.useEffect(() => {
        const refreshOnActive = () => {
            if (document.hidden) return;
            if (Date.now() - lastSyncRef.current < 30000) return;
            lastSyncRef.current = Date.now();
            setRetryTick((prev) => prev + 1);
        };
        const syncInterval = setInterval(() => {
            if (!document.hidden) {
                lastSyncRef.current = Date.now();
                setRetryTick((prev) => prev + 1);
            }
        }, 60000);
        window.addEventListener('focus', refreshOnActive);
        document.addEventListener('visibilitychange', refreshOnActive);
        return () => {
            clearInterval(syncInterval);
            window.removeEventListener('focus', refreshOnActive);
            document.removeEventListener('visibilitychange', refreshOnActive);
        };
    }, []);

    // Countdown logic: Decrease all active timers every second
    React.useEffect(() => {
        const interval = setInterval(() => {
            setSlotTimers(prev => {
                const updated = { ...prev };
                let hasChanged = false;

                Object.keys(updated).forEach(slotTime => {
                    if (updated[slotTime] > 0) {
                        updated[slotTime] -= 1;
                        hasChanged = true;
                    }

                    // Auto-release when timer hits 0
                    if (updated[slotTime] === 0) {
                        setSelectedSlots(current => current.filter(s => s !== slotTime));
                        delete updated[slotTime];
                        hasChanged = true;
                    }
                });

                return hasChanged ? updated : prev;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    const toggleSlot = (slotTime: string) => {
        const slotInfo = dynamicSlots.find(slot => slot.time === slotTime);
        if (!slotInfo || slotInfo.status !== 'available') {
            return;
        }
        if (classifyFrontendSlotTime(selectedDate, slotTime, getNowWithServerOffset(serverOffsetMs)) !== 'available') {
            setSlotNotice('This time slot is no longer available for booking. Please select another slot.');
            return;
        }
        setSlotNotice(null);

        if (bogoOffer?.hasBogo && !selectedSlots.includes(slotTime) && selectedSlots.length >= 2) {
            alert("Buy 1 Get 1 offer allows selecting 1 paid slot + 1 free slot (total 2 slots). Deselect a slot to pick another.");
            return;
        }

        setSelectedSlots(prev => {
            if (prev.includes(slotTime)) {
                // Deselecting: clear timer
                setSlotTimers(timers => {
                    const newTimers = { ...timers };
                    delete newTimers[slotTime];
                    return newTimers;
                });
                return prev.filter(s => s !== slotTime);
            } else {
                // Selecting: start 300s countdown
                setSlotTimers(timers => ({ ...timers, [slotTime]: 300 }));
                return [...prev, slotTime];
            }
        });
    };

    const isBogoActive = Boolean(bogoOffer?.hasBogo && selectedSlots.length >= 2);
    const freeSlot = isBogoActive ? selectedSlots[1] : null;

    const getSlotPrice = (slotTime: string) => {
        if (turf && turf.slotPrices) {
            const price = turf.slotPrices[slotTime];
            if (price !== undefined) return Number(price);
        }
        return turf ? (turf.pricePerHour || turf.price || 1200) : 1200;
    };

    const getSlotDiscount = (slotTime: string) => {
        const norm = normalizeSlotLabel(slotTime);
        const disc = slotDiscounts.find((d: any) => d.slot === norm);
        return disc ? Number(disc.discountPercentage) : 0;
    };

    const getDiscountedSlotPrice = (slotTime: string) => {
        const basePrice = getSlotPrice(slotTime);
        if (isBogoActive && slotTime === freeSlot) return 0;
        const pct = getSlotDiscount(slotTime);
        if (!isBogoActive && pct > 0) {
            const discAmt = (basePrice * pct) / 100;
            return Math.max(0, basePrice - discAmt);
        }
        return basePrice;
    };

    const freeSlotPrice = freeSlot ? getSlotPrice(freeSlot) : 0;
    const rawSelectedTotal = selectedSlots.reduce((sum, slot) => sum + getSlotPrice(slot), 0);

    const calculateTotalPercentageDiscount = () => {
        if (isBogoActive) return 0;
        return selectedSlots.reduce((sum, slot) => {
            const base = getSlotPrice(slot);
            const pct = getSlotDiscount(slot);
            return sum + (pct > 0 ? (base * pct) / 100 : 0);
        }, 0);
    };

    const totalPercentageDiscount = calculateTotalPercentageDiscount();
    const calculateSelectedTotal = () => Math.max(0, rawSelectedTotal - freeSlotPrice - totalPercentageDiscount);

    const handleBook = () => {
        if (selectedSlots.length === 0) return;

        const nowIst = getNowWithServerOffset(serverOffsetMs);
        const validSlots = selectedSlots.filter(
            (slotTime) => classifyFrontendSlotTime(selectedDate, slotTime, nowIst) === 'available'
        );

        if (validSlots.length !== selectedSlots.length) {
            setSelectedSlots(validSlots);
            setSlotNotice('This time slot is no longer available for booking. Please select another slot.');
            return;
        }

        if (validSlots.length > 0) {
            if (!currentUser) {
                setIsAuthModalOpen(true);
                return;
            }
            navigate('/checkout', {
                state: {
                    turfId: id,
                    slots: selectedSlots,
                    date: selectedDate,
                    isBogo: isBogoActive,
                    bogoOfferId: bogoOffer?.offer?.id,
                    freeSlot,
                    hasSlotDiscount: totalPercentageDiscount > 0,
                    slotDiscountAmount: totalPercentageDiscount,
                    discountAmount: isBogoActive ? freeSlotPrice : totalPercentageDiscount,
                    rawTotal: rawSelectedTotal,
                    totalAmount: calculateSelectedTotal()
                }
            });
        }
    };

    const handleReviewSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser) {
            setIsAuthModalOpen(true);
            return;
        }

        setSubmittingReview(true);
        try {
            const res = await fetch(apiUrl(`/api/turfs/${encodeURIComponent(ANT_TURF_ID)}/reviews`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: currentUser.id,
                    rating: userRating,
                    comment: userComment
                })
            });

            if (res.ok) {
                const newReview = await res.json();
                newReview.user = { name: currentUser.name };
                setReviews([newReview, ...reviews]);
                setUserComment('');
                alert("Review submitted successfully!");
            } else {
                const data = await res.json();
                alert(data.error || "Failed to submit review");
            }
        } catch (error) {
            alert("Error connecting to server");
        } finally {
            setSubmittingReview(false);
        }
    };

    const hasUserReviewed = currentUser && reviews.some(r => r.userId === currentUser.id);

    return (
        <div className="pt-24 pb-20 max-w-7xl mx-auto px-4">
            {/* Back Button */}
            <button
                onClick={() => navigate(-1)}
                className="mb-6 flex items-center text-text-secondary hover:text-primary transition-colors group font-bold"
            >
                <ChevronLeft size={20} className="mr-1 group-hover:-translate-x-1 transition-transform" />
                {t.backToSearch}
            </button>

            {loading ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 animate-pulse">
                    <div className="lg:col-span-2 space-y-6">
                        <div className="h-[400px] md:h-[500px] rounded-[16px] bg-gray-200" />
                        <div className="h-10 w-1/2 bg-gray-200 rounded-xl" />
                        <div className="h-4 w-2/3 bg-gray-100 rounded" />
                        <div className="h-32 w-full bg-gray-100 rounded-2xl" />
                    </div>
                    <div className="h-[520px] rounded-[16px] bg-gray-200" />
                </div>
            ) : !turf ? (
                <div className="bg-white rounded-[24px] p-12 text-center shadow-[0_10px_25px_rgba(0,0,0,0.08)] border border-gray-100 max-w-xl mx-auto">
                    <AlertCircle size={44} className="mx-auto text-red-500 mb-3" />
                    <h2 className="text-2xl font-black italic text-text-heading mb-2">Unable to Load Turf Details</h2>
                    <p className="text-text-secondary font-bold text-sm mb-6">
                        We are temporarily unable to load {BRAND_NAME} details. Please try again shortly.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                            onClick={() => setRetryTick((prev) => prev + 1)}
                            className="inline-flex items-center px-6 py-3 bg-primary hover:bg-primary-dark text-black font-black rounded-2xl text-sm transition-all"
                        >
                            <RefreshCw size={16} className="mr-2" />
                            Try Again
                        </button>
                        <button
                            onClick={() => navigate('/')}
                            className="px-6 py-3 border border-gray-200 hover:border-primary text-text-heading font-black rounded-2xl text-sm transition-all"
                        >
                            {t.goBackHome}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                    {/* Left Content - Images & Info */}
                    <div className="lg:col-span-2 space-y-8">
                        {/* Image Carousel */}
                        <div className="relative h-[400px] md:h-[500px] rounded-[16px] overflow-hidden group shadow-[0_10px_25px_rgba(0,0,0,0.08)]">
                            <img
                                src={turf.images[activeImageIndex]}
                                className="w-full h-full object-cover transition-all duration-500"
                                alt={turf.name}
                            />

                            {/* Carousel Controls */}
                            <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 flex justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => setActiveImageIndex(prev => (prev > 0 ? prev - 1 : turf.images.length - 1))}
                                    className="w-12 h-12 rounded-full glass flex items-center justify-center hover:bg-white/20 transition-all"
                                >
                                    <ChevronLeft size={24} />
                                </button>
                                <button
                                    onClick={() => setActiveImageIndex(prev => (prev < turf.images.length - 1 ? prev + 1 : 0))}
                                    className="w-12 h-12 rounded-full glass flex items-center justify-center hover:bg-white/20 transition-all"
                                >
                                    <ChevronRight size={24} />
                                </button>
                            </div>

                            {/* Carousel Indicators */}
                            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex space-x-2">
                                {turf.images.map((_: any, idx: number) => (
                                    <button
                                        key={idx}
                                        onClick={() => setActiveImageIndex(idx)}
                                        className={`w-2 h-2 rounded-full transition-all ${idx === activeImageIndex ? 'w-8 bg-primary' : 'bg-white/40'}`}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Turf Info */}
                        <div>
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                                <h1 className="text-4xl font-black tracking-tighter italic text-text-heading">{turf.name}</h1>
                                <div className="flex items-center space-x-4">
                                    <div className="flex items-center text-yellow-600">
                                        <Star fill="currentColor" size={20} />
                                        <span className="ml-1 font-bold text-lg text-text-primary">{turf.rating}</span>
                                        <span className="ml-1 text-text-secondary font-bold">({turf.reviews} {t.reviewsLabel})</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center text-text-secondary mb-8 font-bold">
                                <MapPin size={18} className="mr-2 text-primary" />
                                <span>{turf.location}</span>
                            </div>

                            <div className="space-y-6">
                                <h3 className="text-xl font-bold text-text-heading">{t.aboutTurf}</h3>
                                <p className="text-text-primary leading-relaxed text-lg font-medium">
                                    {turf.description}
                                </p>
                            </div>

                            {/* Amenities */}
                            <div className="pt-8 border-t border-gray-100 space-y-6">
                                <h3 className="text-xl font-bold text-text-heading">{t.amenitiesLabel}</h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    {turf.amenities.map((amenity: any, idx: number) => (
                                        <div key={idx} className="flex items-center p-4 rounded-[12px] bg-white border border-gray-100 shadow-sm">
                                            <span className="text-primary mr-3">{amenity.icon}</span>
                                            <span className="text-sm font-bold text-text-primary">{t[amenity.name as keyof typeof t] || amenity.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Reviews Section */}
                            <div className="pt-8 border-t border-gray-100 space-y-6">
                                <h3 className="text-xl font-bold text-text-heading flex items-center">
                                    <Star className="text-yellow-500 mr-2" size={24} fill="currentColor" />
                                    User Reviews ({reviews.length})
                                </h3>

                                {/* Submit Review Form */}
                                {currentUser && !hasUserReviewed && (
                                    <form onSubmit={handleReviewSubmit} className="bg-gray-50 p-6 rounded-xl border border-gray-100 mb-6">
                                        <h4 className="font-bold mb-4">Leave a Review</h4>
                                        <div className="flex items-center space-x-2 mb-4">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <button
                                                    type="button"
                                                    key={star}
                                                    onClick={() => setUserRating(star)}
                                                    className="text-yellow-500 transition-transform hover:scale-110"
                                                >
                                                    <Star size={24} fill={userRating >= star ? "currentColor" : "none"} />
                                                </button>
                                            ))}
                                        </div>
                                        <textarea
                                            value={userComment}
                                            onChange={(e) => setUserComment(e.target.value)}
                                            placeholder="What did you think of this turf?"
                                            className="w-full p-3 rounded-lg border border-gray-200 mb-4 focus:outline-primary font-medium"
                                            rows={3}
                                            required
                                        />
                                        <button
                                            type="submit"
                                            disabled={submittingReview}
                                            className="bg-primary px-6 py-2 rounded-full font-bold shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50 text-black"
                                        >
                                            {submittingReview ? 'Submitting...' : 'Submit Review'}
                                        </button>
                                    </form>
                                )}

                                {currentUser && hasUserReviewed && (
                                    <div className="bg-primary/5 text-primary p-4 rounded-xl border border-primary/20 text-sm font-bold">
                                        You have already reviewed this turf. Thanks for your feedback!
                                    </div>
                                )}

                                {!currentUser && (
                                    <button onClick={() => setIsAuthModalOpen(true)} className="text-primary font-bold hover:underline">
                                        Log in to leave a review
                                    </button>
                                )}

                                {/* Reviews List */}
                                <div className="space-y-4">
                                    {reviews.length > 0 ? (
                                        reviews.map((review) => (
                                            <div key={review.id} className="p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div className="font-bold">{review.user?.name || "Anonymous"}</div>
                                                    <div className="flex">
                                                        {[...Array(5)].map((_, i) => (
                                                            <Star key={i} size={14} className={i < review.rating ? "text-yellow-500" : "text-gray-300"} fill={i < review.rating ? "currentColor" : "none"} />
                                                        ))}
                                                    </div>
                                                </div>
                                                <p className="text-text-secondary text-sm font-medium">{review.comment}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-text-secondary italic">No reviews yet. Be the first to review!</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Content - Booking Sidebar */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-28 bg-white p-8 rounded-[16px] shadow-[0_10px_25px_rgba(0,0,0,0.08)]">
                            <div className="flex items-baseline justify-between mb-8">
                                <span className="text-2xl font-black text-primary italic">
                                    {turf.slotPrices && Object.keys(turf.slotPrices).length > 0
                                        ? `Starting from ₹${Math.min(...Object.values(turf.slotPrices).map(p => Number(p)))}`
                                        : `₹${turf.pricePerHour || turf.price}`
                                    }
                                </span>
                                <span className="text-text-secondary font-bold">{t.perHour}</span>
                            </div>

                            {/* BOGO Offer Banner */}
                            {bogoOffer?.hasBogo && (
                                <div className="mb-6 p-4 rounded-[16px] bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 shadow-sm animate-fade-in">
                                    <div className="flex items-center space-x-2 text-amber-900 font-black text-sm mb-1">
                                        <span className="text-base">🎉</span>
                                        <span>BUY 1 GET 1 OFFER TODAY!</span>
                                    </div>
                                    <p className="text-xs font-bold text-amber-800/90 leading-relaxed">
                                        Book 1 slot and get 1 additional slot FREE.
                                    </p>
                                    {selectedSlots.length === 0 && (
                                        <div className="mt-2 text-xs font-bold text-amber-900 italic">
                                            👉 Select your first slot to continue.
                                        </div>
                                    )}
                                    {selectedSlots.length === 1 && (
                                        <div className="mt-2 text-xs font-black text-emerald-800 bg-emerald-100/80 p-2 rounded-xl border border-emerald-200">
                                            🎉 First slot selected ({selectedSlots[0]}). Select 1 more available slot FREE!
                                        </div>
                                    )}
                                    {selectedSlots.length >= 2 && (
                                        <div className="mt-2 text-xs font-black text-emerald-900 bg-emerald-100/90 p-2.5 rounded-xl border border-emerald-200 flex justify-between items-center">
                                            <span>🎁 BOGO Applied! ({selectedSlots[1]} is FREE)</span>
                                            <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[10px]">FREE</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Date Selection */}
                            <div className="space-y-4 mb-8">
                                <label className="text-sm font-black text-text-description uppercase tracking-widest flex items-center">
                                    <CalendarIcon size={16} className="mr-2" />
                                    {t.selectDate}
                                </label>
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => {
                                        const nextDate = e.target.value;
                                        if (!nextDate || nextDate < minIstDate) {
                                            setSelectedDate(minIstDate);
                                            setSlotNotice('Past dates cannot be selected. Showing today\'s available slots.');
                                        } else {
                                            setSelectedDate(nextDate);
                                            setSlotNotice(null);
                                        }
                                        setSelectedSlots([]);
                                        setSlotTimers({});
                                    }}
                                    min={minIstDate}
                                    className="w-full bg-white border border-gray-100 rounded-[12px] px-6 py-4 text-text-primary focus:border-primary outline-none transition-colors font-bold shadow-sm"
                                />
                            </div>

                            {slotNotice && (
                                <div className="mb-6 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-start space-x-2">
                                    <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                                    <span>{slotNotice}</span>
                                </div>
                            )}

                            {/* Slot Selection */}
                            <div className="space-y-4 mb-8">
                                <label className="text-sm font-black text-text-description uppercase tracking-widest flex items-center">
                                    <Clock size={16} className="mr-2" />
                                    {t.selectSlot}
                                </label>
                                <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                    {dynamicSlots.map((slot: { time: string; status: SlotUiStatus }, idx: number) => {
                                        const isDisabled = slot.status !== 'available';
                                        const isSelected = !isDisabled && selectedSlots.includes(slot.time);
                                        const isFreeSlot = isBogoActive && slot.time === freeSlot;
                                        const pctDiscount = getSlotDiscount(slot.time);
                                        const isPercentageDiscounted = !isBogoActive && pctDiscount > 0;
                                        const finalPrice = getDiscountedSlotPrice(slot.time);

                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                disabled={isDisabled}
                                                tabIndex={isDisabled ? -1 : 0}
                                                aria-disabled={isDisabled}
                                                onClick={() => toggleSlot(slot.time)}
                                                className={`w-full px-6 py-4 rounded-xl text-sm font-bold border transition-all flex justify-between items-center group relative overflow-hidden ${slot.status === 'booked'
                                                    ? 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed line-through opacity-70'
                                                    : slot.status === 'blocked'
                                                        ? 'bg-rose-50 border-rose-200 text-rose-700 cursor-not-allowed line-through opacity-90'
                                                        : slot.status === 'expired' || slot.status === 'started'
                                                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-75'
                                                            : isSelected
                                                                ? isFreeSlot
                                                                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-md'
                                                                    : 'bg-primary border-primary text-black'
                                                                : 'bg-white border-gray-100 text-text-primary hover:border-primary/50 shadow-sm mb-1'
                                                    }`}
                                            >
                                                <div className="flex flex-col items-start text-left">
                                                    <span className={`text-sm font-bold ${slot.status === 'expired' || slot.status === 'started' ? 'line-through' : ''}`}>{slot.time}</span>
                                                    {slot.status === 'available' ? (
                                                        <span className={`text-xs mt-0.5 font-extrabold ${isFreeSlot ? 'text-white' : isSelected ? 'text-black/70' : 'text-primary'}`}>
                                                            {isFreeSlot ? (
                                                                'FREE (BOGO Offer)'
                                                            ) : isPercentageDiscounted ? (
                                                                <span className="flex items-center space-x-1">
                                                                    <span className="line-through text-gray-400 font-semibold mr-1">₹{getSlotPrice(slot.time)}</span>
                                                                    <span className={isSelected ? 'text-black font-black' : 'text-emerald-600 font-black'}>₹{finalPrice}</span>
                                                                </span>
                                                            ) : (
                                                                `₹${getSlotPrice(slot.time)}`
                                                            )}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[11px] mt-0.5 font-bold uppercase tracking-wider">
                                                            {slot.status === 'booked'
                                                                ? 'Booked'
                                                                : slot.status === 'blocked'
                                                                    ? 'Unavailable'
                                                                    : slot.status === 'started'
                                                                        ? 'Already Started'
                                                                        : 'Expired'}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center space-x-2">
                                                    {isPercentageDiscounted && !isFreeSlot && slot.status === 'available' && (
                                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-black shadow-sm">
                                                            {pctDiscount}% OFF
                                                        </span>
                                                    )}

                                                    {isSelected && (
                                                        <div className="flex items-center space-x-2 bg-black/10 px-3 py-1 rounded-full">
                                                            {isFreeSlot ? (
                                                                <span className="text-xs font-black tracking-wider uppercase text-white">FREE</span>
                                                            ) : (
                                                                <>
                                                                    <Timer size={14} className="animate-pulse" />
                                                                    <span className="text-xs font-black">{formatTimer(slotTimers[slot.time])}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Total Price Breakdown */}
                            {selectedSlots.length > 0 && (
                                <div className="space-y-3 mb-8 p-4 rounded-[12px] bg-primary/5 border border-primary/10 animate-fade-in">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-text-secondary font-bold">{t.rentalFee} ({selectedSlots.length} {selectedSlots.length > 1 ? t.slots : t.slot})</span>
                                        <span className="text-text-primary font-black">₹{rawSelectedTotal}</span>
                                    </div>

                                    {isBogoActive && freeSlotPrice > 0 && (
                                        <div className="flex justify-between text-sm text-emerald-600 font-bold bg-emerald-50/80 p-2 rounded-lg border border-emerald-100">
                                            <span className="flex items-center">🎁 Buy 1 Get 1 Offer</span>
                                            <span className="font-black">-₹{freeSlotPrice}</span>
                                        </div>
                                    )}

                                    {!isBogoActive && totalPercentageDiscount > 0 && (
                                        <div className="flex justify-between text-sm text-emerald-600 font-bold bg-emerald-50/80 p-2 rounded-lg border border-emerald-100">
                                            <span className="flex items-center">🏷️ Slot Discount</span>
                                            <span className="font-black">-₹{totalPercentageDiscount}</span>
                                        </div>
                                    )}

                                    <div className="flex justify-between text-sm">
                                        <span className="text-text-secondary font-bold">{t.serviceFee}</span>
                                        <span className="text-text-primary font-black">₹50</span>
                                    </div>
                                    <div className="pt-3 border-t border-primary/10 flex justify-between font-bold text-lg">
                                        <span className="text-text-primary">{t.total}</span>
                                        <span className="text-primary italic font-black">₹{calculateSelectedTotal() + 50}</span>
                                    </div>
                                </div>
                            )}

                            <button
                                disabled={selectedSlots.length === 0}
                                onClick={handleBook}
                                className="w-full py-5 bg-primary disabled:bg-gray-100 disabled:text-gray-400 hover:bg-primary-dark text-black font-black rounded-3xl transition-all shadow-lg shadow-primary/20 active:scale-[0.98]"
                            >
                                {t.bookButton} {selectedSlots.length > 0 ? `${selectedSlots.length} ${selectedSlots.length > 1 ? t.slots : t.slot}` : t.slot}
                            </button>

                            <p className="mt-4 text-center text-xs text-gray-500 font-bold">
                                {t.slotsHeldMsg}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <AuthModal
                isOpen={isAuthModalOpen}
                onClose={() => setIsAuthModalOpen(false)}
                onSuccess={() => {
                    setIsAuthModalOpen(false);
                    // Automatically proceed to checkout after successful login
                    navigate('/checkout', { state: { turfId: id, slots: selectedSlots, date: selectedDate } });
                }}
            />
        </div>
    );
};

export default TurfDetail;
