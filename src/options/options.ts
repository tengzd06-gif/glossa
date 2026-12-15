import {
  CONFIG_STORAGE_KEY,
  DEFAULT_CONFIG,
  TRANSLATE_PORT_NAME,
  type GlossaConfig,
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

const form = getElement<HTMLFormElement>('config-form');
const baseUrlInput = getElement<HTMLInputElement>('base-url');
const apiKeyInput = getElement<HTMLInputElement>('api-key');
const modelInput = getElement<HTMLInputElement>('model');
const altClickInput = getElement<HTMLInputElement>('alt-click');
const toggleKeyBtn = getElement<HTMLButtonElement>('toggle-key');
const testBtn = getElement<HTMLButtonElement>('test-btn');
const statusEl = getElement<HTMLSpanElement>('status');
const testBox = getElement<HTMLDivElement>('test-box');
const testOutput = getElement<HTMLDivElement>('test-output');

let activePort: chrome.runtime.Port | null = null;

function showStatus(message: string, type: 'ok' | 'err'): void {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
}

function readAndValidateForm(): GlossaConfig | null {
  const baseUrl = baseUrlInput.value.trim().replace(/\/+$/, '');
  const apiKey = apiKeyInput.value.trim();
  const model = modelInput.value.trim();

  if (!baseUrl) {
    showStatus('请填写 API Base URL', 'err');
    return null;
  }

  try {
    new URL(baseUrl);
  } catch {
    showStatus('API Base URL 格式无效', 'err');
    return null;
  }

  if (!apiKey) {
    showStatus('请填写 API Key', 'err');
    return null;
  }

  if (!model) {
    showStatus('请填写模型名称', 'err');
    return null;
  }

  return {
    baseUrl,
    apiKey,
    model,
    altClickEnabled: altClickInput.checked,
  };
}

async function saveConfig(config: GlossaConfig): Promise<void> {
  await chrome.storage.local.set({ [CONFIG_STORAGE_KEY]: config });
  baseUrlInput.value = config.baseUrl;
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
  const config = readAndValidateForm();
  if (!config) {
    return;
  }
  await saveConfig(config);
  showStatus('配置已保存到本地', 'ok');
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
  showStatus('正在流式测试连接...', 'ok');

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
      showStatus('连接与流式输出正常', 'ok');
      port.disconnect();
      activePort = null;
    } else if (event.type === 'error') {
      testBtn.disabled = false;
      testOutput.textContent = event.message;
      showStatus('测试失败', 'err');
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
