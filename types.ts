
export interface DocumentSection {
  id: string;
  type: 'text' | 'image';
  content: string;
  originalFileName?: string;
}

export interface AppState {
  sections: DocumentSection[];
  isProcessing: boolean;
  statusMessage: string;
}

export enum AiAction {
  SUMMARIZE = 'Summarize this content',
  REWRITE = 'Rewrite professionally',
  SHORTEN = 'Make it concise',
  EXTRACT_TEXT = 'Extract structured text'
}
