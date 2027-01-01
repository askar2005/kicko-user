import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquare, X, Send, Bot, Sparkles, Phone } from 'lucide-react';
import { ANT_TURF_ID, API_BASE_URL, BRAND_NAME } from '../../lib/turfConfig';

interface Message {
    id: string;
    text: string;
    sender: 'ai' | 'user';
    isTyping?: boolean;
}

const AIAssistant: React.FC = () => {
    const location = useLocation();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputText, setInputText] = useState('');
    const [turf, setTurf] = useState<any | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const hasFetchedTurfRef = useRef(false);
    const shouldHideAssistant = ['/checkout', '/payment-options', '/payment-success'].includes(location.pathname);

    useEffect(() => {
        if (!isOpen || !ANT_TURF_ID || hasFetchedTurfRef.current) return;
        hasFetchedTurfRef.current = true;
        const controller = new AbortController();
        const fetchTurf = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/api/turfs/${ANT_TURF_ID}`, {
                    signal: controller.signal,
                });
                if (res.ok) {
                    const data = await res.json();
                    setTurf(data);
                }
            } catch (e: any) {
                if (e?.name !== 'AbortError') {
                    console.error('Assistant could not fetch turf details', e);
                    hasFetchedTurfRef.current = false;
                }
            }
        };
        fetchTurf();
        return () => controller.abort();
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && messages.length === 0) {
            setMessages([
                {
                    id: Date.now().toString(),
                    text: `Hello! Welcome to ${BRAND_NAME}. Ask me about slot timings, pricing, location, facilities, or how to book online!`,
                    sender: 'ai',
                }
            ]);
        }
    }, [isOpen, messages.length]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSend = () => {
        if (!inputText.trim()) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            text: inputText,
            sender: 'user',
        };

        setMessages(prev => [...prev, userMsg]);
        setInputText('');

        const aiTypingMsgId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, { id: aiTypingMsgId, text: '...', sender: 'ai', isTyping: true }]);

        setTimeout(() => {
            const aiResponse = generateAIResponse(userMsg.text);
            setMessages(prev =>
                prev.map(msg => msg.id === aiTypingMsgId ? { ...msg, text: aiResponse, isTyping: false } : msg)
            );
        }, 500);
    };

    const generateAIResponse = (input: string): string => {
        const lowerInput = input.toLowerCase();

        if (lowerInput.includes('price') || lowerInput.includes('rate') || lowerInput.includes('cost') || lowerInput.includes('fee')) {
            if (turf?.pricePerHour) {
                return `Slots at ${turf.name || BRAND_NAME} start from Rs.${turf.pricePerHour}/hr (dynamic slot pricing may vary by time). Click "Book Now" to view exact prices for each slot.`;
            }
            return `Open the ${BRAND_NAME} booking page to view live pricing for each available time slot.`;
        }

        if (lowerInput.includes('location') || lowerInput.includes('address') || lowerInput.includes('where') || lowerInput.includes('map')) {
            const address = [turf?.location, turf?.area, turf?.city].filter(Boolean).join(', ');
            if (address) {
                return `${turf?.name || BRAND_NAME} is located at: ${address}.`;
            }
            return `Visit the ${BRAND_NAME} details page for location details.`;
        }

        if (lowerInput.includes('facilit') || lowerInput.includes('amenit') || lowerInput.includes('sport') || lowerInput.includes('parking')) {
            const parts: string[] = [];
            if (turf?.sportType) parts.push(`Sports: ${turf.sportType}`);
            if (turf?.amenities) parts.push(`Facilities: ${turf.amenities}`);
            if (parts.length > 0) {
                return `${turf?.name || BRAND_NAME} offers — ${parts.join(' | ')}.`;
            }
            return `Check the ${BRAND_NAME} overview or details page for available sports and amenities.`;
        }

        if (lowerInput.includes('book') || lowerInput.includes('slot') || lowerInput.includes('time') || lowerInput.includes('available')) {
            return `You can check live slot availability and book directly by clicking "Book Now" on the homepage or visiting the ${BRAND_NAME} details page.`;
        }

        if (lowerInput.includes('pay') || lowerInput.includes('upi') || lowerInput.includes('card') || lowerInput.includes('razorpay')) {
            return `We support UPI, Cards, and Netbanking via Razorpay for instant booking confirmation at ${BRAND_NAME}.`;
        }

        return `I can help you with ${BRAND_NAME} slot availability, pricing, location, facilities, tournaments, and payments. What would you like to know?`;
    };

    if (shouldHideAssistant) {
        return null;
    }

    return (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-center gap-3">
            {!isOpen && (
                <>
                    <a
                        href="tel:+919003308822"
                        aria-label={`Call ${BRAND_NAME} at 9003308822`}
                        title="Call 9003308822"
                        className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all border-4 border-white"
                    >
                        <Phone size={20} />
                    </a>
                    <button
                        onClick={() => setIsOpen(true)}
                        className="relative w-14 h-14 sm:w-16 sm:h-16 bg-primary text-black rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all group border-4 border-white"
                        title={`Chat with ${BRAND_NAME} Support`}
                    >
                        <MessageSquare size={26} className="group-hover:rotate-12 transition-transform" />
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-black rounded-full flex items-center justify-center">
                            <Sparkles size={10} className="text-primary animate-pulse" />
                        </span>
                    </button>
                </>
            )}

            {isOpen && (
                <div className="w-[calc(100vw-2rem)] sm:w-96 h-[min(500px,75svh)] bg-white rounded-[24px] shadow-2xl border border-gray-100 flex flex-col overflow-hidden animate-fade-in-up">
                    <div className="bg-primary p-5 flex items-center justify-between border-b border-primary-dark/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center">
                                <Bot size={22} className="text-primary" />
                            </div>
                            <div>
                                <h3 className="font-black italic text-black">{BRAND_NAME} Support</h3>
                                <div className="flex items-center space-x-1.5">
                                    <span className="w-2 h-2 bg-green-900 rounded-full animate-pulse" />
                                    <span className="text-[10px] font-black uppercase tracking-widest text-black/80">Online</span>
                                </div>
                            </div>
                        </div>
                        <button
                            onClick={() => setIsOpen(false)}
                            className="p-2 bg-black/10 hover:bg-black/20 rounded-full transition-colors text-black"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
                        {messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                            >
                                <div
                                    className={`max-w-[85%] rounded-[18px] px-4 py-3 text-sm font-medium shadow-sm leading-relaxed ${
                                        msg.sender === 'user'
                                            ? 'bg-primary text-black font-bold rounded-br-none'
                                            : 'bg-white text-text-primary border border-gray-100 rounded-bl-none'
                                    }`}
                                >
                                    {msg.isTyping ? (
                                        <div className="flex space-x-1 py-1">
                                            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                                            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                                            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                                        </div>
                                    ) : (
                                        <div>{msg.text}</div>
                                    )}
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-4 bg-white border-t border-gray-100 flex items-center space-x-2">
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder={`Ask about ${BRAND_NAME}...`}
                            className="flex-1 bg-gray-50 border border-gray-100 rounded-full px-4 py-2.5 text-sm outline-none focus:border-primary font-bold text-text-primary"
                        />
                        <button
                            onClick={handleSend}
                            disabled={!inputText.trim()}
                            className="w-10 h-10 bg-primary hover:bg-primary-dark text-black rounded-full flex items-center justify-center transition-all disabled:opacity-50"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AIAssistant;
