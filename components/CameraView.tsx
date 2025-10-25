import React, { useRef, useEffect, useState, useCallback } from 'react';

interface CameraViewProps {
  onPhotoTaken: (file: File) => void;
  onClose: () => void;
}

const CameraView: React.FC<CameraViewProps> = ({ onPhotoTaken, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        setError("Could not access camera. Please check permissions and try again.");
      }
    };

    startCamera();

    return () => {
      // Cleanup: stop camera stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleCapture = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (context) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

      canvas.toBlob((blob) => {
        if (blob) {
          const fileName = `capture-${Date.now()}.jpg`;
          const file = new File([blob], fileName, { type: 'image/jpeg' });
          onPhotoTaken(file);
        }
      }, 'image/jpeg');
    }
  }, [onPhotoTaken]);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="relative bg-white p-4 rounded-lg shadow-2xl w-full max-w-2xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full rounded-md"
        />
        <canvas ref={canvasRef} className="hidden" />
        
        {error && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center rounded-lg">
                <p className="text-text-dark text-center p-4">{error}</p>
            </div>
        )}

        <div className="absolute bottom-4 left-0 right-0 flex justify-center items-center gap-8">
          <button
            onClick={handleCapture}
            disabled={!!error}
            className="w-16 h-16 bg-white rounded-full flex items-center justify-center ring-4 ring-slate-300 disabled:bg-slate-200 disabled:ring-slate-400 transition-all"
            aria-label="Take Photo"
          >
             <div className="w-12 h-12 bg-slate-100 rounded-full border-2 border-white"></div>
          </button>
        </div>
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-100 bg-slate-900/50 rounded-full p-2 hover:bg-slate-800"
          aria-label="Close camera"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>
  );
};

export default CameraView;