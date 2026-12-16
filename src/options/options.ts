import {
  CONFIG_STORAGE_KEY,
  DEFAULT_CONFIG,
  TRANSLATE_PORT_NAME,
  isLocalhostUrl,
  type GlossaConfig,
  type SessionGlossaryMessage,
  type TranslateRequest,
  type TranslateStreamEvent,
} from '../shared/types';

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element: #${id}`);
  }
  return el as T;
}

const PRESETS: Record<string, { baseUrl: string; model: string }> = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-flash',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  ollama: {
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
  },
};

const form = getElement<HTMLFormElement>('config-form');
const baseUrlInput = getElement<HTMLInputElement>('base-url');
const apiKeyInput = getElement<HTMLInputElement>('api-key');
const modelInput = getElement<HTMLInputElement>('model');
const refineModelInput = getElement<HTMLInputElement>('refine-model');
const altClickInput = getElement<HTMLInputElement>('alt-click');
const sessionGlossaryInput = getElement<HTMLInputElement>('session-glossary');
const toggleKeyBtn = getElement<HTMLButtonElement>('toggle-key');
const testBtn = getElement<HTMLButtonElement>('test-btn');
const statusEl = getElement<HTMLSpanElement>('status');
const statusDotEl = getElement<HTMLSpanElement>('status-dot');
const testBox = getElement<HTMLDivElement>('test-box');
const testOutput = getElement<HTMLDivElement>('test-output');
const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.preset-btn'));

let activePort: chrome.runtime.Port | null = null;

function setStatus(state: 'idle' | 'testing' | 'ok' | 'err', message: string): void {
  statusDotEl.className = `status-dot is-${state}`;
  statusEl.textContent = message;
}

function syncPresetHighlight(): void {
  const currentUrl = baseUrlInput.value.trim().replace(/\/+$/, '');
  for (const btn of presetButtons) {
    const key = btn.dataset.preset ?? '';
    const preset = PRESETS[key];
    btn.classList.toggle('is-active', Boolean(preset && preset.baseUrl === currentUrl));
  }
}

function readAndValidateForm(): GlossaConfig | null {
  const baseUrl = baseUrlInput.value.trim().replace(/\/+$/, '');
  const apiKey = apiKeyInput.value.trim();
  const model = modelInput.value.trim();

  if (!baseUrl) {
    setStatus('err', '请填写 API Base URL');
    return null;
  }

  try {
    new URL(baseUrl);
  } catch {
    setStatus('err', 'API Base URL 格式无效');
    return null;
  }

  if (!apiKey && !isLocalhostUrl(baseUrl)) {
    setStatus('err', '请填写 API Key');
    return null;
  }

  if (!model) {
    setStatus('err', '请填写模型名称');
    return null;
  }

  return {
    baseUrl,
    apiKey,
    model,
    refineModel: refineModelInput.value.trim(),
    altClickEnabled: altClickInput.checked,
    sessionGlossaryEnabled: sessionGlossaryInput.checked,
  };
}

async function saveConfig(config: GlossaConfig): Promise<void> {
  await chrome.storage.local.set({ [CONFIG_STORAGE_KEY]: config });
  if (!config.sessionGlossaryEnabled) {
    const clearMsg: SessionGlossaryMessage = { type: 'session_glossary_clear' };
    void chrome.runtime.sendMessage(clearMsg).catch(() => {});
  }
  baseUrlInput.value = config.baseUrl;
  syncPresetHighlight();
}

async function loadConfig(): Promise<void> {
  const result = await chrome.storage.local.get(CONFIG_STORAGE_KEY);
  const saved = (result[CONFIG_STORAGE_KEY] ?? {}) as Partial<GlossaConfig>;
  const config: GlossaConfig = { ...DEFAULT_CONFIG, ...saved };

  baseUrlInput.value = config.baseUrl;
  apiKeyInput.value = config.apiKey;
  modelInput.value = config.model;
  refineModelInput.value = config.refineModel;
  altClickInput.checked = config.altClickEnabled;
  sessionGlossaryInput.checked = config.sessionGlossaryEnabled;
  syncPresetHighlight();
}

for (const btn of presetButtons) {
  btn.addEventListener('click', () => {
    const key = btn.dataset.preset ?? '';
    const preset = PRESETS[key];
    if (!preset) {
      return;
    }
    baseUrlInput.value = preset.baseUrl;
    modelInput.value = preset.model;
    syncPresetHighlight();
    setStatus('idle', `已应用 ${btn.textContent} 预设（未保存）`);
  });
}

baseUrlInput.addEventListener('input', syncPresetHighlight);

toggleKeyBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyBtn.textContent = isPassword ? '隐藏' : '显示';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const config = readAndValidateForm();
  if (!config) {
    return;
  }
  await saveConfig(config);
  setStatus('ok', '配置已保存到本地');
});

testBtn.addEventListener('click', async () => {
  const config = readAndValidateForm();
  if (!config) {
    return;
  }

  await saveConfig(config);
  activePort?.disconnect();

  testBtn.disabled = true;
  testBox.hidden = false;
  testOutput.textContent = '连接中...';
  setStatus('testing', '正在测试连接...');

  const port = chrome.runtime.connect({ name: TRANSLATE_PORT_NAME });
  activePort = port;
  let receivedAnyChunk = false;

  port.onMessage.addListener((msg: unknown) => {
    const event = msg as TranslateStreamEvent;
    if (event.type === 'chunk') {
      if (!receivedAnyChunk) {
        testOutput.textContent = '';
        receivedAnyChunk = true;
      }
      testOutput.textContent += event.delta;
    } else if (event.type === 'done') {
      testBtn.disabled = false;
      setStatus('ok', '连接与流式输出正常');
      port.disconnect();
      activePort = null;
    } else if (event.type === 'error') {
      testBtn.disabled = false;
      testOutput.textContent = event.message;
      setStatus('err', '测试失败');
      port.disconnect();
      activePort = null;
    }
  });

  port.onDisconnect.addListener(() => {
    testBtn.disabled = false;
    if (activePort === port) {
      activePort = null;
    }
  });

  const payload: TranslateRequest = {
    type: 'translate',
    text: 'React hooks let you use state without writing a class.',
  };
  port.postMessage(payload);
});

void loadConfig();
