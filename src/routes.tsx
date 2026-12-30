import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';

// Eager Home route for fast initial LCP
import Home from './pages/Home/index';

// Lazy-loaded secondary routes
const AllTurfs = lazy(() => import('./pages/AllTurfs/index'));
const TurfDetail = lazy(() => import('./pages/TurfDetail/index'));
const Checkout = lazy(() => import('./pages/Checkout/index'));
const MyBookings = lazy(() => import('./pages/MyBookings/index'));
const Notifications = lazy(() => import('./pages/Notifications/index'));
const PaymentOptions = lazy(() => import('./pages/PaymentOptions/index'));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess/index'));
const BookingDetails = lazy(() => import('./pages/BookingDetails'));
const Tournaments = lazy(() => import('./pages/Tournaments/index'));
const TournamentDetail = lazy(() => import('./pages/TournamentDetail/index'));
const MyTournaments = lazy(() => import('./pages/MyTournaments/index'));

// Auth Pages
const Login = lazy(() => import('./pages/auth/Login/index'));
const Register = lazy(() => import('./pages/auth/Register/index'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword/index'));
const EmailVerification = lazy(() => import('./pages/auth/EmailVerification/index'));
const OTPVerification = lazy(() => import('./pages/auth/OTPVerification/index'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword/index'));

// Settings & Static Pages
const Settings = lazy(() => import('./pages/Settings/index'));
const AboutUs = lazy(() => import('./pages/StaticPages'));
const PrivacyPolicy = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.PrivacyPolicy })));
const TermsConditions = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.TermsConditions })));

const RouteFallback = () => (
    <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
    </div>
);

const AppRoutes: React.FC = () => {
    return (
        <Suspense fallback={<RouteFallback />}>
            <Routes>
                {/* Auth Routes */}
                <Route element={<AuthLayout />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/email-verification" element={<EmailVerification />} />
                    <Route path="/otp-verification" element={<OTPVerification />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                </Route>

                {/* Main Routes */}
                <Route element={<MainLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/all-turfs" element={<AllTurfs />} />
                    <Route path="/turf/:id" element={<TurfDetail />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route path="/bookings" element={<MyBookings />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/notifications" element={<Notifications />} />
                    <Route path="/payment-options" element={<PaymentOptions />} />
                    <Route path="/payment-success" element={<PaymentSuccess />} />
                    <Route path="/booking-details/:bookingId" element={<BookingDetails />} />
                    <Route path="/tournaments" element={<Tournaments />} />
                    <Route path="/tournaments/:id" element={<TournamentDetail />} />
                    <Route path="/my-tournaments" element={<MyTournaments />} />

                    {/* Static Pages */}
                    <Route path="/about" element={<AboutUs />} />
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<TermsConditions />} />
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    );
};

export default AppRoutes;
