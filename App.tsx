import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatMessage as Message, UploadedFile, MessagePart } from './types';
import Header from './components/Header';
import ChatInput from './components/ChatInput';
import ChatMessage from './components/ChatMessage';
import SuggestionChips from './components/SuggestionChips';
import { getTroubleshootingGuide, startLiveConversation, decodeAudioData } from './services/geminiService';

// FIX: Per Gemini API guidelines, do not use external base64 libraries.
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

const App: React.FC = () => {
  const [chatHistory, setChatHistory] = useState<Message[]>([
    {
      role: 'model',
      parts: [{ text: "Hello! I'm your Laundry & Dry Cleaning AI Technician. How can I help you today? Please provide the machine type, model, and a description of the issue. You can also upload photos or service manuals." }],
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Live session state
  const [isListening, setIsListening] = useState(false);
  const [liveUserInput, setLiveUserInput] = useState('');
  const [liveModelOutput, setLiveModelOutput] = useState('');
  const sessionRef = useRef<any>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory, liveUserInput, liveModelOutput]);

  const handleSend = useCallback(async (prompt: string, image: UploadedFile | null) => {
    if (!prompt && !image) return;

    setIsLoading(true);
    setError(null);

    const userMessageParts: MessagePart[] = [];
    if (prompt) {
      userMessageParts.push({ text: prompt });
    }

    if (image) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(image.file);
      });
      userMessageParts.push({
        inlineData: {
          data: dataUrl,
          mimeType: image.type,
        },
      });
    }

    const userMessage: Message = {
      role: 'user',
      parts: userMessageParts,
    };

    setChatHistory(prev => [...prev, userMessage]);

    const filesToProcess = [...uploadedFiles];
    if (image) {
      filesToProcess.push(image);
    }

    try {
      const responseText = await getTroubleshootingGuide(prompt, filesToProcess);
      const modelMessage: Message = { role: 'model', parts: [{ text: responseText }] };
      setChatHistory(prev => [...prev, modelMessage]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
      const errorModelMessage: Message = { role: 'model', parts: [{ text: `Sorry, I encountered an error: ${errorMessage}` }] };
      setChatHistory(prev => [...prev, errorModelMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [uploadedFiles]);

  const handleSuggestionClick = (suggestion: string) => {
    if (isListening) return;
    const input = document.getElementById('chat-input') as HTMLTextAreaElement;
    if (input) {
      input.value = suggestion;
      input.focus();
    }
  };

  const handleManualsUpload = (files: FileList) => {
    const newFiles: UploadedFile[] = Array.from(files).map(file => ({
      name: file.name,
      type: file.type,
      file: file,
    }));
    setUploadedFiles(prev => [...prev, ...newFiles]);
  };
  
  const handleLiveMessage = async (message: any) => {
    if (message.serverContent?.inputTranscription) {
      setLiveUserInput(prev => prev + message.serverContent.inputTranscription.text);
    }
    if (message.serverContent?.outputTranscription) {
      setLiveModelOutput(prev => prev + message.serverContent.outputTranscription.text);
    }

    if (message.serverContent?.turnComplete) {
      setChatHistory(prev => {
        const newHistory = [...prev];
        if (liveUserInput || message.serverContent?.inputTranscription?.text) {
          newHistory.push({ role: 'user', parts: [{ text: liveUserInput + (message.serverContent?.inputTranscription?.text || '') }] });
        }
        if (liveModelOutput || message.serverContent?.outputTranscription?.text) {
          newHistory.push({ role: 'model', parts: [{ text: liveModelOutput + (message.serverContent?.outputTranscription?.text || '') }] });
        }
        return newHistory;
      });
      setLiveUserInput('');
      setLiveModelOutput('');
    }
    
    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
    if (base64Audio) {
      if (!outputAudioContextRef.current) {
        // FIX: Add `(window as any)` to support `webkitAudioContext` in TypeScript
        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = outputAudioContextRef.current;
      nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
      const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.addEventListener('ended', () => {
        sourcesRef.current.delete(source);
      });
      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;
      sourcesRef.current.add(source);
    }
    
    const interrupted = message.serverContent?.interrupted;
    if (interrupted) {
      for (const source of sourcesRef.current.values()) {
        source.stop();
        sourcesRef.current.delete(source);
      }
      nextStartTimeRef.current = 0;
    }
  };

  const stopLiveSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }
    setIsListening(false);
    setError(null);
    setLiveUserInput('');
    setLiveModelOutput('');
  }, []);

  const handleLiveError = (e: ErrorEvent) => {
    console.error("Live session error:", e);
    setError("An error occurred during the live session.");
    stopLiveSession();
  };

  const handleLiveClose = () => {
    stopLiveSession();
  };

  const toggleLiveSession = async () => {
    if (isListening) {
      stopLiveSession();
    } else {
      setIsListening(true);
      setError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const session = await startLiveConversation({
          onMessage: handleLiveMessage,
          onError: handleLiveError,
          onClose: handleLiveClose,
        }, uploadedFiles, stream);
        sessionRef.current = session;
      } catch (err) {
        console.error("Failed to start live session:", err);
        setError("Could not start microphone. Please check permissions.");
        setIsListening(false);
      }
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background text-text-dark">
      <Header />
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 flex flex-col p-4 md:p-6">
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto space-y-6 pr-2">
            {chatHistory.map((msg, index) => (
              <ChatMessage key={index} message={msg} />
            ))}
            {liveUserInput && <ChatMessage message={{role: 'user', parts: [{text: liveUserInput}]}} />}
            {liveModelOutput && <ChatMessage message={{role: 'model', parts: [{text: liveModelOutput}]}} />}
            {isLoading && (
              <div className="flex justify-start">
                 <div className="bg-white rounded-lg p-4 max-w-2xl shadow-md">
                  <div className="flex items-center space-x-2">
                    <div className="w-2.5 h-2.5 bg-primary rounded-full animate-pulse"></div>
                    <div className="w-2.5 h-2.5 bg-primary rounded-full animate-pulse [animation-delay:0.2s]"></div>
                    <div className="w-2.5 h-2.5 bg-primary rounded-full animate-pulse [animation-delay:0.4s]"></div>
                  </div>
                </div>
              </div>
            )}
            {error && <div className="text-red-700 bg-red-100 p-3 rounded-lg border border-red-300">{error}</div>}
          </div>
          <SuggestionChips onSuggestionClick={handleSuggestionClick} />
          <div className="mt-4 border-t border-slate-200 pt-4">
            <ChatInput onSend={handleSend} onManualsUpload={handleManualsUpload} isLoading={isLoading} isListening={isListening} onToggleListen={toggleLiveSession}/>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;