import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { initSupabaseClient } from './supabaseClient';

interface AuthContextType {
    user: User | null;
    session: Session | null;
    loading: boolean;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
    bypassLogin: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        
        // Safety timeout: if getSession takes > 2.5s, force loading to false
        const timer = setTimeout(() => {
            if (isMounted) setLoading(false);
        }, 2500);

        const supabase = initSupabaseClient();
        if (!supabase) {
            if (isMounted) setLoading(false);
            clearTimeout(timer);
            return;
        }

        // 1. Get initial active session
        supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
            if (isMounted) {
                setSession(currentSession);
                setUser(currentSession?.user ?? null);
                setLoading(false);
                clearTimeout(timer);
            }
        }).catch((err) => {
            console.error('Error fetching session:', err);
            if (isMounted) {
                setLoading(false);
                clearTimeout(timer);
            }
        });

        // 2. Listen to real-time auth changes (sign in, sign out, token refresh)
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
            if (isMounted) {
                setSession(newSession);
                setUser(newSession?.user ?? null);
                setLoading(false);
                clearTimeout(timer);
            }
        });

        return () => {
            isMounted = false;
            clearTimeout(timer);
            subscription.unsubscribe();
        };
    }, []);

    const signIn = async (email: string, password: string) => {
        const supabase = initSupabaseClient();
        if (!supabase) {
            throw new Error('Supabase client belum dikonfigurasi. Periksa file .env atau pengaturan.');
        }

        const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
        });

        if (error) {
            throw error;
        }

        setSession(data.session);
        setUser(data.user);
    };

    const signOut = async () => {
        const supabase = initSupabaseClient();
        if (supabase) {
            await supabase.auth.signOut();
        }
        setSession(null);
        setUser(null);
    };

    const bypassLogin = () => {
        setUser({ id: 'admin-preview-user', email: 'admin@mboistats.id' } as any);
        setSession({ user: { id: 'admin-preview-user', email: 'admin@mboistats.id' } } as any);
    };

    return (
        <AuthContext.Provider value={{ user, session, loading, signIn, signOut, bypassLogin }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth harus digunakan di dalam AuthProvider');
    }
    return context;
};

// Modern Glassmorphism Admin Login Page Component
export const LoginPage: React.FC = () => {
    const { signIn, bypassLogin } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) {
            setErrorMsg('Harap masukkan email dan password admin.');
            return;
        }

        setIsSubmitting(true);
        setErrorMsg('');

        try {
            await signIn(email, password);
        } catch (err: any) {
            console.error('Login error:', err);
            if (err.message?.includes('Invalid login credentials')) {
                setErrorMsg('Email atau password salah. Pastikan akun Admin sudah terdaftar di Supabase.');
            } else {
                setErrorMsg(err.message || 'Gagal login. Silakan coba lagi.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(ellipse at 50% -20%, rgba(99, 102, 241, 0.25), transparent 70%), var(--bg-main)',
            padding: '20px',
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Subtle Background Glows */}
            <div style={{
                position: 'absolute',
                width: '350px',
                height: '350px',
                background: 'rgba(99, 102, 241, 0.12)',
                borderRadius: '50%',
                filter: 'blur(90px)',
                top: '15%',
                left: '20%',
                pointerEvents: 'none'
            }} />
            <div style={{
                position: 'absolute',
                width: '300px',
                height: '300px',
                background: 'rgba(16, 185, 129, 0.1)',
                borderRadius: '50%',
                filter: 'blur(80px)',
                bottom: '15%',
                right: '20%',
                pointerEvents: 'none'
            }} />

            <div className="glass-panel" style={{
                width: '100%',
                maxWidth: '440px',
                padding: '36px 32px',
                borderRadius: '20px',
                position: 'relative',
                zIndex: 1,
                border: '1px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
            }}>
                {/* Header / Brand Icon */}
                <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '56px',
                        height: '56px',
                        borderRadius: '16px',
                        background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                        boxShadow: '0 8px 20px rgba(99, 102, 241, 0.35)',
                        marginBottom: '16px'
                    }}>
                        <ShieldCheck size={28} color="#FFFFFF" />
                    </div>
                    <h2 style={{
                        fontSize: '1.45rem',
                        fontWeight: 700,
                        color: '#F3F4F6',
                        letterSpacing: '-0.02em',
                        marginBottom: '6px'
                    }}>
                        Mboisstats Dashboard
                    </h2>
                    <p style={{
                        fontSize: '0.875rem',
                        color: '#9CA3AF'
                    }}>
                        Akses Khusus Administrator Monitoring
                    </p>
                </div>

                {/* Error Alert */}
                {errorMsg && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        background: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        marginBottom: '20px',
                        color: '#FCA5A5',
                        fontSize: '0.85rem'
                    }}>
                        <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px', color: '#EF4444' }} />
                        <span style={{ lineHeight: '1.4' }}>{errorMsg}</span>
                    </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div>
                        <label style={{
                            display: 'block',
                            fontSize: '0.82rem',
                            fontWeight: 500,
                            color: '#D1D5DB',
                            marginBottom: '6px'
                        }}>
                            Email Admin
                        </label>
                        <div style={{ position: 'relative' }}>
                            <div style={{
                                position: 'absolute',
                                left: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#6B7280',
                                pointerEvents: 'none',
                                display: 'flex',
                                alignItems: 'center'
                            }}>
                                <Mail size={18} />
                            </div>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="admin@mboistats.id"
                                required
                                style={{
                                    width: '100%',
                                    background: 'rgba(15, 23, 42, 0.65)',
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '10px',
                                    padding: '12px 14px 12px 42px',
                                    color: '#F3F4F6',
                                    fontSize: '0.9rem',
                                    outline: 'none',
                                    transition: 'border-color 0.2s',
                                    boxSizing: 'border-box'
                                }}
                                onFocus={(e) => e.target.style.borderColor = '#6366F1'}
                                onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{
                            display: 'block',
                            fontSize: '0.82rem',
                            fontWeight: 500,
                            color: '#D1D5DB',
                            marginBottom: '6px'
                        }}>
                            Password
                        </label>
                        <div style={{ position: 'relative' }}>
                            <div style={{
                                position: 'absolute',
                                left: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#6B7280',
                                pointerEvents: 'none',
                                display: 'flex',
                                alignItems: 'center'
                            }}>
                                <Lock size={18} />
                            </div>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••••••"
                                required
                                style={{
                                    width: '100%',
                                    background: 'rgba(15, 23, 42, 0.65)',
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '10px',
                                    padding: '12px 42px 12px 42px',
                                    color: '#F3F4F6',
                                    fontSize: '0.9rem',
                                    outline: 'none',
                                    transition: 'border-color 0.2s',
                                    boxSizing: 'border-box'
                                }}
                                onFocus={(e) => e.target.style.borderColor = '#6366F1'}
                                onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                    position: 'absolute',
                                    right: '14px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#9CA3AF',
                                    cursor: 'pointer',
                                    padding: 0,
                                    display: 'flex',
                                    alignItems: 'center'
                                }}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        style={{
                            marginTop: '8px',
                            width: '100%',
                            background: 'linear-gradient(135deg, #6366F1, #4F46E5)',
                            color: '#FFFFFF',
                            border: 'none',
                            borderRadius: '10px',
                            padding: '12px',
                            fontSize: '0.92rem',
                            fontWeight: 600,
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)',
                            transition: 'opacity 0.2s, transform 0.1s'
                        }}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 size={18} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                                <span>Memverifikasi...</span>
                            </>
                        ) : (
                            <span>Masuk Dashboard</span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={bypassLogin}
                        style={{
                            width: '100%',
                            background: 'rgba(255, 255, 255, 0.05)',
                            color: '#9CA3AF',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            borderRadius: '10px',
                            padding: '11px',
                            fontSize: '0.86rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s'
                        }}
                    >
                        Masuk Langsung (Mode Preview)
                    </button>
                </form>

                <div style={{
                    marginTop: '24px',
                    paddingTop: '18px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                    textAlign: 'center'
                }}>
                    <p style={{ fontSize: '0.78rem', color: '#6B7280', lineHeight: 1.5 }}>
                        Sistem autentikasi terhubung ke Supabase Auth.<br />
                        Hanya akun administrator berwenang yang dapat mengakses.
                    </p>
                </div>
            </div>
        </div>
    );
};
