import React, { useState, useRef, useEffect } from 'react';
import { UploadedFile } from '../types';
import { PaperclipIcon, SendIcon, FileUpIcon, CameraIcon, MicIcon, StopCircleIcon, PlusIcon } from './icons';
import CameraView from './CameraView';

interface ChatInputProps {
  onSend: (prompt: string, image: UploadedFile | null) => void;
  onManualsUpload: (files: FileList) => void;
  isLoading: boolean;
  isListening: boolean;
  onToggleListen: () => void;
}

const ChatInput: React.FC<ChatInputProps> = ({ onSend, onManualsUpload, isLoading, isListening, onToggleListen }) => {
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState<UploadedFile | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  const imageInputRef = useRef<HTMLInputElement>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSendClick = () => {
    if (prompt.trim() || imageFile) {
      onSend(prompt, imageFile);
      setPrompt('');
      setImageFile(null);
      if(imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      setImageFile({
        name: file.name,
        type: file.type,
        file: file,
      });
    }
  };
  
  const handleManualsChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onManualsUpload(event.target.files);
      if(manualInputRef.current) manualInputRef.current.value = "";
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSendClick();
    }
  };

  const handlePhotoTaken = (file: File) => {
    setImageFile({
      name: file.name,
      type: file.type,
      file: file,
    });
    setIsCameraOpen(false);
  };

  return (
    <>
      {isCameraOpen && <CameraView onPhotoTaken={handlePhotoTaken} onClose={() => setIsCameraOpen(false)} />}
      <div className="bg-surface border border-slate-300 focus-within:ring-2 focus-within:ring-primary focus-within:border-primary transition-all rounded-xl p-2 flex flex-col shadow-sm">
        {imageFile && !isListening && (
          <div className="mb-2 mx-2 px-3 py-1 text-sm bg-primary/10 text-primary rounded-lg flex justify-between items-center animate-fade-in-fast">
            <span>{imageFile.name}</span>
            <button onClick={() => {
                setImageFile(null);
                if(imageInputRef.current) imageInputRef.current.value = "";
            }} className="text-primary hover:text-accent font-bold text-lg">&times;</button>
          </div>
        )}
        <div className="flex items-end">
          <div className="relative" ref={menuRef}>
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 text-slate-500 hover:text-primary transition-colors" disabled={isLoading || isListening} aria-label="Open attachments menu">
              <PlusIcon className="h-6 w-6" />
            </button>
            {isMenuOpen && (
              <div className="absolute bottom-full mb-2 w-52 bg-surface rounded-lg shadow-xl border border-slate-200 z-10 overflow-hidden">
                <button onClick={() => { imageInputRef.current?.click(); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-left text-text-dark hover:bg-slate-100">
                  <PaperclipIcon className="h-5 w-5 text-primary" />
                  <span>Attach Image</span>
                </button>
                <button onClick={() => { setIsCameraOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-left text-text-dark hover:bg-slate-100">
                  <CameraIcon className="h-5 w-5 text-primary" />
                  <span>Use Camera</span>
                </button>
                <button onClick={() => { manualInputRef.current?.click(); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-left text-text-dark hover:bg-slate-100 border-t border-slate-200">
                  <FileUpIcon className="h-5 w-5 text-primary" />
                  <span>Upload Manual</span>
                </button>
              </div>
            )}
          </div>

          <textarea
            id="chat-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Listening..." : "Describe the issue or error code..."}
            className="flex-1 resize-none border-none focus:ring-0 p-2 bg-transparent text-text-dark placeholder-slate-400"
            rows={1}
            disabled={isLoading || isListening}
          />
          <input type="file" ref={imageInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
          <input type="file" ref={manualInputRef} onChange={handleManualsChange} accept=".pdf" className="hidden" multiple />

           <button onClick={onToggleListen} className={`p-2 transition-colors ${isListening ? 'text-red-500' : 'text-slate-500 hover:text-primary'}`} disabled={isLoading} aria-label={isListening ? 'Stop listening' : 'Start listening'}>
            {isListening ? <StopCircleIcon className="h-6 w-6" /> : <MicIcon className="h-6 w-6" />}
          </button>
          <button
            onClick={handleSendClick}
            disabled={isLoading || isListening || (!prompt.trim() && !imageFile)}
            className="ml-2 bg-primary text-text-light rounded-lg p-2 disabled:bg-slate-300 disabled:text-slate-500 hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background focus:ring-primary"
            aria-label="Send message"
          >
            <SendIcon className="h-6 w-6" />
          </button>
        </div>
      </div>
    </>
  );
};

export default ChatInput;