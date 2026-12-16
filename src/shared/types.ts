export interface GlossaConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  refineModel: string;
  altClickEnabled: boolean;
  sessionGlossaryEnabled: boolean;
}

export const CONFIG_STORAGE_KEY = 'glossa_config';

export const DEFAULT_CONFIG: GlossaConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  refineModel: '',
  altClickEnabled: true,
  sessionGlossaryEnabled: false,
};

export const TRANSLATE_PORT_NAME = 'glossa_translate_port';

export interface TranslateRequest {
  type: 'translate';
  text: string;
  context?: string;
  pageTopic?: string;
  imageDataUrl?: string;
  useRefineModel?: boolean;
}

export type TranslateStreamEvent =
  | { type: 'chunk'; delta: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

export interface TranslateSelectionCommand {
  type: 'translate_selection';
}

export interface StartRegionCaptureCommand {
  type: 'start_region_capture';
}

export interface CaptureVisibleTabRequest {
  type: 'capture_visible_tab';
}

export type CaptureVisibleTabResponse =
  | { ok: true; dataUrl: string }
  | { ok: false; message: string };

export interface SessionGlossaryEntry {
  term: string;
  gloss: string;
}

export type SessionGlossaryMessage =
  | { type: 'session_glossary_get'; hostname: string }
  | { type: 'session_glossary_add'; hostname: string; term: string; gloss: string }
  | { type: 'session_glossary_clear' };

export interface SessionGlossaryResponse {
  entries: SessionGlossaryEntry[];
}

export function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const { hostname } = new URL(rawUrl);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  } catch {
    return false;
  }
}
