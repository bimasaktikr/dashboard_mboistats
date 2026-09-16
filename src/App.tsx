import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  AlertTriangle,
  Activity,
  Info,
  ChevronLeft,
  ChevronRight,
  Clock,
  Zap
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
  action_type: string;
  category_id?: number | null;
  module_name?: string | null;
  sector_category: string;
  categories?: { category: string } | null;
  contents?: { content_type: string } | null;
  title: string;
  platform: string;
  user_id?: string | null;
  contents_id_content?: string | null;
  youtube_streams_id_streams?: number | null;
  timestamp: string;
}

// Types for User Scoring
interface UserScoring {
  device_id: string;
  user_id: string | null;
  platform: string;
  phase: 'cold-start' | 'warm-up' | 'established';
  total_interactions: number;
  w_explicit: number;
  w_freq: number;
  w_recency: number;
  onboarding_sectors: string[] | null;
  top_sector: string | null;
  top_sector_score: number;
  last_activity: string;
}

export const getLogContentType = (log: ActivityLog): { label: string; badgeClass: string } => {
  // 1. Prioritas Utama: Dari tabel contents (content_type) jika log berelasi langsung di Supabase
  const ct = (log.contents?.content_type || '').toLowerCase();
  if (ct === 'publikasi') return { label: 'PUBLIKASI', badgeClass: 'badge-publikasi' };
  if (ct === 'brs') return { label: 'BRS', badgeClass: 'badge-brs' };
  if (ct === 'infografis') return { label: 'INFOGRAFIS', badgeClass: 'badge-infografis' };

  // 2. Dari module_name atau action_type spesifik (yang dicatat oleh LoggerService)
  const mod = (log.module_name || '').toLowerCase();
  const act = (log.action_type || '').toLowerCase();
  const title = (log.title || '').toLowerCase();

  if (mod === 'publikasi' || act === 'view_publikasi_pdf' || act === 'download_publikasi') {
    return { label: 'PUBLIKASI', badgeClass: 'badge-publikasi' };
  }
  if (mod === 'brs' || act === 'view_brs_pdf' || act === 'download_brs') {
    return { label: 'BRS', badgeClass: 'badge-brs' };
  }
  if (mod === 'infografis' || act === 'download_infografis') {
    return { label: 'INFOGRAFIS', badgeClass: 'badge-infografis' };
  }
  if (mod === 'indikator') {
    return { label: 'INDIKATOR', badgeClass: 'badge-indikator' };
  }
  if (mod === 'fitur') {
    return { label: 'FITUR', badgeClass: 'badge-fitur' };
  }

  // 3. Fallback cerdas untuk data log lama
  const isBrsPattern = (t: string) =>
    t.includes('berita resmi') ||
    t.includes('brs') ||
    t.includes('perkembangan') ||
    t.includes('inflasi') ||
    t.includes('ekspor') ||
    t.includes('impor') ||
    t.includes('luas panen') ||
    t.includes('tingkat penghunian kamar') ||
    t.includes('pariwisata');

  if (act === 'download_file') {
    if (title.includes('infografis')) {
      return { label: 'INFOGRAFIS', badgeClass: 'badge-infografis' };
    }
    if (isBrsPattern(title)) {
      return { label: 'BRS', badgeClass: 'badge-brs' };
    }
    return { label: 'PUBLIKASI', badgeClass: 'badge-publikasi' };
  }

  if (act === 'view_pdf') {
    if (isBrsPattern(title)) {
      return { label: 'BRS', badgeClass: 'badge-brs' };
    }
    return { label: 'PUBLIKASI', badgeClass: 'badge-publikasi' };
  }

  if (act === 'view_page' && !title.startsWith('halaman') && title !== 'kontak') {
    return { label: 'INDIKATOR', badgeClass: 'badge-indikator' };
  }

  return { label: 'FITUR', badgeClass: 'badge-fitur' };
};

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
    logs.push({
      id: `mock-${i}`,
      action_type: action,
      sector_category: sector,
      title: item,
      platform: platform,
      user_id: Math.random() > 0.7 ? `user-${Math.floor(Math.random() * 5) + 1}@bps.go.id` : null,
      timestamp: time.toISOString()
    });
  }
  return logs;
};

const COLORS = ['#6366F1', '#10B981', '#EC4899', '#F59E0B', '#3B82F6', '#8B5CF6', '#EF4444'];

function DashboardContent() {
  const { user, session, loading: authLoading, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'logs' | 'scoring' | 'settings'>('overview');
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  
  // Live Logs Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PAGE_SIZE = 100;

  // Month & Year Filter state
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Settings Form State
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // User Scoring State
  const [scoringData, setScoringData] = useState<UserScoring[]>([]);
  const [scoringLoading, setScoringLoading] = useState<boolean>(false);
  const [showScoringFormula, setShowScoringFormula] = useState<boolean>(false);
  const [scoringAutoRefreshInterval, setScoringAutoRefreshInterval] = useState<number>(30); // in seconds, default 30s
  const [scoringLastUpdated, setScoringLastUpdated] = useState<Date | null>(null);
  const scoringDebounceTimerRef = useRef<any>(null);
  const isScoringFetchingRef = useRef<boolean>(false);

  // Fetch user scoring phases from Supabase RPC
  const fetchScoringData = async (silent = false) => {
    if (isScoringFetchingRef.current) return;
    if (isDemoMode) {
      // Generate demo scoring data
      setScoringData([
        { device_id: 'demo-dev-101', user_id: 'user@student.ac.id', platform: 'android', phase: 'established', total_interactions: 45, w_explicit: 0.3, w_freq: 0.4, w_recency: 0.3, onboarding_sectors: ['perekonomian', 'ipm'], top_sector: 'perekonomian', top_sector_score: 62.2, last_activity: new Date().toISOString() },
        { device_id: 'demo-dev-102', user_id: null, platform: 'ios', phase: 'warm-up', total_interactions: 5, w_explicit: 0.7, w_freq: 0.2, w_recency: 0.1, onboarding_sectors: ['pertanian'], top_sector: 'pertanian', top_sector_score: 80.0, last_activity: new Date(Date.now() - 86400000).toISOString() },
        { device_id: 'demo-dev-103', user_id: 'guest@univ.ac.id', platform: 'android', phase: 'cold-start', total_interactions: 0, w_explicit: 1.0, w_freq: 0.0, w_recency: 0.0, onboarding_sectors: ['kemiskinan', 'kesejahteraan'], top_sector: null, top_sector_score: 0, last_activity: new Date(Date.now() - 172800000).toISOString() },
        { device_id: 'demo-dev-104', user_id: null, platform: 'android', phase: 'warm-up', total_interactions: 8, w_explicit: 0.7, w_freq: 0.2, w_recency: 0.1, onboarding_sectors: ['tenaga_kerja'], top_sector: 'tenaga_kerja', top_sector_score: 50.0, last_activity: new Date(Date.now() - 3600000).toISOString() },
        { device_id: 'demo-dev-105', user_id: 'dosen@mail.com', platform: 'android', phase: 'established', total_interactions: 22, w_explicit: 0.3, w_freq: 0.4, w_recency: 0.3, onboarding_sectors: ['kependudukan', 'perekonomian'], top_sector: 'kependudukan', top_sector_score: 40.9, last_activity: new Date(Date.now() - 7200000).toISOString() },
      ]);
      setScoringLastUpdated(new Date());
      return;
    }
    const supabase = initSupabaseClient();
    if (!supabase) return;
    
    isScoringFetchingRef.current = true;
    if (!silent) setScoringLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_all_user_scoring_phases');
      if (error) throw error;
      setScoringData(data || []);
      setScoringLastUpdated(new Date());
    } catch (err: any) {
      console.error('Error fetching user scoring:', err);
    } finally {
      if (!silent) setScoringLoading(false);
      isScoringFetchingRef.current = false;
    }
  };

  const [logsAutoRefreshInterval, setLogsAutoRefreshInterval] = useState<number>(30); // in seconds, default 30s
  const [logsLastUpdated, setLogsLastUpdated] = useState<Date | null>(null);

  // Fetch logs for specific month and year with batching & exact count (unlimited, parallel)
  const fetchLogsForMonth = async (month: number, year: number, silent = false) => {
    if (isDemoMode) {
      setLogs(GENERATE_MOCK_LOGS());
      setCurrentPage(1);
      setLogsLastUpdated(new Date());
      return;
    }
    const supabase = initSupabaseClient();
    if (!supabase) return;
    
    if (!silent) setLoading(true);
    setErrorMsg('');
    try {
      const startDate = new Date(year, month, 1).toISOString();
      const endDate = new Date(year, month + 1, 1).toISOString();

      // 1. Ambil batch pertama (0..999) + exact total count dari database
      let selectQuery = '*, categories(category), contents(content_type)';
      let firstBatch: any[] | null = null;
      let count: number | null = null;

      const { data: batchData, count: batchCount, error } = await supabase
        .from('activity_logs')
        .select(selectQuery, { count: 'exact' })
        .gte('timestamp', startDate)
        .lt('timestamp', endDate)
        .order('timestamp', { ascending: false })
        .range(0, 999);
        
      if (error) {
        // Fallback jika PostgREST schema cache belum mendeteksi relasi contents
        console.warn('Query with contents relation notice:', error.message);
        selectQuery = '*, categories(category)';
        const fallbackRes = await supabase
          .from('activity_logs')
          .select(selectQuery, { count: 'exact' })
          .gte('timestamp', startDate)
          .lt('timestamp', endDate)
          .order('timestamp', { ascending: false })
          .range(0, 999);
        if (fallbackRes.error) throw fallbackRes.error;
        firstBatch = fallbackRes.data;
        count = fallbackRes.count;
      } else {
        firstBatch = batchData;
        count = batchCount;
      }

      let allLogs = firstBatch || [];
      const totalCount = count ?? allLogs.length;

      // 2. Jika data melebihi 1000, tarik sisa batch secara paralel (1000..1999, 2000..2999, dst)
      if (totalCount > 1000) {
        const batchPromises = [];
        for (let offset = 1000; offset < totalCount; offset += 1000) {
          batchPromises.push(
            supabase
              .from('activity_logs')
              .select(selectQuery)
              .gte('timestamp', startDate)
              .lt('timestamp', endDate)
              .order('timestamp', { ascending: false })
              .range(offset, offset + 999)
          );
        }
        const batchResults = await Promise.all(batchPromises);
        for (const res of batchResults) {
          if (res.data) {
            allLogs = allLogs.concat(res.data);
          }
        }
      }

      const mappedLogs: ActivityLog[] = (allLogs || []).map((l: any) => ({
        ...l,
        sector_category: l.categories?.category || l.module_name || 'fitur'
      }));

      setLogs(mappedLogs);
      setLogsLastUpdated(new Date());
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal mengambil log aktivitas bulanan.');
    } finally {
      if (!silent) setLoading(false);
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

  // Auto-refresh interval (polling) & Page Visibility Handler for Overview & Live Logs tabs
  useEffect(() => {
    if ((activeTab !== 'overview' && activeTab !== 'logs') || !isConnected || isDemoMode || logsAutoRefreshInterval <= 0) {
      return;
    }

    const intervalId = setInterval(() => {
      if (!document.hidden) {
        fetchLogsForMonth(selectedMonth, selectedYear, true);
      }
    }, logsAutoRefreshInterval * 1000);

    const handleVisibilityChange = () => {
      if (!document.hidden && (activeTab === 'overview' || activeTab === 'logs')) {
        fetchLogsForMonth(selectedMonth, selectedYear, true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTab, selectedMonth, selectedYear, isConnected, isDemoMode, logsAutoRefreshInterval]);

  // Debounced trigger for scoring data refresh when realtime events arrive
  const triggerDebouncedScoringFetch = useCallback(() => {
    if (scoringDebounceTimerRef.current) {
      clearTimeout(scoringDebounceTimerRef.current);
    }
    scoringDebounceTimerRef.current = setTimeout(() => {
      if (activeTab === 'scoring' && isConnected && !isDemoMode) {
        fetchScoringData(true);
      }
    }, 4000); // 4 seconds debounce
  }, [activeTab, isConnected, isDemoMode]);

  // Auto-refresh interval (polling) & Page Visibility Handler for User Scoring tab
  useEffect(() => {
    if (activeTab !== 'scoring' || !isConnected || isDemoMode || scoringAutoRefreshInterval <= 0) {
      return;
    }

    const intervalId = setInterval(() => {
      if (!document.hidden) {
        fetchScoringData(true);
      }
    }, scoringAutoRefreshInterval * 1000);

    const handleVisibilityChange = () => {
      if (!document.hidden && activeTab === 'scoring') {
        fetchScoringData(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTab, isConnected, isDemoMode, scoringAutoRefreshInterval]);

  // Fetch scoring data when tab switches to 'scoring'
  useEffect(() => {
    if (activeTab === 'scoring') {
      fetchScoringData();
    }
  }, [activeTab, isConnected, isDemoMode]);

  const handleRefreshAll = async () => {
    if (isDemoMode) {
      setLogs(GENERATE_MOCK_LOGS());
      if (activeTab === 'scoring') fetchScoringData();
      return;
    }
    await fetchLogsForMonth(selectedMonth, selectedYear);
    if (activeTab === 'scoring') {
      await fetchScoringData();
    }
  };

  const handleConnect = async (url: string, key: string) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    
    try {
      if (!url.startsWith('https://') || key.length < 20) {
        throw new Error('Supabase URL harus valid dan Anon Key tidak boleh kosong.');
      }
      
      saveSupabaseCredentials(url, key);
      const activeClient = initSupabaseClient();
      if (!activeClient) throw new Error('Inisialisasi Supabase client gagal.');
      
      setIsConnected(true);
      setIsDemoMode(false);
      setSuccessMsg('Koneksi Supabase berhasil terjalin!');
      
      await fetchLogsForMonth(selectedMonth, selectedYear);
      
      // Setup Realtime Listener
      const channel = activeClient
        .channel('dashboard_realtime_events')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'activity_logs' },
          (payload) => {
            const raw = payload.new as any;
            const newLog: ActivityLog = {
              ...raw,
              sector_category: raw.categories?.category || raw.module_name || 'fitur'
            };
            const logDate = new Date(newLog.timestamp);
            if (logDate.getMonth() === selectedMonth && logDate.getFullYear() === selectedYear) {
              setLogs((prevLogs) => [newLog, ...prevLogs.filter(l => l.id !== newLog.id)]);
            }
            // Trigger smart debounced scoring refresh
            triggerDebouncedScoringFetch();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'user_interests' },
          () => {
            triggerDebouncedScoringFetch();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'user_all' },
          () => {
            triggerDebouncedScoringFetch();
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
    
    const headers = ['Waktu', 'Tipe Konten', 'User ID (SSO)', 'Platform', 'Kategori Sektoral', 'Judul', 'Aksi', 'Module'];
    const rows = logs.map(log => [
      new Date(log.timestamp).toLocaleString(),
      getLogContentType(log).label,
      log.user_id || 'Anonymous',
      log.platform.toUpperCase(),
      log.sector_category.toUpperCase(),
      log.title,
      log.action_type,
      log.module_name || ''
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
  const activeUsers = new Set(logs.map(log => log.user_id).filter(Boolean)).size;
  const androidHits = logs.filter(log => log.platform.toLowerCase() === 'android').length;
  const iosHits = logs.filter(log => log.platform.toLowerCase() === 'ios').length;

  // Pagination helpers for Live Logs
  const totalPages = Math.ceil(logs.length / PAGE_SIZE) || 1;
  const paginatedLogs = logs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
    const sortedLogs = [...logs].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    
    sortedLogs.forEach(log => {
      const date = new Date(log.timestamp);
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
              className={`sidebar-item ${activeTab === 'scoring' ? 'active' : ''}`}
              onClick={() => setActiveTab('scoring')}
            >
              <Activity />
              User Scoring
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

            {/* Tombol Refresh / Muat Ulang */}
            <button 
              onClick={handleRefreshAll}
              disabled={loading}
              title="Muat Ulang Data Terbaru"
              style={{
                background: '#374151',
                color: '#F3F4F6',
                border: '1px solid #4B5563',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '0.85rem',
                fontWeight: 500,
                cursor: loading ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'background 0.2s'
              }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Memuat...' : 'Refresh'}</span>
            </button>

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
                  <span className="stat-title">Akun / Pengguna Aktif</span>
                  <div className="stat-icon"><Users size={18} /></div>
                </div>
                <span className="stat-value">{activeUsers}</span>
                <span className="stat-subtext">Akun / User unik terdeteksi</span>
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
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{log.title}</div>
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
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
            {/* Live Logs Dynamic Control Bar */}
            <div className="glass-panel" style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 18px',
              borderRadius: '12px',
              marginBottom: '16px',
              gap: '12px',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              background: 'linear-gradient(135deg, rgba(6, 78, 59, 0.3) 0%, rgba(17, 24, 39, 0.6) 100%)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  fontSize: '0.75rem',
                  color: '#34D399',
                  fontWeight: 600
                }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#10B981' }} />
                  <span>Realtime WebSocket Active</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#9CA3AF' }}>
                  <Clock size={14} style={{ color: '#6B7280' }} />
                  <span>
                    Terakhir diperbarui:{' '}
                    <strong style={{ color: '#E5E7EB' }}>
                      {logsLastUpdated ? logsLastUpdated.toLocaleTimeString('id-ID') : 'Memuat...'}
                    </strong>
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* Auto-Refresh Interval Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#D1D5DB' }}>
                  <span style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>Auto-Refresh:</span>
                  <select
                    value={logsAutoRefreshInterval}
                    onChange={(e) => setLogsAutoRefreshInterval(Number(e.target.value))}
                    style={{
                      background: 'rgba(15, 23, 42, 0.8)',
                      color: '#F3F4F6',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <option value={0}>Mati (Manual)</option>
                    <option value={15}>15 Detik</option>
                    <option value={30}>30 Detik (Rekomendasi)</option>
                    <option value={60}>1 Menit</option>
                    <option value={300}>5 Menit</option>
                  </select>
                </div>

                {/* Manual Refresh Button */}
                <button
                  onClick={() => fetchLogsForMonth(selectedMonth, selectedYear, false)}
                  disabled={loading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 12px',
                    borderRadius: '6px',
                    background: loading ? 'rgba(16, 185, 129, 0.1)' : 'rgba(16, 185, 129, 0.25)',
                    border: '1px solid rgba(16, 185, 129, 0.4)',
                    color: '#A7F3D0',
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                  {loading ? 'Memperbarui...' : 'Refresh Sekarang'}
                </button>
              </div>
            </div>

            <div className="glass-panel logs-card">
              <div className="chart-header" style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <span className="chart-title">Daftar Lengkap Catatan Aktivitas Pengguna</span>
                  <div className="text-xs text-gray-400 mt-1">
                    Menampilkan {logs.length > 0 ? ((currentPage - 1) * PAGE_SIZE + 1).toLocaleString('id-ID') : 0} – {Math.min(currentPage * PAGE_SIZE, logs.length).toLocaleString('id-ID')} dari {logs.length.toLocaleString('id-ID')} Total Log
                  </div>
                </div>

                {/* Top Pagination Controls */}
                {totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                      disabled={currentPage === 1}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: currentPage === 1 ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.15)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: currentPage === 1 ? '#4B5563' : '#A5B4FC',
                        cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <ChevronLeft size={14} /> Sebelumnya
                    </button>

                    <span style={{ fontSize: '0.8rem', color: '#9CA3AF', padding: '0 8px' }}>
                      Hal <strong style={{ color: '#F3F4F6' }}>{currentPage}</strong> / {totalPages}
                    </span>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                      disabled={currentPage >= totalPages}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: currentPage >= totalPages ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.15)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: currentPage >= totalPages ? '#4B5563' : '#A5B4FC',
                        cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      Berikutnya <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
              
              <div className="table-container">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Tipe Konten</th>
                      <th>User ID (SSO)</th>
                      <th>Platform</th>
                      <th>Kategori Sektoral</th>
                      <th>Nama Item / Fitur</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedLogs.map((log) => {
                      const { label: typeLabel, badgeClass: typeClass } = getLogContentType(log);

                      return (
                        <tr key={log.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>{new Date(log.timestamp).toLocaleString('id-ID')}</td>
                          <td>
                            <span className={`badge ${typeClass}`}>
                              {typeLabel}
                            </span>
                          </td>
                          <td style={{ color: log.user_id ? '#F59E0B' : '#9CA3AF', fontWeight: log.user_id ? 'bold' : 'normal' }}>
                            {log.user_id ? log.user_id : 'Guest'}
                          </td>
                          <td>
                            <span className={`badge ${log.platform.toLowerCase() === 'android' ? 'badge-android' : 'badge-ios'}`}>
                              {log.platform.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <span className="text-indigo-400 font-semibold">{log.sector_category.toUpperCase()}</span>
                          </td>
                          <td style={{ fontWeight: 500 }}>{log.title}</td>
                          <td>
                            <span className="badge badge-action">
                              {log.action_type}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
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

              {/* Bottom Pagination Controls */}
              {totalPages > 1 && (
                <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '16px' }}>
                  <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>
                    100 baris per halaman (Total {logs.length.toLocaleString('id-ID')} log)
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                      disabled={currentPage === 1}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: currentPage === 1 ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.15)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: currentPage === 1 ? '#4B5563' : '#A5B4FC',
                        cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <ChevronLeft size={14} /> Sebelumnya
                    </button>

                    <span style={{ fontSize: '0.8rem', color: '#9CA3AF', padding: '0 8px' }}>
                      Hal <strong style={{ color: '#F3F4F6' }}>{currentPage}</strong> dari {totalPages}
                    </span>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                      disabled={currentPage >= totalPages}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: currentPage >= totalPages ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.15)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: currentPage >= totalPages ? '#4B5563' : '#A5B4FC',
                        cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      Berikutnya <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'scoring' && (
          <>
            {/* User Scoring Dynamic Control Bar */}
            <div className="glass-panel" style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 18px',
              borderRadius: '12px',
              marginBottom: '16px',
              gap: '12px',
              border: '1px solid rgba(99, 102, 241, 0.2)',
              background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.4) 0%, rgba(17, 24, 39, 0.6) 100%)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(99, 102, 241, 0.15)',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  fontSize: '0.75rem',
                  color: '#818CF8',
                  fontWeight: 600
                }}>
                  <Zap size={13} style={{ color: '#F59E0B' }} />
                  <span>Smart Dynamic Sync</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#9CA3AF' }}>
                  <Clock size={14} style={{ color: '#6B7280' }} />
                  <span>
                    Terakhir diperbarui:{' '}
                    <strong style={{ color: '#E5E7EB' }}>
                      {scoringLastUpdated ? scoringLastUpdated.toLocaleTimeString('id-ID') : 'Memuat...'}
                    </strong>
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* Auto-Refresh Interval Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#D1D5DB' }}>
                  <span style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>Auto-Refresh:</span>
                  <select
                    value={scoringAutoRefreshInterval}
                    onChange={(e) => setScoringAutoRefreshInterval(Number(e.target.value))}
                    style={{
                      background: 'rgba(15, 23, 42, 0.8)',
                      color: '#F3F4F6',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <option value={0}>Mati (Manual)</option>
                    <option value={15}>15 Detik</option>
                    <option value={30}>30 Detik (Rekomendasi)</option>
                    <option value={60}>1 Menit</option>
                    <option value={300}>5 Menit</option>
                  </select>
                </div>

                {/* Manual Refresh Button */}
                <button
                  onClick={() => fetchScoringData(false)}
                  disabled={scoringLoading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 12px',
                    borderRadius: '6px',
                    background: scoringLoading ? 'rgba(99, 102, 241, 0.1)' : 'rgba(99, 102, 241, 0.25)',
                    border: '1px solid rgba(99, 102, 241, 0.4)',
                    color: '#C7D2FE',
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    cursor: scoringLoading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <RefreshCw size={13} className={scoringLoading ? "animate-spin" : ""} />
                  {scoringLoading ? 'Memperbarui...' : 'Refresh Sekarang'}
                </button>
              </div>
            </div>

            {/* Scoring Summary Cards */}
            <section className="stats-grid">
              <div className="glass-panel stat-card" style={{ '--card-accent': '#6366F1' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Total Pengguna Terdaftar</span>
                  <div className="stat-icon"><Users size={18} /></div>
                </div>
                <span className="stat-value">{scoringData.length}</span>
                <span className="stat-subtext">Pengguna unik terdaftar</span>
              </div>
              
              <div className="glass-panel stat-card" style={{ '--card-accent': '#EF4444' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Cold-Start</span>
                  <div className="stat-icon" style={{ background: 'rgba(239,68,68,0.15)', color: '#EF4444' }}>🔴</div>
                </div>
                <span className="stat-value">{scoringData.filter(u => u.phase === 'cold-start').length}</span>
                <span className="stat-subtext">0 interaksi (30 hari)</span>
              </div>

              <div className="glass-panel stat-card" style={{ '--card-accent': '#F59E0B' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Warm-Up</span>
                  <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)', color: '#F59E0B' }}>🟡</div>
                </div>
                <span className="stat-value">{scoringData.filter(u => u.phase === 'warm-up').length}</span>
                <span className="stat-subtext">1–9 interaksi (30 hari)</span>
              </div>

              <div className="glass-panel stat-card" style={{ '--card-accent': '#10B981' } as React.CSSProperties}>
                <div className="stat-header">
                  <span className="stat-title">Established</span>
                  <div className="stat-icon" style={{ background: 'rgba(16,185,129,0.15)', color: '#10B981' }}>🟢</div>
                </div>
                <span className="stat-value">{scoringData.filter(u => u.phase === 'established').length}</span>
                <span className="stat-subtext">≥10 interaksi (30 hari)</span>
              </div>
            </section>

            {/* Phase Distribution Chart + Formula Info */}
            <section className="charts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
              {/* Phase Pie Chart */}
              <div className="glass-panel chart-card">
                <div className="chart-header">
                  <span className="chart-title">Distribusi Fase Pengguna</span>
                  <RefreshCw 
                    size={16} 
                    className={`text-gray-400 cursor-pointer hover:rotate-180 transition-transform ${scoringLoading ? 'animate-spin' : ''}`}
                    onClick={() => fetchScoringData(false)}
                  />
                </div>
                <div style={{ width: '100%', height: 220, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  {scoringData.length === 0 ? (
                    <span className="text-gray-500 text-sm">Tidak ada data pengguna</span>
                  ) : (
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Cold-Start', value: scoringData.filter(u => u.phase === 'cold-start').length },
                            { name: 'Warm-Up', value: scoringData.filter(u => u.phase === 'warm-up').length },
                            { name: 'Established', value: scoringData.filter(u => u.phase === 'established').length },
                          ].filter(d => d.value > 0)}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#EF4444" />
                          <Cell fill="#F59E0B" />
                          <Cell fill="#10B981" />
                        </Pie>
                        <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '8px' }}>
                  {[
                    { label: 'Cold-Start', color: '#EF4444' },
                    { label: 'Warm-Up', color: '#F59E0B' },
                    { label: 'Established', color: '#10B981' },
                  ].map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem' }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: item.color }}></div>
                      <span className="text-gray-300">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Formula Info Panel */}
              <div className="glass-panel chart-card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="chart-header" style={{ cursor: 'pointer' }} onClick={() => setShowScoringFormula(!showScoringFormula)}>
                  <span className="chart-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Info size={16} /> Rumus Weighted Hybrid Scoring
                  </span>
                  <span className="text-xs text-indigo-400 font-semibold">{showScoringFormula ? '▲ Tutup' : '▼ Buka'}</span>
                </div>
                
                <div style={{ fontSize: '0.82rem', color: '#9CA3AF', lineHeight: '1.6' }}>
                  <div style={{ marginBottom: '12px' }}>
                    <strong style={{ color: '#E5E7EB' }}>Final Score</strong> = 0.7 × Affinity<sub>sector</sub> + 0.3 × Freshness<sub>content</sub>
                  </div>
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ color: '#E5E7EB' }}>Affinity</strong> = w<sub>e</sub> · S<sub>explicit</sub> + w<sub>f</sub> · S<sub>freq</sub> + w<sub>r</sub> · S<sub>recency</sub>
                  </div>
                </div>

                {showScoringFormula && (
                  <div style={{ marginTop: '12px', fontSize: '0.78rem', color: '#6B7280', lineHeight: '1.8' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: '#9CA3AF', fontWeight: 600 }}>Fase</th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: '#9CA3AF', fontWeight: 600 }}>Interaksi</th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: '#9CA3AF', fontWeight: 600 }}>w<sub>e</sub></th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: '#9CA3AF', fontWeight: 600 }}>w<sub>f</sub></th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: '#9CA3AF', fontWeight: 600 }}>w<sub>r</sub></th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '6px 8px', color: '#EF4444' }}>🔴 Cold-Start</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px' }}>= 0</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>1.0</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px' }}>0.0</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px' }}>0.0</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '6px 8px', color: '#F59E0B' }}>🟡 Warm-Up</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px' }}>1–9</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.7</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.2</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.1</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '6px 8px', color: '#10B981' }}>🟢 Established</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px' }}>≥ 10</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.3</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.4</td>
                          <td style={{ textAlign: 'center', padding: '6px 8px', color: '#F9FAFB', fontWeight: 700 }}>0.3</td>
                        </tr>
                      </tbody>
                    </table>
                    <div style={{ marginTop: '12px', padding: '8px', background: 'rgba(99,102,241,0.08)', borderRadius: '6px', fontSize: '0.75rem' }}>
                      <strong style={{ color: '#A5B4FC' }}>Keterangan:</strong><br/>
                      • S<sub>explicit</sub> = 1.0 jika sektor ∈ onboarding_sectors, 0.0 sebaliknya<br/>
                      • S<sub>freq</sub> = click_count / max(all_sector_clicks)<br/>
                      • S<sub>recency</sub> = e<sup>-0.05 × Δt<sub>days</sub></sup><br/>
                      • Freshness = max(0, 1 − age_days / 90)
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Per-User Scoring Table */}
            <section className="logs-section">
              <div className="glass-panel logs-card">
                <div className="chart-header" style={{ marginBottom: '20px' }}>
                  <span className="chart-title">Detail Fase & Bobot Per-User (30 Hari Terakhir)</span>
                  <span className="text-sm text-gray-400">Total: {scoringData.length} Users</span>
                </div>
                
                {scoringLoading ? (
                  <div style={{ textAlign: 'center', padding: '40px', color: '#6B7280' }}>Loading scoring data...</div>
                ) : (
                  <div className="table-container">
                    <table className="logs-table">
                      <thead>
                        <tr>
                          <th>User UUID / ID</th>
                          <th>User (SSO)</th>
                          <th>Platform</th>
                          <th>Fase</th>
                          <th>Interaksi</th>
                          <th>w<sub>explicit</sub></th>
                          <th>w<sub>freq</sub></th>
                          <th>w<sub>recency</sub></th>
                          <th>Sektor Onboarding</th>
                          <th>Top Sektor</th>
                          <th>Aktivitas Terakhir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scoringData.map((user, idx) => (
                          <tr key={idx}>
                            <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                              {user.device_id ? (user.device_id.length > 16 ? user.device_id.slice(0, 16) + '…' : user.device_id) : '—'}
                            </td>
                            <td style={{ color: user.user_id ? '#F59E0B' : '#6B7280', fontWeight: user.user_id ? 'bold' : 'normal', fontSize: '0.8rem' }}>
                              {user.user_id || 'Anonymous'}
                            </td>
                            <td>
                              <span className={`badge ${user.platform?.toLowerCase() === 'android' ? 'badge-android' : 'badge-ios'}`}>
                                {(user.platform || 'N/A').toUpperCase()}
                              </span>
                            </td>
                            <td>
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '3px 10px',
                                borderRadius: '12px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                background: user.phase === 'cold-start' ? 'rgba(239,68,68,0.15)' :
                                            user.phase === 'warm-up' ? 'rgba(245,158,11,0.15)' :
                                            'rgba(16,185,129,0.15)',
                                color: user.phase === 'cold-start' ? '#F87171' :
                                       user.phase === 'warm-up' ? '#FBBF24' :
                                       '#34D399',
                                border: `1px solid ${user.phase === 'cold-start' ? 'rgba(239,68,68,0.3)' :
                                                      user.phase === 'warm-up' ? 'rgba(245,158,11,0.3)' :
                                                      'rgba(16,185,129,0.3)'}`,
                              }}>
                                {user.phase === 'cold-start' ? '🔴' : user.phase === 'warm-up' ? '🟡' : '🟢'} {user.phase.toUpperCase()}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 600, fontSize: '0.9rem' }}>{user.total_interactions}</td>
                            <td style={{ textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, color: '#A5B4FC' }}>{user.w_explicit.toFixed(1)}</td>
                            <td style={{ textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, color: '#34D399' }}>{user.w_freq.toFixed(1)}</td>
                            <td style={{ textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, color: '#FBBF24' }}>{user.w_recency.toFixed(1)}</td>
                            <td style={{ fontSize: '0.75rem' }}>
                              {user.onboarding_sectors ? user.onboarding_sectors.join(', ') : <span style={{ color: '#4B5563' }}>—</span>}
                            </td>
                            <td>
                              {user.top_sector ? (
                                <span className="text-indigo-400 font-semibold" style={{ fontSize: '0.8rem' }}>
                                  {user.top_sector.toUpperCase()} ({Math.round(user.top_sector_score <= 1 ? user.top_sector_score * 100 : user.top_sector_score)}%)
                                </span>
                              ) : (
                                <span style={{ color: '#4B5563' }}>—</span>
                              )}
                            </td>
                            <td style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>
                              {new Date(user.last_activity).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </td>
                          </tr>
                        ))}
                        {scoringData.length === 0 && (
                          <tr>
                            <td colSpan={11} style={{ textAlign: 'center', padding: '32px', color: '#6B7280' }}>
                              Belum ada data pengguna yang terekam.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </>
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
  action_type text not null,
  category_id integer references public.categories(id_category),
  module_name text,
  title text not null,
  platform text not null,
  user_id text, -- ID Pengguna / Email SSO
  cover_url text,
  content_url text,
  content_type text default 'fitur',
  contents_id_content uuid references public.contents(id),
  youtube_streams_id_streams integer references public.youtube_streams(id),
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
