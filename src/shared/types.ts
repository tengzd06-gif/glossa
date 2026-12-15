export interface GlossaConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  altClickEnabled: boolean;
}

export const CONFIG_STORAGE_KEY = 'glossa_config';

export const DEFAULT_CONFIG: GlossaConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  altClickEnabled: true,
};
