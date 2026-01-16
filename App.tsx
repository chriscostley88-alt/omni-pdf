
import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, 
  Upload, 
  Download, 
  Sparkles, 
  Trash2, 
  Plus, 
  Image as ImageIcon,
  Loader2,
  ChevronRight,
  Monitor,
  Camera,
  X
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { DocumentSection, AiAction } from './types';
import { gemini } from './services/geminiService';

// Helper components defined outside to avoid re-rendering issues
const SidebarItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}> = ({ icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="flex items-center w-full p-3 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group"
  >
    <div className="p-2 bg-slate-100 rounded-md group-hover:bg-indigo-100 transition-colors">
      {icon}
    </div>
    <span className="ml-3 font-medium text-sm">{label}</span>
    <ChevronRight className="ml-auto w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
  </button>
);

const App: React.FC = () => {
  const [sections, setSections] = useState<DocumentSection[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const addTextSection = () => {
    const newSection: DocumentSection = {
      id: crypto.randomUUID(),
      type: 'text',
      content: '',
    };
    setSections([...sections, newSection]);
  };

  const removeSection = (id: string) => {
    setSections(sections.filter(s => s.id !== id));
  };

  const updateSection = (id: string, content: string) => {
    setSections(sections.map(s => s.id === id ? { ...s, content } : s));
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraOpen(true);
    } catch (err) {
      console.error("Error accessing camera:", err);
      setStatus("Could not access camera.");
      setTimeout(() => setStatus(''), 3000);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL('image/png');
      
      stopCamera();
      setIsProcessing(true);
      setStatus("AI Scanning capture...");

      try {
        const extractedText = await gemini.extractFromImage(base64);
        setSections(prev => [...prev, {
          id: crypto.randomUUID(),
          type: 'text',
          content: extractedText,
          originalFileName: 'Camera Scan'
        }]);
      } catch (error) {
        console.error(error);
        setStatus('Error extracting text from photo.');
      }
      setIsProcessing(false);
      setStatus('');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setStatus('Processing uploads...');

    const uploadedFiles = Array.from(files) as File[];

    for (const file of uploadedFiles) {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64 = event.target?.result as string;
          setStatus(`Analyzing ${file.name} with AI...`);
          try {
            const extractedText = await gemini.extractFromImage(base64);
            setSections(prev => [...prev, {
              id: crypto.randomUUID(),
              type: 'text',
              content: extractedText,
              originalFileName: file.name
            }]);
          } catch (error) {
            console.error(error);
            setStatus('Error extracting text from image.');
          }
        };
        reader.readAsDataURL(file);
      } else if (file.type === 'text/plain') {
        const text = await file.text();
        setSections(prev => [...prev, {
          id: crypto.randomUUID(),
          type: 'text',
          content: text,
          originalFileName: file.name
        }]);
      } else if (file.type === 'application/pdf') {
        setStatus('PDF extraction requires advanced parsing. Currently only Image/Text supported.');
      }
    }
    
    setTimeout(() => {
      setIsProcessing(false);
      setStatus('');
    }, 1000);
  };

  const applyAiAction = async (id: string, action: AiAction) => {
    const section = sections.find(s => s.id === id);
    if (!section || !section.content) return;

    setIsProcessing(true);
    setStatus(`AI is applying ${action.toLowerCase()}...`);
    try {
      const result = await gemini.processContent(section.content, action);
      updateSection(id, result);
    } catch (error) {
      console.error(error);
      setStatus('AI processing failed.');
    }
    setIsProcessing(false);
    setStatus('');
  };

  const generatePdf = () => {
    const doc = new jsPDF();
    let y = 20;
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxLineWidth = pageWidth - margin * 2;

    sections.forEach((section, index) => {
      if (section.content) {
        const lines = doc.splitTextToSize(section.content, maxLineWidth);
        
        if (y + (lines.length * 7) > doc.internal.pageSize.getHeight() - margin) {
          doc.addPage();
          y = margin;
        }

        doc.setFontSize(11);
        doc.setTextColor(50, 50, 50);
        doc.text(lines, margin, y);
        y += (lines.length * 7) + 10;
      }
    });

    doc.save('omnipdf-export.pdf');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* CAMERA MODAL */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center">
          <div className="absolute top-6 right-6 z-[110]">
            <button 
              onClick={stopCamera}
              className="bg-white/10 hover:bg-white/20 text-white p-3 rounded-full backdrop-blur-md transition-all"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          
          <div className="relative w-full max-w-2xl aspect-[3/4] overflow-hidden bg-slate-900 rounded-2xl shadow-2xl border border-white/10 mx-4">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              className="w-full h-full object-cover"
            />
            {/* Guide Overlay */}
            <div className="absolute inset-8 border-2 border-dashed border-white/30 rounded-lg pointer-events-none flex items-center justify-center">
              <span className="text-white/40 text-xs font-bold uppercase tracking-widest">Align Document</span>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center">
            <button 
              onClick={capturePhoto}
              className="w-20 h-20 bg-white rounded-full flex items-center justify-center border-4 border-slate-700 hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/5"
            >
              <div className="w-16 h-16 bg-slate-100 rounded-full border border-slate-300" />
            </button>
            <p className="text-white/60 mt-4 font-medium">Capture document photo for AI scan</p>
          </div>
          
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* LEFT SIDEBAR */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-sm z-10">
        <div className="p-6 border-b border-slate-100 flex items-center space-x-3">
          <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-200">
            <FileText className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">OmniPDF</h1>
        </div>

        <nav className="flex-1 p-4 space-y-6 overflow-y-auto custom-scrollbar">
          <div>
            <p className="px-3 mb-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">Quick Actions</p>
            <div className="space-y-1">
              <SidebarItem 
                icon={<Plus className="w-4 h-4 text-indigo-600" />} 
                label="New Text Block" 
                onClick={addTextSection} 
              />
              <SidebarItem 
                icon={<Camera className="w-4 h-4 text-rose-600" />} 
                label="Scan Document" 
                onClick={startCamera} 
              />
              <div className="relative">
                <input
                  type="file"
                  multiple
                  accept="image/*,.txt"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={handleFileUpload}
                  disabled={isProcessing}
                />
                <SidebarItem 
                  icon={<Upload className="w-4 h-4 text-emerald-600" />} 
                  label="Upload Files" 
                  onClick={() => {}} 
                  disabled={isProcessing}
                />
              </div>
            </div>
          </div>

          <div>
            <p className="px-3 mb-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">Project Tools</p>
            <div className="space-y-1">
              <SidebarItem 
                icon={<Monitor className="w-4 h-4 text-sky-600" />} 
                label="Preview PDF" 
                onClick={generatePdf} 
                disabled={sections.length === 0}
              />
              <SidebarItem 
                icon={<Download className="w-4 h-4 text-purple-600" />} 
                label="Export to PDF" 
                onClick={generatePdf} 
                disabled={sections.length === 0}
              />
            </div>
          </div>

          {sections.length > 0 && (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center space-x-2 text-indigo-600 mb-3">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-tight">AI Assistant Ready</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Use the sparkle icon on any block to rewrite, summarize, or refine your content with Gemini.
              </p>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Progress</span>
            <span>{sections.length} blocks</span>
          </div>
          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
            <div 
              className="bg-indigo-500 h-full transition-all duration-500" 
              style={{ width: `${Math.min(sections.length * 10, 100)}%` }}
            />
          </div>
        </div>
      </aside>

      {/* MAIN EDITOR AREA */}
      <main className="flex-1 overflow-y-auto relative custom-scrollbar flex flex-col items-center py-12 px-6">
        {/* Status Bar */}
        {status && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 animate-bounce">
            <div className="glass-effect border border-indigo-100 shadow-2xl px-6 py-3 rounded-full flex items-center space-x-3">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span className="text-sm font-medium text-slate-700">{status}</span>
            </div>
          </div>
        )}

        <div className="w-full max-w-4xl space-y-8">
          {sections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 text-center space-y-6">
              <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center">
                <Upload className="w-10 h-10 text-indigo-200" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Your workspace is empty</h2>
                <p className="text-slate-500 mt-2 max-w-sm">
                  Scan a document, upload an image, or start typing to build your professional PDF.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-4">
                <button 
                  onClick={startCamera}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center space-x-2"
                >
                  <Camera className="w-5 h-5" />
                  <span>Scan with Camera</span>
                </button>
                <button 
                  onClick={addTextSection}
                  className="bg-white border border-slate-200 text-slate-600 px-6 py-3 rounded-xl font-bold shadow-sm hover:bg-slate-50 transition-all flex items-center space-x-2"
                >
                  <Plus className="w-5 h-5" />
                  <span>New Text Block</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <header className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-bold text-slate-900">Document Editor</h2>
                  <p className="text-slate-500">Arrange and refine your content blocks below.</p>
                </div>
                <button 
                  onClick={generatePdf}
                  className="bg-slate-900 text-white px-6 py-2 rounded-lg font-medium hover:bg-slate-800 transition-colors flex items-center space-x-2 shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF</span>
                </button>
              </header>

              {sections.map((section, idx) => (
                <div 
                  key={section.id} 
                  className="group relative bg-white border border-slate-200 rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden"
                >
                  <div className="flex items-center justify-between px-6 py-3 bg-slate-50/80 border-b border-slate-100">
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center justify-center w-6 h-6 bg-indigo-100 text-indigo-600 rounded-md text-xs font-bold">
                        {idx + 1}
                      </div>
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                        {section.type === 'text' ? 'Text Block' : 'Image Content'}
                        {section.originalFileName && ` • ${section.originalFileName}`}
                      </span>
                    </div>
                    
                    <div className="flex items-center space-x-1">
                      <div className="relative group/menu">
                        <button className="p-2 hover:bg-white rounded-lg text-indigo-500 transition-colors">
                          <Sparkles className="w-4 h-4" />
                        </button>
                        <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-2 invisible group-hover/menu:visible opacity-0 group-hover/menu:opacity-100 transition-all z-20">
                          {Object.values(AiAction).map(action => (
                            <button
                              key={action}
                              onClick={() => applyAiAction(section.id, action)}
                              className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                            >
                              {action}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button 
                        onClick={() => removeSection(section.id)}
                        className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    value={section.content}
                    onChange={(e) => updateSection(section.id, e.target.value)}
                    placeholder="Type or paste content here..."
                    className="w-full p-6 text-slate-700 leading-relaxed min-h-[180px] focus:outline-none resize-none bg-transparent"
                  />
                </div>
              ))}

              <div className="flex justify-center pt-8 pb-16">
                <button 
                  onClick={addTextSection}
                  className="group border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-6 w-full flex flex-col items-center justify-center transition-all hover:bg-indigo-50/30"
                >
                  <div className="p-3 bg-slate-100 rounded-full group-hover:bg-indigo-100 transition-colors mb-3">
                    <Plus className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" />
                  </div>
                  <span className="text-sm font-semibold text-slate-500 group-hover:text-indigo-600">Add another block</span>
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {/* RIGHT PREVIEW / UTILITIES (Floating) */}
      <div className="fixed bottom-8 right-8 flex flex-col items-end space-y-4 pointer-events-auto">
        {sections.length > 0 && (
          <div className="bg-white rounded-full shadow-2xl border border-slate-200 p-2 flex items-center space-x-2">
            <button 
              onClick={startCamera}
              className="bg-indigo-50 text-indigo-600 p-2.5 rounded-full hover:bg-indigo-100 transition-all"
              title="Scan new document"
            >
              <Camera className="w-5 h-5" />
            </button>
            <button 
              onClick={generatePdf}
              className="bg-indigo-600 text-white px-6 py-2.5 rounded-full font-bold flex items-center space-x-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
