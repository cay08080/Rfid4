
import React, { useState, useEffect, useRef } from 'react';
import { identifyTagFromImage } from '../services/geminiService';

interface ScannerViewProps {
  onTagsFound: (bundleData: any) => void;
}

const ScannerView: React.FC<ScannerViewProps> = ({ onTagsFound }) => {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastScan, setLastScan] = useState<any>(null);
  const [showSuccessFlash, setShowSuccessFlash] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastProcessedTime = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async () => {
    if (isInitializing) return;
    setIsInitializing(true);
    setErrorMessage(null);

    // Verificação Crítica: Protocolo de Segurança
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isHttps = window.location.protocol === 'https:';
    
    if (!isLocal && !isHttps) {
      setErrorMessage("ERRO DE SEGURANÇA: A câmera exige HTTPS para funcionar fora de localhost. Verifique sua URL.");
      setIsInitializing(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage("API de Mídia não detectada. Tente usar um navegador moderno (Chrome/Safari/Edge).");
      setIsInitializing(false);
      return;
    }
    
    try {
      // Estratégia de Captura Incremental (do mais específico ao mais genérico)
      const constraintsList = [
        { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } },
        { video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } },
        { video: { facingMode: "environment" } },
        { video: true }
      ];

      let stream: MediaStream | null = null;
      let lastErr: any = null;

      for (const constraints of constraintsList) {
        try {
          console.log("Tentando constraints:", constraints);
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) {
            console.log("Stream obtido com sucesso.");
            break;
          }
        } catch (e) {
          lastErr = e;
          console.warn("Falha na tentativa de constraint:", e);
        }
      }

      if (stream) {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          
          // Garantir que o vídeo carregou e deu play
          await new Promise<void>((resolve, reject) => {
            if (!videoRef.current) return reject();
            
            const timeout = setTimeout(() => reject(new Error("Timeout ao carregar vídeo")), 5000);

            videoRef.current.onloadedmetadata = () => {
              clearTimeout(timeout);
              videoRef.current?.play()
                .then(() => {
                  console.log("Vídeo em reprodução.");
                  resolve();
                })
                .catch(err => {
                  console.error("Erro ao dar play:", err);
                  reject(err);
                });
            };
          });
          
          setIsCameraActive(true);
        }
      } else {
        throw lastErr || new Error("Nenhum hardware de vídeo disponível.");
      }
    } catch (err: any) {
      console.error("Erro fatal na câmera:", err);
      let msg = "Falha ao acessar câmera.";
      
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = "ACESSO NEGADO: Verifique as permissões de câmera no seu navegador.";
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = "HARDWARE NÃO ENCONTRADO: Nenhuma câmera detectada neste dispositivo.";
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        msg = "CÂMERA EM USO: Outro aplicativo está usando a câmera neste momento.";
      } else {
        msg = `ERRO: ${err.message || "Tente atualizar a página."}`;
      }
      setErrorMessage(msg);
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    let frameId: number;
    const processLoop = async () => {
      if (isCameraActive && !isProcessing) {
        const now = Date.now();
        // IA processa a cada 3.5 segundos (balanceamento ideal precisão/consumo)
        if (now - lastProcessedTime.current > 3500) {
          lastProcessedTime.current = now;
          await captureAndScan();
        }
      }
      frameId = requestAnimationFrame(processLoop);
    };
    if (isCameraActive) frameId = requestAnimationFrame(processLoop);
    return () => cancelAnimationFrame(frameId);
  }, [isCameraActive, isProcessing]);

  const captureAndScan = async () => {
    if (!videoRef.current || !canvasRef.current || isProcessing) return;

    setIsProcessing(true);
    const context = canvasRef.current.getContext('2d');
    if (context && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context.drawImage(videoRef.current, 0, 0);
      
      try {
        const base64Image = canvasRef.current.toDataURL('image/jpeg', 0.8).split(',')[1];
        const result = await identifyTagFromImage(base64Image);
        if (result && result.found) {
          setLastScan(result);
          onTagsFound(result);
          setShowSuccessFlash(true);
          setTimeout(() => setShowSuccessFlash(false), 800);
          if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);
        }
      } catch (e) {
        console.error("Falha no processamento IA:", e);
      }
    }
    setIsProcessing(false);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Limpeza ao desmontar componente
  useEffect(() => {
    return () => stopCamera();
  }, []);

  return (
    <div className="flex flex-col h-[78vh] space-y-4 animate-in fade-in duration-700">
      <div className={`relative flex-1 bg-zinc-950 rounded-[3rem] overflow-hidden border-2 transition-all duration-500 shadow-2xl ${showSuccessFlash ? 'border-emerald-500 shadow-emerald-500/40 scale-[1.01]' : 'border-zinc-800'}`}>
        {!isCameraActive ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center space-y-10 p-12 text-center bg-gradient-to-b from-zinc-900 to-black">
            <div className="relative">
              <div className={`w-28 h-28 ${errorMessage ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/20'} rounded-[2.5rem] flex items-center justify-center border transition-colors duration-500`}>
                {isInitializing ? (
                  <i className="fa-solid fa-circle-notch fa-spin text-4xl text-amber-500"></i>
                ) : (
                  <i className={`fa-solid ${errorMessage ? 'fa-triangle-exclamation text-red-500' : 'fa-camera-viewfinder text-amber-500'} text-4xl`}></i>
                )}
              </div>
              {isInitializing && <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-black rounded-full border border-zinc-800 flex items-center justify-center animate-pulse"><i className="fa-solid fa-gear text-[10px] text-amber-500"></i></div>}
            </div>
            
            <div className="space-y-4">
              <h3 className={`font-black text-2xl tracking-tighter uppercase ${errorMessage ? 'text-red-500' : 'text-white'}`}>
                {errorMessage ? "BLOQUEIO DE SISTEMA" : "COLETOR INTELIGENTE"}
              </h3>
              <p className="text-zinc-500 text-xs font-bold leading-relaxed px-4 uppercase tracking-widest">
                {errorMessage || "POSICIONE A ETIQUETA AMARELA DENTRO DA MOLDURA PARA LEITURA AUTOMÁTICA"}
              </p>
            </div>

            <button 
              onClick={startCamera}
              disabled={isInitializing}
              className={`w-full py-6 font-black rounded-2xl shadow-2xl transition-all flex items-center justify-center space-x-4 active:scale-95 disabled:opacity-50 ${errorMessage ? 'bg-zinc-800 text-white border border-zinc-700' : 'bg-amber-500 text-black shadow-amber-500/20'}`}
            >
              {isInitializing ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i>
                  <span>CONECTANDO HARDWARE...</span>
                </>
              ) : (
                <>
                  <i className={`fa-solid ${errorMessage ? 'fa-rotate-right' : 'fa-bolt-lightning'}`}></i>
                  <span>{errorMessage ? "TENTAR NOVAMENTE" : "INICIAR LEITOR IA"}</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <>
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className="w-full h-full object-cover brightness-110 contrast-110" 
            />
            
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              <div className={`w-[280px] h-[400px] border-2 rounded-[3rem] relative transition-all duration-300 ${isProcessing ? 'border-amber-500 scale-105 shadow-[0_0_40px_rgba(245,158,11,0.2)]' : 'border-white/20'}`}>
                {/* Cantos Estilizados */}
                <div className="absolute -top-1 -left-1 w-12 h-12 border-t-8 border-l-8 border-amber-500 rounded-tl-[2rem]"></div>
                <div className="absolute -top-1 -right-1 w-12 h-12 border-t-8 border-r-8 border-amber-500 rounded-tr-[2rem]"></div>
                <div className="absolute -bottom-1 -left-1 w-12 h-12 border-b-8 border-l-8 border-amber-500 rounded-bl-[2rem]"></div>
                <div className="absolute -bottom-1 -right-1 w-12 h-12 border-b-8 border-r-8 border-amber-500 rounded-br-[2rem]"></div>
                
                {isProcessing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px] rounded-[3rem]">
                     <div className="bg-amber-500 text-black px-5 py-2 rounded-full text-[10px] font-black animate-bounce shadow-xl">
                       EXTRAINDO DADOS...
                     </div>
                  </div>
                )}
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-500 to-transparent shadow-[0_0_20px_#f59e0b] animate-[scanLine_2.5s_infinite]"></div>
              </div>
              
              <p className="mt-8 text-[10px] font-black text-white/50 uppercase tracking-[0.4em] bg-black/40 px-6 py-2 rounded-full backdrop-blur-md">
                MODO INDUSTRIAL ATIVO
              </p>
            </div>

            <button 
              onClick={stopCamera} 
              className="absolute top-8 right-8 w-14 h-14 bg-black/60 backdrop-blur-xl rounded-2xl flex items-center justify-center text-white border border-white/10 active:scale-90 transition-transform"
            >
              <i className="fa-solid fa-power-off text-xl"></i>
            </button>
          </>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      <div className="bg-zinc-900 p-6 rounded-[2.5rem] border border-zinc-800 shadow-2xl relative overflow-hidden group">
        <div className="absolute top-0 left-0 w-1 h-full bg-amber-500 transition-all duration-500 group-hover:w-2"></div>
        {lastScan ? (
          <div className="flex justify-between items-center animate-in slide-in-from-right-4 duration-500">
            <div className="space-y-1">
              <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">ID Gerdau</p>
              <p className="text-base font-mono font-bold text-white tracking-tighter">{lastScan.id}</p>
            </div>
            <div className="text-right space-y-1">
              <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">Peso Bruto</p>
              <p className="text-xl font-black text-amber-500 leading-none">{lastScan.weight} <span className="text-[10px] text-zinc-600">KG</span></p>
            </div>
          </div>
        ) : (
          <div className="flex items-center space-x-4 opacity-40">
            <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center border border-zinc-800">
              <i className="fa-solid fa-barcode text-zinc-600"></i>
            </div>
            <p className="text-zinc-600 text-[10px] font-black uppercase tracking-widest">
              Aguardando leitura de tag Gerdau
            </p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes scanLine {
          0% { top: 5%; opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { top: 95%; opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default ScannerView;
