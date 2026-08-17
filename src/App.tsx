import React, { useState, useEffect, useCallback } from 'react';
import { 
  LayoutDashboard, 
  Database, 
  Smartphone, 
  Terminal, 
  Settings, 
  RefreshCw, 
  LogOut, 
  Users, 
  Apple, 
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell,
  BarChart,
  Bar
} from 'recharts';
import { 
  initSupabaseClient, 
  getSupabaseCredentials, 
  saveSupabaseCredentials, 
  clearSupabaseCredentials 
} from './supabaseClient';
import { AuthProvider, useAuth, LoginPage } from './auth';

// Types for Logs
interface ActivityLog {
  id: string;
  device_id: string;
  action_type: string;
  sector_category: string;
  item_name: string;
  platform: string;
  user_id?: string | null;
  cover_url?: string | null;
  content_url?: string | null;
  created_at: string;
}

// Mock/Demo logs for visualization
const GENERATE_MOCK_LOGS = (): ActivityLog[] => {
  const sectors = ['kependudukan', 'kemiskinan', 'inflasi', 'ipm', 'kesejahteraan', 'ketenagakerjaan', 'pertanian', 'kontak', 'berita', 'infografis', 'publikasi'];
  const actions = ['view_page', 'view_pdf', 'download_file', 'click_contact', 'click_contact_menu', 'click_temukan_brs', 'click_temukan_infografis', 'click_temukan_publikasi'];
  const items: Record<string, string[]> = {
    kependudukan: ['Penduduk Menurut Jenis Kelamin 2025', 'Penduduk Kecamatan Sukun 2025', 'Penduduk Klojen 2025'],
    kemiskinan: ['Tingkat Kemiskinan Kota Malang 2024', 'Indeks Kedalaman Kemiskinan 2024'],
    inflasi: ['Laju Inflasi Bulanan', 'Deteksi Dini Inflasi 2025', 'Inflasi Tahunan Kota Malang'],
    ipm: ['Indeks Pembangunan Manusia 2025', 'Harapan Lama Sekolah 2025', 'Rata-Rata Lama Sekolah'],
    kesejahteraan: ['Gini Rasio Kota Malang 2024', 'Pengeluaran Perkapita 2024'],
    ketenagakerjaan: ['Tingkat Pengangguran Terbuka 2025', 'Partisipasi Angkatan Kerja'],
    pertanian: ['Produksi Padi & Beras Kota Malang 2024', 'Luas Panen Padi 2024'],
    kontak: ['Alamat BPS Malang', 'Telepon BPS Malang', 'Email BPS Malang', 'WhatsApp BPS Malang', 'Instagram BPS Malang', 'Website BPS Malang', 'Informasi Pelayanan', 'Tentang Kami', 'Galeri InovaZI', 'Pengaduan', 'Feedback'],
    berita: ['Temukan Berita lainnya', 'Indeks Ketimpangan Gender Kota Malang'],
    infografis: ['Temukan Infografis lainnya', 'Visualisasi IPM Malang'],
    publikasi: ['Temukan Publikasi lainnya', 'Katalog Publikasi Malang 2025']
  };
  
  const platforms = ['android', 'ios'];
  const logs: ActivityLog[] = [];
  const now = new Date();
  
  for (let i = 0; i < 40; i++) {
    const time = new Date(now.getTime() - i * 15 * 60000); // interval 15 mins
    const sector = sectors[Math.floor(Math.random() * sectors.length)];
    const action = actions[Math.floor(Math.random() * actions.length)];
    const sectorItems = items[sector];
    const item = sectorItems[Math.floor(Math.random() * sectorItems.length)];
    const platform = platforms[Math.floor(Math.random() * platforms.length)];
    const deviceId = `dev-${Math.floor(Math.random() * 8) + 100}`;
    
    logs.push({
      id: `mock-${i}`,
      device_id: deviceId,
      action_type: action,
      sector_category: sector,
      item_name: item,
      platform: platform,
      user_id: Math.random() > 0.7 ? `user-${Math.floor(Math.random() * 5) + 1}` : null,
      created_at: time.toISOString()
    });
  }
  return logs;
};

const COLORS = ['#6366F1', '#10B981', '#EC4899', '#F59E0B', '#3B82F6', '#8B5CF6', '#EF4444'];

function DashboardContent() {
  const { user, session, loading: authLoading, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'logs' | 'settings'>('overview');
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  
  // Month & Year Filter state
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Settings Form State
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Fetch logs for specific month and year
  const fetchLogsForMonth = async (month: number, year: number) => {
    if (isDemoMode) {
      setLogs(GENERATE_MOCK_LOGS());
      return;
    }
    const supabase = initSupabaseClient();
    if (!supabase) return;
    
    setLoading(true);
    setErrorMsg('');
    try {
      const startDate = new Date(year, month, 1).toISOString();
      const endDate = new Date(year, month + 1, 1).toISOString();
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .gte('created_at', startDate)
        .lt('created_at', endDate)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setLogs(data || []);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal mengambil log aktivitas bulanan.');
    } finally {
      setLoading(false);
    }
  };

  // Load configuration initially
  useEffect(() => {
    const creds = getSupabaseCredentials();
    if (creds.isConfigured) {
      setSbUrl(creds.url);
      setSbKey(creds.key);
      handleConnect(creds.url, creds.key);
    } else {
      setIsDemoMode(true);
      setLogs(GENERATE_MOCK_LOGS());
    }
  }, []);

  // Fetch monthly logs when connection status or date filter changes
  useEffect(() => {
    if (isConnected && !isDemoMode) {
      fetchLogsForMonth(selectedMonth, selectedYear);
    } else if (isDemoMode) {
      setLogs(GENERATE_MOCK_LOGS());
    }
  }, [selectedMonth, selectedYear, isConnected, isDemoMode]);

  const handleConnect = async (url: string, key: string) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    
    try {
      if (!url.startsWith('https://') || key.length < 20) {
        throw new Error('Supabase URL harus valid dan Anon Key tidak boleh kosong.');
      }
      
      const supabase = initSupabaseClient();
      if (!supabase) {
        saveSupabaseCredentials(url, key);
      }
      
      const activeClient = initSupabaseClient();
      if (!activeClient) throw new Error('Inisialisasi Supabase client gagal.');
      
      // Initial fetch test
      const startDate = new Date(selectedYear, selectedMonth, 1).toISOString();
      const endDate = new Date(selectedYear, selectedMonth + 1, 1).toISOString();
      const { data, error } = await activeClient
        .from('activity_logs')
        .select('*')
        .gte('created_at', startDate)
        .lt('created_at', endDate)
        .order('created_at', { ascending: false });
         
      if (error) {
        if (error.code === 'P0001' || error.message.includes('relation "public.activity_logs" does not exist')) {
          setIsConnected(true);
          setIsDemoMode(false);
          setLogs([]);
          setSuccessMsg('Terhubung ke Supabase! Catatan: Tabel "activity_logs" belum dibuat. Harap jalankan script SQL di panel Supabase.');
          saveSupabaseCredentials(url, key);
          setLoading(false);
          return;
        }
        throw error;
      }
      
      setIsConnected(true);
      setIsDemoMode(false);
      setLogs(data || []);
      saveSupabaseCredentials(url, key);
      setSuccessMsg('Koneksi Supabase berhasil terjalin!');
      
      // Setup Realtime Listener
      const channel = activeClient
        .channel('activity_logs_realtime')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'activity_logs' },
          (payload) => {
            const newLog = payload.new as ActivityLog;
            const logDate = new Date(newLog.created_at);
            if (logDate.getMonth() === selectedMonth && logDate.getFullYear() === selectedYear) {
              setLogs((prevLogs) => [newLog, ...prevLogs.filter(l => l.id !== newLog.id)]);
            }
          }
        )
        .subscribe();
        
      return () => {
        activeClient.removeChannel(channel);
      };
      
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal terhubung ke Supabase. Periksa kembali URL dan API Key.');
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    clearSupabaseCredentials();
    setIsConnected(false);
    setIsDemoMode(true);
    setLogs(GENERATE_MOCK_LOGS());
    setSuccessMsg('Koneksi dihapus. Mode demo diaktifkan.');
  };

  const handleExportCSV = () => {
    if (logs.length === 0) return;
    
    const headers = ['Waktu', 'Device ID', 'User ID (SSO)', 'Platform', 'Kategori Sektoral', 'Nama Item', 'Aksi', 'Cover URL', 'Content URL'];
    const rows = logs.map(log => [
      new Date(log.created_at).toLocaleString(),
      log.device_id,
      log.user_id || 'Anonymous',
      log.platform.toUpperCase(),
      log.sector_category.toUpperCase(),
      log.item_name,
      log.action_type,
      log.cover_url || '',
      log.content_url || ''
    ]);
    
    // Using BOM to support UTF-8 in Excel
    const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.map(val => `"${val.toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    link.setAttribute('download', `mboistats_logs_${monthNames[selectedMonth]}_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper stats computation
  const totalHits = logs.length;
  const activeDevices = new Set(logs.map(log => log.device_id)).size;
  const androidHits = logs.filter(log => log.platform.toLowerCase() === 'android').length;
  const iosHits = logs.filter(log => log.platform.toLowerCase() === 'ios').length;

  // Chart data formatting: Sector categories distribution
  const getSectorChartData = useCallback(() => {
    const counts: Record<string, number> = {};
    logs.forEach(log => {
      const cat = log.sector_category.toUpperCase();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.keys(counts).map(key => ({
      name: key,
      value: counts[key]
    }));
  }, [logs]);

  // Chart data formatting: Traffic over time (last 24 hours aggregated or just points)
  const getTrafficChartData = useCallback(() => {
    const hourlyCounts: Record<string, number> = {};
    
    // Sort logs ascending for time chart
    const sortedLogs = [...logs].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    
    sortedLogs.forEach(log => {
      const date = new Date(log.created_at);
      const timeLabel = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      hourlyCounts[timeLabel] = (hourlyCounts[timeLabel] || 0) + 1;
    });
    
    return Object.keys(hourlyCounts).map(time => ({
      time,
      hits: hourlyCounts[time]
    })).slice(-15); // Show last 15 active time intervals
  }, [logs]);

  // Chart data formatting: Action type counts
  const getActionChartData = useCallback(() => {
    const counts: Record<string, number> = {};
    logs.forEach(log => {
      counts[log.action_type] = (counts[log.action_type] || 0) + 1;
    });
    return Object.keys(counts).map(key => ({
      action: key,
      jumlah: counts[key]
    }));
  }, [logs]);

  if (authLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-main)',
        color: '#6366F1'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          <RefreshCw size={36} style={{ animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: '0.95rem', color: '#9CA3AF' }}>Memeriksa sesi login Administrator...</span>
        </div>
      </div>
    );
  }

  if (!session || !user) {
    return <LoginPage />;
  }

  return (
    <div className="dashboard-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <Database size={28} className="text-indigo-400" />
          <span>MBOISTATS+</span>
        </div>
        
        <ul className="sidebar-menu">
          <li>
            <a 
              className={`sidebar-item ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <LayoutDashboard />
              Overview
            </a>
          </li>
          <li>
            <a 
              className={`sidebar-item ${activeTab === 'logs' ? 'active' : ''}`}
              onClick={() => setActiveTab('logs')}
            >
              <Terminal />
              Live Logs
            </a>
          </li>
          <li>
            <a 
              className={`sidebar-item ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings />
              Koneksi Supabase
            </a>
          </li>
        </ul>
        
        {/* User Info & Sign Out Button */}
        <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <div style={{
            padding: '10px 12px',
            marginBottom: '10px',
            borderRadius: '10px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.05)'
          }}>
            <div style={{ fontSize: '0.7rem', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Administrator
            </div>
            <div style={{
              fontSize: '0.82rem',
              color: '#F3F4F6',
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              marginTop: '2px'
            }}>
              {user.email}
            </div>
          </div>

          <button 
            onClick={() => signOut()}
            style={{
              width: '100%',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#F87171',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: '8px',
              textAlign: 'left',
              cursor: 'pointer',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.85rem',
              fontWeight: 600,
              transition: 'background 0.2s'
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.22)')}
            onMouseOut={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)')}
          >
            <LogOut size={16} />
            <span>Keluar (Logout)</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        {/* Topbar */}
        <header className="topbar">
          <div className="topbar-title">
            <h1>Dashboard Monitoring Mboisstats</h1>
            <p>Sistem Pemantauan Akses & Trafik Layanan Statistik Kota Malang</p>
          </div>
          
          <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Filter Bulan */}
            <select 
              value={selectedMonth} 
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              style={{
                background: '#1F2937',
                color: '#F3F4F6',
                border: '1px solid #374151',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '0.85rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              {['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'].map((m, idx) => (
                <option key={idx} value={idx}>{m}</option>
              ))}
            </select>

            {/* Filter Tahun */}
            <select 
              value={selectedYear} 
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              style={{
                background: '#1F2937',
                color: '#F3F4F6',
                border: '1px solid #374151',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '0.85rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            {/* Tombol Ekspor CSV */}
            <button 
              onClick={handleExportCSV}
              disabled={logs.length === 0}
              style={{
                background: logs.length === 0 ? '#4B5563' : '#10B981',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 14px',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: logs.length === 0 ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
                opacity: logs.length === 0 ? 0.5 : 1
              }}
            >
              Ekspor CSV
            </button>

            {isDemoMode ? (
              <span className="db-badge disconnected">
                <span className="pulse-dot"></span>
                Demo Data Mode
              </span>
            ) : (
              <span className="db-badge">
                <span className="pulse-dot"></span>
                Supabase Terhubung
              </span>
            )}
          </div>
        </header>

        {/* Dynamic Page Render */}
        {activeTab === 'overview' && (
          <>
            {/* Overview Stats Cards */}
            <section className="stats-grid">
              <div className="glass-panel stat-card" style={{ '--card-accent': '#6366F1' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Total Hits Akses</span>
                  <div className="stat-icon"><TrendingUp size={18} /></div>
                </div>
                <span className="stat-value">{totalHits}</span>
                <span className="stat-subtext">Total visualisasi / file diunduh</span>
              </div>
              
              <div className="glass-panel stat-card" style={{ '--card-accent': '#10B981' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Perangkat Aktif</span>
                  <div className="stat-icon"><Users size={18} /></div>
                </div>
                <span className="stat-value">{activeDevices}</span>
                <span className="stat-subtext">Device unik terdeteksi</span>
              </div>

              <div className="glass-panel stat-card" style={{ '--card-accent': '#3B82F6' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Akses Android</span>
                  <div className="stat-icon"><Smartphone size={18} /></div>
                </div>
                <span className="stat-value">{androidHits}</span>
                <span className="stat-subtext">Hit dari platform Android</span>
              </div>

              <div className="glass-panel stat-card" style={{ '--card-accent': '#EC4899' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Akses iOS</span>
                  <div className="stat-icon"><Apple size={18} /></div>
                </div>
                <span className="stat-value">{iosHits}</span>
                <span className="stat-subtext">Hit dari platform iOS</span>
              </div>
            </section>

            {/* Graphs Grid */}
            <section className="charts-grid">
              {/* Traffic Chart */}
              <div className="glass-panel chart-card">
                <div className="chart-header">
                  <span className="chart-title">Realtime Traffic Stream (Akses Terakhir)</span>
                  <RefreshCw 
                    size={16} 
                    className="text-gray-400 cursor-pointer hover:rotate-180 transition-transform" 
                    onClick={() => {
                      if (isDemoMode) {
                        setLogs(GENERATE_MOCK_LOGS());
                      } else {
                        const creds = getSupabaseCredentials();
                        if (creds.isConfigured) handleConnect(creds.url, creds.key);
                      }
                    }}
                  />
                </div>
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <AreaChart data={getTrafficChartData()} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorHits" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366F1" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" stroke="#4B5563" fontSize={12} tickLine={false} />
                      <YAxis stroke="#4B5563" fontSize={12} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                        labelStyle={{ color: '#9CA3AF' }}
                      />
                      <Area type="monotone" dataKey="hits" stroke="#6366F1" strokeWidth={2} fillOpacity={1} fill="url(#colorHits)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Sector Distribution */}
              <div className="glass-panel chart-card">
                <span className="chart-title">Sektor Terpopuler</span>
                <div style={{ width: '100%', height: 200, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  {getSectorChartData().length === 0 ? (
                    <span className="text-gray-500 text-sm">Tidak ada data data</span>
                  ) : (
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={getSectorChartData()}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {getSectorChartData().map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '100px', overflowY: 'auto' }}>
                  {getSectorChartData().map((entry, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: COLORS[idx % COLORS.length] }}></div>
                        <span className="text-gray-300 font-medium">{entry.name}</span>
                      </div>
                      <span className="text-gray-400">{entry.value} hits</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Action Type Bar Chart & Recent Logs */}
            <section className="charts-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              {/* Actions Bar Chart */}
              <div className="glass-panel chart-card" style={{ minHeight: '300px' }}>
                <span className="chart-title">Tipe Aksi Pengguna</span>
                <div style={{ width: '100%', height: 200 }}>
                  <ResponsiveContainer>
                    <BarChart data={getActionChartData()}>
                      <XAxis dataKey="action" stroke="#4B5563" fontSize={11} />
                      <YAxis stroke="#4B5563" fontSize={11} />
                      <Tooltip 
                        contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                      />
                      <Bar dataKey="jumlah" fill="#10B981" radius={[4, 4, 0, 0]}>
                        {getActionChartData().map((_, idx) => (
                          <Cell key={`cell-${idx}`} fill={idx % 2 === 0 ? '#10B981' : '#6366F1'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Quick Logs Summary */}
              <div className="glass-panel chart-card" style={{ minHeight: '300px' }}>
                <div className="chart-header">
                  <span className="chart-title">Aktivitas Terkini (Real-time)</span>
                  <span className="text-xs text-indigo-400 font-semibold cursor-pointer hover:underline" onClick={() => setActiveTab('logs')}>
                    Lihat Semua
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', maxHeight: '220px' }}>
                  {logs.slice(0, 5).map((log) => (
                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '8px' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{log.item_name}</div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '4px', alignItems: 'center' }}>
                          <span className={`badge ${log.platform.toLowerCase() === 'android' ? 'badge-android' : 'badge-ios'}`} style={{ fontSize: '0.65rem', padding: '2px 6px' }}>
                            {log.platform.toUpperCase()}
                          </span>
                          <span className="badge-action" style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px' }}>
                            {log.action_type}
                          </span>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                        {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <div className="text-center text-gray-500 text-sm py-8">Belum ada aktivitas terekam.</div>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'logs' && (
          <section className="logs-section">
            <div className="glass-panel logs-card">
              <div className="chart-header" style={{ marginBottom: '20px' }}>
                <span className="chart-title">Daftar Lengkap Catatan Aktivitas Pengguna</span>
                <span className="text-sm text-gray-400">Total: {logs.length} Log</span>
              </div>
              
              <div className="table-container">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Device ID</th>
                      <th>User ID (SSO)</th>
                      <th>Platform</th>
                      <th>Kategori Sektoral</th>
                      <th>Nama Item / Fitur</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td>{new Date(log.created_at).toLocaleString()}</td>
                        <td style={{ fontFamily: 'monospace' }}>{log.device_id}</td>
                        <td style={{ color: log.user_id ? '#F59E0B' : '#6B7280', fontWeight: log.user_id ? 'bold' : 'normal' }}>
                          {log.user_id ? log.user_id : 'Anonymous'}
                        </td>
                        <td>
                          <span className={`badge ${log.platform.toLowerCase() === 'android' ? 'badge-android' : 'badge-ios'}`}>
                            {log.platform.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <span className="text-indigo-400 font-semibold">{log.sector_category.toUpperCase()}</span>
                        </td>
                        <td style={{ fontWeight: 500 }}>{log.item_name}</td>
                        <td>
                          <span className="badge badge-action">
                            {log.action_type}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#6B7280' }}>
                          Tidak ada log aktivitas yang ditemukan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'settings' && (
          <section className="glass-panel" style={{ padding: '40px', textAlign: 'center' }}>
            <div style={{ maxWidth: '600px', margin: '0 auto' }}>
              <Database size={48} className="text-indigo-500" style={{ marginBottom: '16px' }} />
              <h2 style={{ fontSize: '1.5rem', marginBottom: '8px' }}>Konfigurasi Database Supabase</h2>
              <p className="text-gray-400" style={{ fontSize: '0.9rem', marginBottom: '24px' }}>
                Koneksikan dashboard monitoring Anda dengan Supabase instance milik project BPS Mboisstats untuk merekam aktivitas real-time langsung dari aplikasi mobile.
              </p>
              
              {errorMsg && (
                <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.9rem' }}>
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.9rem' }}>
                  {successMsg}
                </div>
              )}

              <form onSubmit={(e) => { e.preventDefault(); handleConnect(sbUrl, sbKey); }} className="config-form" style={{ padding: 0 }}>
                <div className="form-group">
                  <label htmlFor="url">Supabase URL</label>
                  <input 
                    type="url" 
                    id="url" 
                    placeholder="https://xyzcompany.supabase.co" 
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginTop: '16px' }}>
                  <label htmlFor="key">Supabase Anon Key</label>
                  <input 
                    type="password" 
                    id="key" 
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." 
                    value={sbKey}
                    onChange={(e) => setSbKey(e.target.value)}
                    required
                  />
                </div>
                
                <div style={{ display: 'flex', gap: '16px', marginTop: '24px' }}>
                  <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={loading}>
                    {loading ? 'Menghubungkan...' : 'Simpan & Hubungkan'}
                  </button>
                  {isConnected && (
                    <button type="button" className="btn-primary" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.4)' }} onClick={handleDisconnect}>
                      Hapus
                    </button>
                  )}
                </div>
              </form>

              {/* SQL Instructions Toggle */}
              <div className="glass-panel" style={{ marginTop: '40px', padding: '24px', textAlign: 'left', background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#EC4899', fontWeight: 600, fontSize: '0.95rem', marginBottom: '10px' }}>
                  <AlertTriangle size={18} />
                  <span>Petunjuk Pembuatan Tabel Supabase</span>
                </div>
                <p className="text-gray-400" style={{ fontSize: '0.85rem', marginBottom: '12px' }}>
                  Jalankan SQL Query berikut di **SQL Editor** pada Supabase Console Anda untuk mengonfigurasi tabel log aktivitas pengguna:
                </p>
                <pre style={{ background: '#0F172A', padding: '16px', borderRadius: '8px', overflowX: 'auto', fontSize: '0.8rem', fontFamily: 'monospace', color: '#a5b4fc', border: '1px solid rgba(255,255,255,0.05)' }}>
{`-- 1. Buat Tabel Logs Aktivitas
create table public.activity_logs (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  action_type text not null,
  sector_category text not null,
  item_name text not null,
  platform text not null,
  user_id text, -- Untuk integrasi SSO di kemudian hari
  cover_url text,
  content_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Aktifkan Realtime di tabel ini
alter publication supabase_realtime add table activity_logs;`}
                </pre>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DashboardContent />
    </AuthProvider>
  );
}
