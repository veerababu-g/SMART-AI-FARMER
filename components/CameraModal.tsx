
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Camera, X, Loader2 } from './Icons';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageBase64: string) => void;
}

const CameraModal: React.FC<CameraModalProps> = ({ isOpen, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const startCamera = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Camera access error:", err);
      setError("Could not access camera. Please check permissions.");
    } finally {
        setLoading(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0, videoRef.current.videoWidth, videoRef.current.videoHeight);
        const dataUrl = canvasRef.current.toDataURL('image/jpeg');
        onCapture(dataUrl.split(',')[1]);
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="p-4 border-b flex justify-between items-center">
          <h3 className="font-semibold text-slate-800">Capture Image</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-100"><X size={20} className="text-slate-500" /></button>
        </div>
        <div className="p-4 bg-slate-900 relative aspect-video flex items-center justify-center">
          {loading && <Loader2 className="text-white animate-spin" size={48} />}
          {error && <p className="text-red-400 text-center">{error}</p>}
          <video ref={videoRef} autoPlay playsInline className={`w-full h-full object-contain ${loading || error ? 'hidden' : 'block'}`}></video>
          <canvas ref={canvasRef} className="hidden"></canvas>
        </div>
        <div className="p-4 border-t flex justify-center">
          <button onClick={handleCapture} disabled={!stream} className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-full font-semibold shadow-lg hover:bg-emerald-700 transition disabled:bg-slate-400">
            <Camera size={20} />
            Capture Photo
          </button>
        </div>
      </div>
    </div>
  );
};

export default CameraModal;
