
import React, { useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import { Send, ImageIcon, Camera, Mic, StopCircle, Bot, User, Volume2, Loader2 } from './Icons';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  currentInput: string;
  setCurrentInput: (value: string) => void;
  onSendMessage: (text: string) => void;
  onSendImage: (file: File) => void;
  onSendCameraImage: () => void;
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  isLoading: boolean;
}

const ChatModal: React.FC<ChatModalProps> = ({
  isOpen, onClose, messages, currentInput, setCurrentInput,
  onSendMessage, onSendImage, onSendCameraImage, isRecording,
  onStartRecording, onStopRecording, isLoading
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSendImage(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <header className="flex justify-between items-center p-4 border-b shrink-0">
          <h3 className="font-semibold text-slate-800">AI Chat Assistant</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-800">Close</button>
        </header>

        <main className="p-4 flex-1 overflow-y-auto bg-slate-50">
          <div className="space-y-4">
            {messages.map((m) => (
              <div key={m.timestamp} className={`flex items-start gap-3 max-w-[85%] ${m.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
                <div className={`p-2 rounded-full text-white ${m.role === 'user' ? 'bg-emerald-500' : 'bg-slate-400'}`}>
                  {m.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                </div>
                <div className={`p-3 rounded-lg ${m.role === 'user' ? 'bg-emerald-500 text-white' : 'bg-white text-slate-800 shadow-sm'}`}>
                  {m.image && <img src={m.image} className="rounded-md mb-2 max-w-xs" alt="upload" />}
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.isAudio && <Volume2 className="inline-block ml-2 text-xs opacity-70" size={14} />}
                </div>
              </div>
            ))}
            {isLoading && messages.length > 0 && messages[messages.length-1].role === 'user' && (
                <div className="flex items-start gap-3 max-w-[85%]">
                    <div className="p-2 rounded-full text-white bg-slate-400"><Bot size={20} /></div>
                    <div className="p-3 rounded-lg bg-white text-slate-800 shadow-sm flex items-center gap-2">
                        <Loader2 className="animate-spin text-slate-500" size={20}/>
                        <span className="text-slate-500">AI is thinking...</span>
                    </div>
                </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </main>

        <footer className="p-4 border-t bg-white shrink-0">
          <div className="relative flex items-center gap-2">
            <input
              type="text"
              value={currentInput}
              onChange={e => setCurrentInput(e.target.value)}
              className="w-full pl-4 pr-12 py-3 border rounded-full bg-slate-100 focus:ring-2 focus:ring-emerald-400 focus:outline-none"
              placeholder="Type or record a message..."
              onKeyPress={(e) => e.key === 'Enter' && !isLoading && onSendMessage(currentInput)}
              disabled={isLoading || isRecording}
            />
            <button onClick={() => onSendMessage(currentInput)} disabled={isLoading || !currentInput} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 disabled:bg-slate-300 transition-colors">
              <Send size={20} />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2 mt-2">
            <button onClick={() => fileInputRef.current?.click()} title="Upload Image" className="p-2 rounded-full hover:bg-slate-100 text-slate-500 disabled:opacity-50" disabled={isLoading || isRecording}><ImageIcon size={20} /></button>
            <button onClick={onSendCameraImage} title="Use Camera" className="p-2 rounded-full hover:bg-slate-100 text-slate-500 disabled:opacity-50" disabled={isLoading || isRecording}><Camera size={20} /></button>
            <button onClick={isRecording ? onStopRecording : onStartRecording} title={isRecording ? "Stop Recording" : "Record Voice"} className={`p-2 rounded-full text-white disabled:opacity-50 ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-slate-600'}`} disabled={isLoading}>
                {isRecording ? <StopCircle size={20} /> : <Mic size={20} />}
            </button>
            <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ChatModal;
