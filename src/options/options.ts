import { CONFIG_STORAGE_KEY, DEFAULT_CONFIG, type GlossaConfig } from '../shared/types';

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element: #${id}`);
  }
  return el as T;
}

const form = getElement<HTMLFormElement>('config-form');
const baseUrlInput = getElement<HTMLInputElement>('base-url');
const apiKeyInput = getElement<HTMLInputElement>('api-key');
const modelInput = getElement<HTMLInputElement>('model');
const altClickInput = getElement<HTMLInputElement>('alt-click');
const toggleKeyBtn = getElement<HTMLButtonElement>('toggle-key');
const statusEl = getElement<HTMLSpanElement>('status');

function showStatus(message: string, type: 'ok' | 'err'): void {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
}

async function loadConfig(): Promise<void> {
  const result = await chrome.storage.local.get(CONFIG_STORAGE_KEY);
  const saved = (result[CONFIG_STORAGE_KEY] ?? {}) as Partial<GlossaConfig>;
  const config: GlossaConfig = { ...DEFAULT_CONFIG, ...saved };

  baseUrlInput.value = config.baseUrl;
  apiKeyInput.value = config.apiKey;
  modelInput.value = config.model;
  altClickInput.checked = config.altClickEnabled;
}

toggleKeyBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyBtn.textContent = isPassword ? '隐藏' : '显示';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const baseUrl = baseUrlInput.value.trim().replace(/\/+$/, '');
  const apiKey = apiKeyInput.value.trim();
  const model = modelInput.value.trim();

  if (!baseUrl) {
    showStatus('请填写 API Base URL', 'err');
    return;
  }

  try {
    new URL(baseUrl);
  } catch {
    showStatus('API Base URL 格式无效', 'err');
    return;
  }

  if (!apiKey) {
    showStatus('请填写 API Key', 'err');
    return;
  }

  if (!model) {
    showStatus('请填写模型名称', 'err');
    return;
  }

  const nextConfig: GlossaConfig = {
    baseUrl,
    apiKey,
    model,
    altClickEnabled: altClickInput.checked,
  };

  await chrome.storage.local.set({ [CONFIG_STORAGE_KEY]: nextConfig });
  baseUrlInput.value = baseUrl;
  showStatus('配置已保存到本地', 'ok');
});

void loadConfig();
