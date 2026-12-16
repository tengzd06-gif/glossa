import {
  CONFIG_STORAGE_KEY,
  DEFAULT_CONFIG,
  isLocalhostUrl,
  type GlossaConfig,
} from '../shared/types';

const SYSTEM_PROMPT = [
  '你是专注于英文技术文档与博客的语境翻译与技术解析助手。',
  '请先判断用户提供的目标内容属于哪一类，再严格按对应规则输出：',
  '1. 【最高优先级】代码片段、终端/CLI 命令（如 node --version、git/npm/docker 命令）、正则表达式、配置文件片段或报错堆栈/日志：绝对不要原样返回原文！必须切换为技术解析模式，严格按「1 句话概括核心用途或报错根因 + 2~4 条精简 `- ` 拆解要点」输出，不使用 `#` 标题或冗长客套，保留关键标识符英文原词。',
  '2. 普通英文句子或段落：结合页面主题与上下文（若有）准确、自然地翻译为简体中文；保留代码标识符、API 名称、框架与库名、常见技术专有名词的英文原词（如 React、middleware、hook、Service Worker、TypeScript 等），不要复述上下文或添加开场白。',
  '3. 1~3 个英文单词的纯自然语言短词组（非命令/代码）：结合页面主题与上下文直接输出最贴切的 2~6 字精简中文释义；仅当确属无法翻译的专有项目名/人名时才保留原词。',
].join('\n');

const VISION_SYSTEM_PROMPT = [
  '你是专注于英文技术架构图、流程图、数据图表与界面截图的语境翻译助手。',
  '请准确识别图中的英文标签、节点名称、连线关系与说明文字，并输出简洁、顺畅的简体中文解读与翻译。',
  '规则：',
  '1. 结合页面主题（若有）理解领域语境，直接输出中文翻译与结构化解读，不要添加客套开场白。',
  '2. 保留代码标识符、API 名称、协议、组件与服务专有名词的英文原词（如 API Gateway、Redis、Kafka、OAuth、HTTP 等）。',
  '3. 若图片包含流程或层级关系，可用简短分点说明，方便用户对照原图快速理解。',
].join('\n');

export async function getStoredConfig(): Promise<GlossaConfig> {
  const result = await chrome.storage.local.get(CONFIG_STORAGE_KEY);
  const saved = (result[CONFIG_STORAGE_KEY] ?? {}) as Partial<GlossaConfig>;
  return { ...DEFAULT_CONFIG, ...saved };
}

function buildUserPrompt(text: string, context?: string, pageTopic?: string): string {
  const sections: string[] = [];
  const trimmedTopic = pageTopic?.trim();
  if (trimmedTopic) {
    sections.push(`页面主题参考：\n${trimmedTopic}`);
  }

  const trimmedContext = context?.trim();
  if (trimmedContext && trimmedContext !== text.trim()) {
    sections.push(`所在上下文参考：\n${trimmedContext}`);
  }

  if (sections.length === 0) {
    return `请处理以下目标内容：\n${text}`;
  }

  sections.push(`请仅针对以下目标内容输出（普通英文则翻译，代码/命令/正则/报错则解析）：\n${text}`);
  return sections.join('\n\n');
}

function buildVisionPrompt(pageTopic?: string): string {
  const trimmedTopic = pageTopic?.trim();
  if (!trimmedTopic) {
    return '请结合技术语境翻译并简明解读这张局部截图中的英文内容。';
  }
  return `页面主题参考：\n${trimmedTopic}\n\n请结合上述技术语境，翻译并简明解读这张局部截图中的英文内容。`;
}

function isUnsupportedVisionError(status: number, detail: string): boolean {
  if (status === 400 || status === 404 || status === 422) {
    return /image|vision|multimodal|image_url|unknown variant|not support|unsupported|invalid.*content/i.test(
      detail,
    );
  }
  return false;
}

interface StreamChunkPayload {
  choices?: Array<{
    delta?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

export async function streamTranslate(
  params: {
    text: string;
    context?: string;
    pageTopic?: string;
    imageDataUrl?: string;
    useRefineModel?: boolean;
  },
  callbacks: {
    onChunk: (delta: string) => void;
    onDone: () => void;
    onError: (message: string) => void;
  },
  signal: AbortSignal,
): Promise<void> {
  const config = await getStoredConfig();
  const baseUrl = config.baseUrl.trim().replace(/\/+$/, '');
  const apiKey = config.apiKey.trim();
  const model = params.useRefineModel
    ? config.refineModel.trim()
    : config.model.trim();

  if (!baseUrl || (!apiKey && !isLocalhostUrl(baseUrl))) {
    callbacks.onError('请先在 Glossa 设置页填写并保存 Base URL、API Key 和模型名称。');
    return;
  }

  if (!model) {
    callbacks.onError(
      params.useRefineModel
        ? '请先在 Glossa 设置页填写精翻模型名称。'
        : '请先在 Glossa 设置页填写并保存模型名称。',
    );
    return;
  }

  const isVisionRequest = Boolean(params.imageDataUrl);
  const messages = isVisionRequest
    ? [
        { role: 'system', content: VISION_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: buildVisionPrompt(params.pageTopic) },
            { type: 'image_url', image_url: { url: params.imageDataUrl } },
          ],
        },
      ]
    : [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildUserPrompt(params.text, params.context, params.pageTopic),
        },
      ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.2,
        messages,
      }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) {
      return;
    }
    const detail = err instanceof Error ? err.message : String(err);
    callbacks.onError(`网络请求失败：${detail}`);
    return;
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errorText = await response.text();
      if (errorText) {
        const parsed = JSON.parse(errorText) as StreamChunkPayload;
        detail = parsed.error?.message ?? errorText.slice(0, 200);
      }
    } catch {
      // 保留 HTTP 状态码即可
    }
    if (isVisionRequest && isUnsupportedVisionError(response.status, detail)) {
      callbacks.onError(
        `当前模型（${model}）不支持图片输入，请在 Glossa 设置页切换为支持视觉的多模态模型（如 gpt-4o-mini、gemini-2.5-flash 等）。\n\n接口提示：${detail}`,
      );
      return;
    }
    callbacks.onError(`接口返回错误（${response.status}）：${detail}`);
    return;
  }

  if (!response.body) {
    callbacks.onError('接口未返回流式响应体。');
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith('data:')) {
          continue;
        }
        const data = line.slice(5).trim();
        if (data === '[DONE]') {
          callbacks.onDone();
          return;
        }
        try {
          const parsed = JSON.parse(data) as StreamChunkPayload;
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            callbacks.onChunk(delta);
          }
        } catch {
          // 忽略非标准心跳或残缺行
        }
      }
    }

    callbacks.onDone();
  } catch (err) {
    if (signal.aborted) {
      return;
    }
    const detail = err instanceof Error ? err.message : String(err);
    callbacks.onError(`读取流式响应失败：${detail}`);
  } finally {
    reader.releaseLock();
  }
}
