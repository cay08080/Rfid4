
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Bundle, BundleStatus, InventoryStats } from './types';
import { STORAGE_KEY } from './constants';
import StatusBadge from './components/StatusBadge';
import ScannerView from './components/ScannerView';
import { analyzeInventory } from './services/geminiService';

const Dashboard: React.FC<{ bundles: Bundle[], stats: InventoryStats, aiSummary: string }> = ({ bundles, stats, aiSummary }) => {
  const chartData = useMemo(() => [
    { name: 'Pátio', count: stats.inYard, color: '#3B82F6' },
    { name: 'Carga', count: stats.loading, color: '#F59E0B' },
    { name: 'Enviado', count: stats.shipped, color: '#10B981' },
  ], [stats]);

  if (bundles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-10 text-center space-y-8 animate-in fade-in zoom-in duration-700">
        <div className="w-28 h-28 bg-zinc-900 rounded-[2.5rem] flex items-center justify-center border border-zinc-800 shadow-2xl relative">
          <i className="fa-solid fa-industry text-4xl text-amber-500/50"></i>
          <div className="absolute -top-2 -right-2 w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center animate-bounce shadow-lg shadow-amber-500/20">
            <i className="fa-solid fa-plus text-[10px] text-black"></i>
          </div>
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Turno Iniciado</h2>
          <p className="text-zinc-500 text-sm leading-relaxed font-medium">
            Nenhum fardo foi coletado ainda.<br/>Abra o scanner para registrar a carga.
          </p>
        </div>
        <Link 
          to="/scanner" 
          className="w-full py-5 bg-amber-500 text-black font-black rounded-2xl shadow-xl shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center space-x-3"
        >
          <i className="fa-solid fa-expand text-xl"></i>
          <span>ABRIR SCANNER DE CAMPO</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28 animate-in slide-in-from-bottom-6 duration-700">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-zinc-900 p-5 rounded-[2rem] border border-zinc-800/50 shadow-xl">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[10px] uppercase font-black text-zinc-500 tracking-widest">Coletados</span>
            <i className="fa-solid fa-check-double text-emerald-500 text-[10px]"></i>
          </div>
          <p className="text-3xl font-black text-white">{stats.total}</p>
        </div>
        <div className="bg-zinc-900 p-5 rounded-[2rem] border border-zinc-800/50 shadow-xl">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[10px] uppercase font-black text-zinc-500 tracking-widest">Tonelagem</span>
            <i className="fa-solid fa-weight-scale text-amber-500 text-[10px]"></i>
          </div>
          <p className="text-3xl font-black text-white">
            {(bundles.reduce((acc, b) => acc + (b.weight || 0), 0) / 1000).toFixed(1)} <span className="text-xs text-zinc-500">t</span>
          </p>
        </div>
      </div>

      <div className="bg-zinc-900 p-6 rounded-[2.5rem] border border-zinc-800/50 h-72 shadow-inner">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">Status da Expedição</h3>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#52525b', fontSize: 10, fontWeight: 900}} />
            <Tooltip cursor={{fill: 'rgba(255,255,255,0.03)'}} contentStyle={{backgroundColor: '#000', border: '1px solid #27272a', borderRadius: '16px'}} />
            <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={40}>
              {chartData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-zinc-900 rounded-[2.5rem] border border-zinc-800/50 overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-zinc-800 bg-zinc-950/50 flex justify-between items-center">
          <h3 className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">Log de Turno</h3>
          <button 
            onClick={() => { if(confirm('Limpar sessão de coleta?')) { localStorage.removeItem(STORAGE_KEY); window.location.reload(); } }}
            className="text-[9px] font-black text-red-500/50 uppercase px-3 py-1 hover:bg-red-500/10 rounded-full transition-all"
          >
            Limpar
          </button>
        </div>
        <div className="divide-y divide-zinc-800 max-h-96 overflow-y-auto">
          {bundles.map((b) => (
            <div key={b.id} className="p-5 flex items-center justify-between hover:bg-zinc-800/20 transition-colors">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center border border-zinc-800">
                   <i className="fa-solid fa-tag text-amber-500/40 text-[10px]"></i>
                </div>
                <div>
                  <p className="text-sm font-black text-white font-mono">{b.id}</p>
                  <p className="text-[9px] text-zinc-500 font-bold uppercase truncate max-w-[140px]">{b.material}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-black text-zinc-200">{b.weight} kg</p>
                <p className="text-[9px] text-zinc-600 font-bold uppercase">{new Date(b.lastSeen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

function AppContent() {
  const [bundles, setBundles] = useState<Bundle[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [aiSummary, setAiSummary] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);
  const location = useLocation();
  const [buffer, setBuffer] = useState('');

  const stats: InventoryStats = useMemo(() => ({
    total: bundles.length,
    inYard: bundles.filter(b => b.status === BundleStatus.YARD).length,
    loading: bundles.filter(b => b.status === BundleStatus.LOADING).length,
    shipped: bundles.filter(b => b.status === BundleStatus.SHIPPED).length,
  }), [bundles]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bundles));
    if (bundles.length > 0) {
      analyzeInventory(bundles).then(setAiSummary);
    }
  }, [bundles]);

  // Listener para leitores Bluetooth externos (RFID/Barcode em modo HID)
  useEffect(() => {
    let timeout: number;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (buffer.length > 3) {
          handleNewScan({ id: buffer.trim(), material: 'Reader Externo', weight: 0 });
          setBuffer('');
        }
      } else if (e.key.length === 1) {
        setBuffer(prev => prev + e.key);
        clearTimeout(timeout);
        timeout = window.setTimeout(() => setBuffer(''), 1500);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timeout);
    };
  }, [buffer]);

  const handleNewScan = useCallback((data: any) => {
    setIsSyncing(true);
    const newBundle: Bundle = {
      id: data.id,
      epc: data.epc || 'N/A',
      weight: data.weight || 0,
      material: data.material || 'Perfil Gerdau',
      profile: data.material,
      standard: data.standard,
      length: data.length || '12m',
      status: BundleStatus.YARD,
      lastSeen: new Date().toISOString()
    };

    setBundles(prev => {
      const exists = prev.find(b => b.id === data.id);
      if (exists) {
        if ('vibrate' in navigator) navigator.vibrate([40, 40]);
        return prev.map(b => b.id === data.id ? { ...b, lastSeen: new Date().toISOString() } : b);
      }
      return [newBundle, ...prev];
    });
    
    setTimeout(() => setIsSyncing(false), 500);
  }, []);

  return (
    <div className="min-h-screen max-w-lg mx-auto px-6 pt-10 pb-28 relative bg-black">
      {isSyncing && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-black px-8 py-3 rounded-2xl text-[10px] font-black shadow-2xl flex items-center space-x-3 animate-in slide-in-from-top-4">
          <i className="fa-solid fa-cloud-check text-base"></i>
          <span className="uppercase tracking-tighter">Dados Salvos</span>
        </div>
      )}

      <header className="flex items-center justify-between mb-12">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-amber-500 rounded-2xl flex items-center justify-center shadow-2xl shadow-amber-500/30">
            <i className="fa-solid fa-industry text-black text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tighter text-white">GERDAU <span className="text-amber-500">PRO</span></h1>
            <p className="text-[9px] text-zinc-600 font-black uppercase tracking-[0.3em] mt-0.5 italic">Industrial Mobility</p>
          </div>
        </div>
        <div className="w-3 h-3 bg-emerald-500 rounded-full shadow-[0_0_12px_#10b981]"></div>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Dashboard bundles={bundles} stats={stats} aiSummary={aiSummary} />} />
          <Route path="/scanner" element={<ScannerView onTagsFound={handleNewScan} />} />
          <Route path="/inventory" element={
            <div className="space-y-6 animate-in fade-in duration-700">
               <h2 className="text-xs font-black text-zinc-500 uppercase tracking-widest px-2">Histórico Completo</h2>
               <div className="bg-zinc-900/50 rounded-[2.5rem] border border-zinc-800/50 p-2">
                {bundles.length > 0 ? bundles.map(b => (
                  <div key={b.id} className="p-6 border-b border-zinc-800 last:border-0 flex justify-between items-center">
                    <div>
                      <p className="text-lg font-black text-white font-mono leading-none mb-1">{b.id}</p>
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-wider">{b.material}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-black text-amber-500 leading-none mb-1">{b.weight} kg</p>
                      <p className="text-[9px] text-zinc-600 font-bold uppercase">{new Date(b.lastSeen).toLocaleDateString()}</p>
                    </div>
                  </div>
                )) : (
                  <div className="py-24 text-center opacity-30">
                    <i className="fa-solid fa-box-open text-4xl mb-4"></i>
                    <p className="text-xs font-black uppercase tracking-widest">Sem registros</p>
                  </div>
                )}
              </div>
            </div>
          } />
        </Routes>
      </main>

      <footer className="fixed bottom-10 left-8 right-8 z-40">
        <nav className="bg-zinc-900/80 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] p-2 flex items-center justify-between shadow-2xl">
          <Link to="/" className={`flex flex-col items-center p-4 rounded-3xl flex-1 transition-all ${location.pathname === '/' ? 'text-amber-500 bg-amber-500/10' : 'text-zinc-600'}`}>
            <i className="fa-solid fa-chart-simple text-xl"></i>
            <span className="text-[8px] font-black uppercase mt-1.5 tracking-tighter">Início</span>
          </Link>
          
          <Link to="/scanner" className="relative -top-12 group">
            <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center shadow-2xl transition-all border-[6px] border-black group-active:scale-90 ${location.pathname === '/scanner' ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-400'}`}>
              <i className="fa-solid fa-expand text-3xl"></i>
            </div>
          </Link>

          <Link to="/inventory" className={`flex flex-col items-center p-4 rounded-3xl flex-1 transition-all ${location.pathname === '/inventory' ? 'text-amber-500 bg-amber-500/10' : 'text-zinc-600'}`}>
            <i className="fa-solid fa-list-check text-xl"></i>
            <span className="text-[8px] font-black uppercase mt-1.5 tracking-tighter">Lista</span>
          </Link>
        </nav>
      </footer>
    </div>
  );
}

const App: React.FC = () => (
  <Router>
    <AppContent />
  </Router>
);

export default App;
