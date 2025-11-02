
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChatMessage, Diagnosis, MarketAnalysis, AppView, SoilAnalysis } from './types';
import * as gemini from './services/geminiService';
import { playAudio } from './services/audioUtils';
import { useMediaRecorder } from './hooks/useMediaRecorder';
import {
  MessageSquare, Camera, RefreshCw, Leaf, ShoppingCart, Loader2, Bot, Upload, X, FlaskConical, ArrowLeft
} from './components/Icons';
import ChatModal from './components/ChatModal';
import CameraModal from './components/CameraModal';
import WeatherBox from './components/WeatherBox';


const LOCAL_STORAGE_DIAGNOSES = "smartFarmerDiagnoses";
const LOCAL_STORAGE_SOIL = "smartFarmerSoilAnalyses";

const blobToDataURL = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const { isRecording, startRecording, stopRecording } = useMediaRecorder();
  
  const [dailyAdvice, setDailyAdvice] = useState("Loading daily advice...");
  const [recentDiagnoses, setRecentDiagnoses] = useState<Diagnosis[]>([]);
  const [recentSoilAnalyses, setRecentSoilAnalyses] = useState<SoilAnalysis[]>([]);

  // States for Crop Health view
  const [diagnosisImage, setDiagnosisImage] = useState<string | null>(null);
  const [diagnosisResult, setDiagnosisResult] = useState<string | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  // States for Soil Test view
  const [soilTestImage, setSoilTestImage] = useState<string | null>(null);
  const [soilTestResult, setSoilTestResult] = useState<string | null>(null);
  const [isTestingSoil, setIsTestingSoil] = useState(false);

  const getDailyAdvice = useCallback(async () => {
    setDailyAdvice("Fetching daily advice from AI...");
    try {
      const prompt = "Act as an agricultural expert for the Rajahmundry region in India. Provide one short, practical, and motivational piece of farming advice for today. The advice should be easy to understand for a local farmer. First, write the advice in English. Then, provide a clear and natural translation of the same advice in Telugu. Use headings 'English Advice:' and 'Telugu Advice:'.";
      const advice = await gemini.generateText(prompt);
      setDailyAdvice(advice);
    } catch (e) {
      setDailyAdvice("Could not fetch AI advice. Check your connection or API key.");
    }
  }, []);

  useEffect(() => {
    try {
      const storedDiagnoses = localStorage.getItem(LOCAL_STORAGE_DIAGNOSES);
      if (storedDiagnoses) setRecentDiagnoses(JSON.parse(storedDiagnoses));
      const storedSoil = localStorage.getItem(LOCAL_STORAGE_SOIL);
      if (storedSoil) setRecentSoilAnalyses(JSON.parse(storedSoil));
    } catch (e) { console.warn("localStorage load error", e); }
    getDailyAdvice();
  }, [getDailyAdvice]);
  
  useEffect(() => {
      if(isChatOpen) {
        gemini.startChat();
      }
      // Note: No explicit endChat needed with this service implementation
  }, [isChatOpen]);

  const saveDiagnosis = useCallback((text: string, imageUrl: string | null) => {
    try {
      const newItem: Diagnosis = { id: Date.now().toString(), text, imageUrl, timestamp: new Date().toISOString() };
      const updated = [newItem, ...recentDiagnoses.slice(0, 4)];
      localStorage.setItem(LOCAL_STORAGE_DIAGNOSES, JSON.stringify(updated));
      setRecentDiagnoses(updated);
    } catch (e) {
      console.error(e);
      setError("Could not save diagnosis.");
    }
  }, [recentDiagnoses]);
  
  const saveSoilAnalysis = useCallback((text: string, imageUrl: string | null) => {
    try {
      const newItem: SoilAnalysis = { id: Date.now().toString(), text, imageUrl, timestamp: new Date().toISOString() };
      const updated = [newItem, ...recentSoilAnalyses.slice(0, 4)];
      localStorage.setItem(LOCAL_STORAGE_SOIL, JSON.stringify(updated));
      setRecentSoilAnalyses(updated);
    } catch (e) {
      console.error(e);
      setError("Could not save soil analysis.");
    }
  }, [recentSoilAnalyses]);

  const addMessage = (message: Omit<ChatMessage, 'timestamp'>) => {
    setChatMessages(prev => [...prev, {...message, timestamp: Date.now()}]);
  }

  const playAndLogAudio = useCallback(async (text: string) => {
    try {
      const audioBase64 = await gemini.generateSpeech(text);
      await playAudio(audioBase64);
    } catch (err: any) {
      console.error("Audio playback error:", err);
      setError("Could not generate audio response.");
    }
  }, []);

  const handleSendMessage = useCallback(async (text: string) => {
    if (!text || isLoading) return;
    addMessage({ role: 'user', text });
    setCurrentInput("");
    setIsLoading(true);
    try {
      const responseText = await gemini.sendMessageInChat(text);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
    } catch (err: any) {
      const errorMsg = `AI Error: ${err.message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, playAndLogAudio]);
  
  const handleSendImageInChat = useCallback(async (fileOrBase64: File | string) => {
    let imageBase64: string, dataUrl: string, mimeType: string;
    const userPrompt = "Please diagnose this crop disease from the image and provide a step-by-step remedy.";
    
    setIsLoading(true);
    if (typeof fileOrBase64 === 'string') {
      dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
      imageBase64 = fileOrBase64;
      mimeType = 'image/jpeg';
    } else {
      mimeType = fileOrBase64.type;
      dataUrl = await blobToDataURL(fileOrBase64);
      imageBase64 = dataUrl.split(',')[1];
    }
    addMessage({ role: 'user', text: userPrompt, image: dataUrl });
    
    try {
      const responseText = await gemini.sendMessageWithImageInChat(userPrompt, imageBase64, mimeType);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
      saveDiagnosis(responseText, dataUrl);
    } catch (err: any) {
      const errorMsg = `Vision API Error: ${err.message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [playAndLogAudio, saveDiagnosis]);

  const handleStopRecording = useCallback(async () => {
    const audioBlob = await stopRecording();
    if (!audioBlob) return;
    setIsLoading(true);
    try {
      const audioDataUrl = await blobToDataURL(audioBlob);
      const audioBase64 = audioDataUrl.split(',')[1];
      const transcribedText = await gemini.transcribeAudio(audioBase64, audioBlob.type);
      addMessage({ role: 'user', text: `(Voice) ${transcribedText}`});
      const responseText = await gemini.sendMessageInChat(transcribedText);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
    } catch (err: any) {
      const errorMsg = `Voice Error: ${err.message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [stopRecording, playAndLogAudio]);

  const handleStartDiagnosis = useCallback(async (fileOrBase64: File | string) => {
    setIsDiagnosing(true);
    setDiagnosisResult(null);

    let imageBase64: string, dataUrl: string, mimeType: string;
    if (typeof fileOrBase64 === 'string') {
        dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
        imageBase64 = fileOrBase64;
        mimeType = 'image/jpeg';
    } else {
        mimeType = fileOrBase64.type;
        dataUrl = await blobToDataURL(fileOrBase64);
        imageBase64 = dataUrl.split(',')[1];
    }
    setDiagnosisImage(dataUrl);
    
    try {
        const responseText = await gemini.getCropDiagnosis(imageBase64, mimeType);
        setDiagnosisResult(responseText);
        saveDiagnosis(responseText, dataUrl);
    } catch (err: any) {
        const errorMsg = `Diagnosis API Error: ${err.message}`;
        setDiagnosisResult(errorMsg);
        setError(errorMsg);
    } finally {
        setIsDiagnosing(false);
    }
  }, [saveDiagnosis]);
  
  const handleStartSoilTest = useCallback(async (fileOrBase64: File | string) => {
    setIsTestingSoil(true);
    setSoilTestResult(null);

    let imageBase64: string, dataUrl: string, mimeType: string;
    if (typeof fileOrBase64 === 'string') {
        dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
        imageBase64 = fileOrBase64;
        mimeType = 'image/jpeg';
    } else {
        mimeType = fileOrBase64.type;
        dataUrl = await blobToDataURL(fileOrBase64);
        imageBase64 = dataUrl.split(',')[1];
    }
    setSoilTestImage(dataUrl);
    
    try {
        const responseText = await gemini.getSoilAnalysis(imageBase64, mimeType);
        setSoilTestResult(responseText);
        saveSoilAnalysis(responseText, dataUrl);
    } catch (err: any) {
        const errorMsg = `Soil Test API Error: ${err.message}`;
        setSoilTestResult(errorMsg);
        setError(errorMsg);
    } finally {
        setIsTestingSoil(false);
    }
  }, [saveSoilAnalysis]);

  const clearDiagnosis = () => {
    setDiagnosisImage(null);
    setDiagnosisResult(null);
  };
  
  const clearSoilTest = () => {
    setSoilTestImage(null);
    setSoilTestResult(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        <main className="mt-6 md:col-span-3">
          <Header />
          <div className="mt-8">
            {view === 'dashboard' && <Dashboard 
                onNavigate={setView} 
                onOpenChat={() => setIsChatOpen(true)} 
                dailyAdvice={dailyAdvice} 
                onRefreshAdvice={getDailyAdvice} 
                recentDiagnoses={recentDiagnoses}
                recentSoilAnalyses={recentSoilAnalyses} 
            />}
            {view === 'marketplace' && <Marketplace onBack={() => setView('dashboard')} />}
            {view === 'cropHealth' && <CropHealthView 
                onBack={() => { setView('dashboard'); clearDiagnosis(); }}
                onDiagnose={handleStartDiagnosis}
                onOpenCamera={() => setIsCameraOpen(true)}
                imagePreview={diagnosisImage}
                clearImage={clearDiagnosis}
                result={diagnosisResult}
                isDiagnosing={isDiagnosing}
            />}
            {view === 'soilTest' && <SoilTestView 
                onBack={() => { setView('dashboard'); clearSoilTest(); }}
                onTest={handleStartSoilTest}
                onOpenCamera={() => setIsCameraOpen(true)}
                imagePreview={soilTestImage}
                clearImage={clearSoilTest}
                result={soilTestResult}
                isTesting={isTestingSoil}
            />}
          </div>
        </main>
        
        <aside className="hidden md:block md:col-span-1 mt-6">
           <WeatherBox />
        </aside>
        
        <ChatModal
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          messages={chatMessages}
          currentInput={currentInput}
          setCurrentInput={setCurrentInput}
          onSendMessage={handleSendMessage}
          onSendImage={handleSendImageInChat}
          isRecording={isRecording}
          onStartRecording={startRecording}
          onStopRecording={handleStopRecording}
          isLoading={isLoading}
        />

        <CameraModal
          isOpen={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onCapture={(imageBase64) => {
              if (view === 'cropHealth') {
                  handleStartDiagnosis(imageBase64);
              } else if (view === 'soilTest') {
                  handleStartSoilTest(imageBase64);
              } else {
                  handleSendImageInChat(imageBase64);
              }
          }}
        />
        
        {error && <ErrorToast message={error} onClose={() => setError(null)} />}
      </div>
    </div>
  );
}

const Header = () => (
    <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-2xl shadow-lg">🌾</div>
        <div>
            <h1 className="text-2xl font-bold text-slate-900">Smart Farmer AI</h1>
            <p className="text-sm text-slate-500">Your Digital Farming Partner</p>
        </div>
        </div>
    </header>
);

const Dashboard = ({ onNavigate, onOpenChat, dailyAdvice, onRefreshAdvice, recentDiagnoses, recentSoilAnalyses }: { onNavigate: (view: AppView) => void; onOpenChat: () => void; dailyAdvice: string; onRefreshAdvice: () => void; recentDiagnoses: Diagnosis[], recentSoilAnalyses: SoilAnalysis[] }) => (
    <div className="space-y-8 animate-fade-in">
        <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Hello Farmer 👋</h2>
                    <p className="mt-1 text-slate-600">Here's your AI-powered advice for today.</p>
                </div>
                <button onClick={onRefreshAdvice} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 transition-colors active:scale-95">
                    <RefreshCw size={16} /> <span className="hidden sm:inline">Refresh</span>
                </button>
            </div>
            <div className="mt-4 p-4 bg-emerald-50 rounded-xl border border-emerald-200 min-h-[80px]">
                <h3 className="text-sm text-emerald-800 font-semibold">Daily AI Tip</h3>
                <div className="mt-2 text-slate-700 whitespace-pre-line text-sm" dangerouslySetInnerHTML={{ __html: dailyAdvice.replace(/English Advice:|Telugu Advice:/g, (match) => `<strong class="text-emerald-900">${match}</strong>`) }} />
            </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard title="Crop Health" icon={<Leaf size={28} />} onClick={() => onNavigate('cropHealth')} />
            <DashboardCard title="Soil Test" icon={<FlaskConical size={28} />} onClick={() => onNavigate('soilTest')} />
            <DashboardCard title="Marketplace" icon={<ShoppingCart size={28} />} onClick={() => onNavigate('marketplace')} />
            <DashboardCard title="AI Chat" icon={<MessageSquare size={28} />} onClick={onOpenChat} />
        </div>

        <div>
          <CropHealthView/>
          <SoilTestView/>
          <Marketplace onBack={function (): void {
        throw new Error('Function not implemented.');
      } }/>
          

        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
             <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200">
                 <div className="flex items-center gap-3 mb-3">
                    <Leaf className="text-emerald-500" />
                    <h3 className="font-semibold text-slate-700">Recent Crop Diagnoses</h3>
                </div>
                {recentDiagnoses.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-3 text-center py-4">No saved diagnoses yet.</p>
                ) : (
                    <ul className="space-y-3">
                    {recentDiagnoses.map(d => (
                        <li key={d.id} className="flex items-center gap-3">
                        {d.imageUrl ? <img src={d.imageUrl} alt="crop" className="w-12 h-12 rounded-md object-cover bg-slate-100" /> : <div className="w-12 h-12 bg-slate-100 rounded-md flex items-center justify-center"><Leaf/></div>}
                        <div className="text-sm overflow-hidden">
                            <div className="font-medium text-slate-800 truncate">{d.text.split(/[\n.]/)[0]}</div>
                            <div className="text-xs text-slate-500">{new Date(d.timestamp).toLocaleDateString()}</div>
                        </div>
                        </li>
                    ))}
                    </ul>
                )}
            </div>
             <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200">
                 <div className="flex items-center gap-3 mb-3">
                    <FlaskConical className="text-amber-600" />
                    <h3 className="font-semibold text-slate-700">Recent Soil Analyses</h3>
                </div>
                {recentSoilAnalyses.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-3 text-center py-4">No saved soil analyses yet.</p>
                ) : (
                    <ul className="space-y-3">
                    {recentSoilAnalyses.map(d => (
                        <li key={d.id} className="flex items-center gap-3">
                        {d.imageUrl ? <img src={d.imageUrl} alt="soil" className="w-12 h-12 rounded-md object-cover bg-slate-100" /> : <div className="w-12 h-12 bg-slate-100 rounded-md flex items-center justify-center"><FlaskConical/></div>}
                        <div className="text-sm overflow-hidden">
                            <div className="font-medium text-slate-800 truncate">{d.text.split(/[\n.]/)[0]}</div>
                            <div className="text-xs text-slate-500">{new Date(d.timestamp).toLocaleDateString()}</div>
                        </div>
                        </li>
                    ))}
                    </ul>
                )}
            </div>
        </div>
    </div>
);

const DashboardCard = ({ title, icon, onClick }: { title: string; icon: React.ReactElement; onClick: () => void; }) => (
    <button onClick={onClick} className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all text-center aspect-square group">
        <div className="flex items-center justify-center w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mb-3 transition-colors group-hover:bg-emerald-500 group-hover:text-white">{icon}</div>
        <h4 className="font-semibold text-slate-800 text-sm sm:text-base">{title}</h4>
    </button>
);

const Marketplace = ({ onBack }: { onBack: () => void; }) => {
    const [crop, setCrop] = useState('');
    const [region, setRegion] = useState('');
    const [analysis, setAnalysis] = useState<MarketAnalysis | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!crop || !region) {
            setError("Please enter both crop and region.");
            return;
        }
        setLoading(true);
        setError(null);
        setAnalysis(null);
        try {
            const resultText = await gemini.getMarketAnalysis(crop, region);
            setAnalysis(resultText);
        } catch (err: any) {
            console.error(err);
            setError("Could not get market analysis from AI. Please try again.");
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <ShoppingCart className="text-emerald-600" size={28}/>
                    <h2 className="text-xl font-bold">Marketplace Advisor</h2>
                </div>
                <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> </button>
            </div>
            <p className="text-slate-600">Get AI insights on where to sell your crops for the best price, locally and internationally.</p>
            
            <form onSubmit={handleSearch} className="grid sm:grid-cols-3 gap-4 items-end">
                <div className="w-full">
                    <label htmlFor="crop" className="text-sm font-medium text-slate-700">Crop Name</label>
                    <input id="crop" value={crop} onChange={e => setCrop(e.target.value)} placeholder="e.g., Basmati Rice" className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
                </div>
                <div className="w-full">
                    <label htmlFor="region" className="text-sm font-medium text-slate-700">Your Location</label>
                    <input id="region" value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g., Rajahmundry" className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
                </div>
                <button type="submit" disabled={loading} className="w-full px-4 py-2 bg-emerald-600 text-white rounded-md font-semibold hover:bg-emerald-700 disabled:bg-slate-400 flex items-center justify-center gap-2 transition-colors active:scale-95">
                    {loading ? <><Loader2 className="animate-spin" />Analyzing...</> : 'Get AI Advice'}
                </button>
            </form>

            {error && <p className="text-red-500 text-sm">{error}</p>}

            {analysis && (
                <div className="mt-6 grid md:grid-cols-2 gap-6 animate-fade-in">
                    <MarketResultCard title="Price & Local Markets">
                        <p><strong>Price Range:</strong> {analysis.priceRange}</p>
                        <p className="mt-2"><strong>Top Local Markets:</strong></p>
                        <p className="whitespace-pre-line">{analysis.localMarkets}</p>
                    </MarketResultCard>
                     <MarketResultCard title="Export Opportunities">
                        <p><strong>Top Destinations & Standards:</strong></p>
                        <p className="whitespace-pre-line">{analysis.exportOpportunities}</p>
                    </MarketResultCard>
                    <div className="md:col-span-2 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg">
                        <h4 className="font-bold text-yellow-800">🤖 AI Pro Tip</h4>
                        <p className="mt-1 text-yellow-700">{analysis.aiProTip}</p>
                    </div>
                </div>
            )}
        </div>
    )
};

const CropHealthView: React.FC<{
  onBack: () => void;
  onDiagnose: (file: File | string) => void;
  onOpenCamera: () => void;
  imagePreview: string | null;
  clearImage: () => void;
  result: string | null;
  isDiagnosing: boolean;
}> = ({ onBack, onDiagnose, onOpenCamera, imagePreview, clearImage, result, isDiagnosing }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onDiagnose(file);
  };

  return (
      <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                  <Leaf className="text-emerald-600" size={28}/>
                  <h2 className="text-xl font-bold">AI Crop Health Doctor</h2>
              </div>
              <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> </button>
          </div>
          <p className="text-slate-600">Upload or take a photo of an affected crop leaf for an instant AI diagnosis and remedy plan.</p>

          <div className="grid md:grid-cols-2 gap-6 items-start mt-4">
              <div className="space-y-4">
                  {!imagePreview && (
                      <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-slate-500 text-center">
                          <Upload size={40} className="mb-2" />
                          <h3 className="font-semibold text-slate-700">Upload Your Crop Image</h3>
                          <p className="text-sm mt-1">Get an instant diagnosis from our AI.</p>
                           <div className="flex flex-col sm:flex-row gap-4 mt-4 w-full">
                              <button onClick={() => fileInputRef.current?.click()} className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-md font-semibold hover:bg-emerald-700 active:scale-95 transition-colors">Upload</button>
                              <button onClick={onOpenCamera} className="flex-1 px-4 py-2 bg-slate-700 text-white rounded-md font-semibold hover:bg-slate-800 active:scale-95 transition-colors">Use Camera</button>
                          </div>
                      </div>
                  )}
                  {imagePreview && (
                      <div className="relative">
                          <img src={imagePreview} alt="Crop preview" className="w-full rounded-lg shadow-md" />
                          <button onClick={clearImage} className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors">
                              <X size={18} />
                          </button>
                      </div>
                  )}
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
              </div>

              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 min-h-[200px] flex flex-col">
                  <h4 className="font-bold text-slate-800 mb-2 flex-shrink-0">AI Diagnosis Result</h4>
                  <div className="flex-grow flex items-center justify-center">
                    {isDiagnosing && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500">
                            <Loader2 className="animate-spin mb-2" size={32} />
                            <p>AI is analyzing your image...</p>
                        </div>
                    )}
                    {result && <div className="text-sm text-slate-700 space-y-2 whitespace-pre-wrap w-full">{result}</div>}
                    {!isDiagnosing && !result && (
                         <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center">
                            <Bot size={32} className="mb-2"/>
                            <p>Your diagnosis will appear here.</p>
                        </div>
                    )}
                  </div>
              </div>
          </div>
      </div>
  );
};

const SoilTestView: React.FC<{
  onBack: () => void;
  onTest: (file: File | string) => void;
  onOpenCamera: () => void;
  imagePreview: string | null;
  clearImage: () => void;
  result: string | null;
  isTesting: boolean;
}> = ({ onBack, onTest, onOpenCamera, imagePreview, clearImage, result, isTesting }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onTest(file);
  };

  return (
      <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                  <FlaskConical className="text-amber-600" size={28}/>
                  <h2 className="text-xl font-bold">AI Soil Analysis</h2>
              </div>
              <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/></button>
          </div>
          <p className="text-slate-600">Upload or take a photo of a soil sample for an AI-powered analysis of its type, quality, and recommendations.</p>

          <div className="grid md:grid-cols-2 gap-6 items-start mt-4">
              <div className="space-y-4">
                  {!imagePreview && (
                      <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-slate-500 text-center">
                          <Upload size={40} className="mb-2" />
                          <h3 className="font-semibold text-slate-700">Upload Your Soil Image</h3>
                          <p className="text-sm mt-1">Get an instant analysis from our AI.</p>
                           <div className="flex flex-col sm:flex-row gap-4 mt-4 w-full">
                              <button onClick={() => fileInputRef.current?.click()} className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-md font-semibold hover:bg-amber-700 active:scale-95 transition-colors">Upload</button>
                              <button onClick={onOpenCamera} className="flex-1 px-4 py-2 bg-slate-700 text-white rounded-md font-semibold hover:bg-slate-800 active:scale-95 transition-colors">Use Camera</button>
                          </div>
                      </div>
                  )}
                  {imagePreview && (
                      <div className="relative">
                          <img src={imagePreview} alt="Soil preview" className="w-full rounded-lg shadow-md" />
                          <button onClick={clearImage} className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors">
                              <X size={18} />
                          </button>
                      </div>
                  )}
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
              </div>

              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 min-h-[200px] flex flex-col">
                  <h4 className="font-bold text-slate-800 mb-2 flex-shrink-0">AI Soil Analysis Result</h4>
                  <div className="flex-grow flex items-center justify-center">
                    {isTesting && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500">
                            <Loader2 className="animate-spin mb-2" size={32} />
                            <p>AI is analyzing your soil...</p>
                        </div>
                    )}
                    {result && <div className="text-sm text-slate-700 space-y-2 whitespace-pre-wrap w-full">{result}</div>}
                    {!isTesting && !result && (
                         <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center">
                            <Bot size={32} className="mb-2"/>
                            <p>Your soil analysis will appear here.</p>
                        </div>
                    )}
                  </div>
              </div>
          </div>
      </div>
  );
};


const MarketResultCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
        <h4 className="font-bold text-slate-800 mb-2">{title}</h4>
        <div className="text-sm text-slate-700 space-y-1">{children}</div>
    </div>
);

const ErrorToast: React.FC<{message: string; onClose: () => void}> = ({ message, onClose }) => (
    <div className="fixed right-6 bottom-6 bg-red-600 text-white p-4 rounded-xl shadow-lg z-[100] max-w-sm animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="flex-1 text-sm font-medium">{message}</div>
        <button onClick={onClose} className="p-1 -m-1 rounded-full hover:bg-red-700">
            <X size={18} />
        </button>
      </div>
    </div>
  );
