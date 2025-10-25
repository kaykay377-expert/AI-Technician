
export interface MessagePart {
  text?: string;
  inlineData?: {
    data: string; // data URL for rendering
    mimeType: string;
  };
}

export interface ChatMessage {
  role: 'user' | 'model';
  parts: MessagePart[];
}

export interface UploadedFile {
  name: string;
  type: string;
  file: File;
}
