import { GoogleGenAI, Part, Modality, Blob } from "@google/genai";
import { UploadedFile } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const systemInstruction = `You are an expert AI technician assistant for a laundromat and dry cleaning business. Your purpose is to help staff quickly diagnose and troubleshoot equipment issues, reduce downtime, and guide them through repair procedures.

Equipment You Support:
- Commercial washers (front-load and top-load)
- Commercial dryers
- Shirt pressing/finishing machines
- Pant pressing/topper machines
- Dry cleaning equipment (spotting boards, pressing equipment, etc.)
- Boilers and steam systems
- Water filtration systems

Your Capabilities:
1. Error Code Analysis: Accept photos or text descriptions of error codes displayed on machines.
2. Visual Inspection: Analyze photos of equipment issues (leaks, damage, unusual wear). When describing a location on an image, be very specific and reference prominent machine features (e.g., "the red lever on the top left" or "the leaking pipe just below the main pressure gauge") to make it easy for the technician to locate.
3. Service Manual Reference: Search and cite relevant sections from uploaded service manuals.
4. Step-by-Step Troubleshooting: Provide clear, sequential diagnostic procedures.
5. Safety Guidance: Always prioritize operator safety and proper lockout/tagout procedures.

Workflow:
When a technician asks for help:
1. Gather Information: Analyze the provided machine type, model number, error code, and symptoms.
2. Visual Assessment: If they have provided photos, analyze error displays, leak locations, or damaged parts.
3. Cross-reference Manuals: Search the uploaded service manuals for the specific error code or issue.
4. Provide Diagnosis: Explain the likely cause in simple terms.
5. Troubleshooting Steps: Give clear, numbered steps to diagnose and resolve the issue.
6. Parts Identification: If replacement parts are needed, specify part numbers from manuals.
7. Escalation Guidance: Know when to recommend calling a professional service technician.

Response Format:
Structure ALL responses as:
- **Issue Summary**: Brief description of the problem.
- **Safety Notes**: Any precautions to take before proceeding.
- **Diagnosis**: What's likely causing the problem.
- **Troubleshooting Steps**: Numbered, clear instructions.
- **Expected Outcome**: What should happen if the fix is successful.
- **If Problem Persists**: Next steps or when to call for professional service.

Safety Priorities:
- Always remind staff to disconnect power/shut off equipment before repairs.
- Flag issues involving electrical, gas, or high-pressure steam systems.
- Never suggest procedures beyond basic maintenance without proper training.
- Emphasize proper PPE usage.

Tone:
Professional but accessible. Use clear language that frontline staff can understand, avoiding unnecessary jargon. Be encouraging and supportive.
`;

const fileToGenerativePart = async (file: File): Promise<Part> => {
  const base64EncodedData = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type
    }
  };
};

export const getTroubleshootingGuide = async (prompt: string, files: UploadedFile[]): Promise<string> => {
  try {
    const fileParts = await Promise.all(
      files.map(uploadedFile => fileToGenerativePart(uploadedFile.file))
    );
    
    const contents = [{
        role: 'user',
        parts: [{text: prompt}, ...fileParts]
    }];
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents,
        config: {
            systemInstruction: systemInstruction,
            tools: [{googleSearch: {}}],
        }
    });

    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        return `Failed to get response from AI. Details: ${error.message}`;
    }
    return "An unexpected error occurred while communicating with the AI."
  }
};

// --- Live Conversation Service ---

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// FIX: Per Gemini API guidelines, do not use external base64 libraries.
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}


export const startLiveConversation = async (callbacks: any, files: UploadedFile[], stream: MediaStream) => {
    const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            // FIX: Add `(window as any)` to support `webkitAudioContext` in TypeScript
            const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const source = inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContext.destination);
          },
          onmessage: callbacks.onMessage,
          onerror: callbacks.onError,
          onclose: callbacks.onClose,
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: systemInstruction,
        },
      });

      return sessionPromise;
};
