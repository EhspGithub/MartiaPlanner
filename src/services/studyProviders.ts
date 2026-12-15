export const providers = {
  openai: {
    label: 'OpenAI (ChatGPT)',
    keys: 'https://platform.openai.com/api-keys',
    guide: 'وارد پلتفرم OpenAI شو و در API keys یک کلید جدید بساز.',
    models: { 'gpt-5.4':'GPT-5.4', 'gpt-5.4-mini': 'GPT-5.4 mini', 'gpt-5.4-nano': 'GPT-5.4 nano' },
  },
  gemini: {
    label: 'Google Gemini',
    keys: 'https://aistudio.google.com/apikey',
    guide: 'در Google AI Studio پروژه‌ات را انتخاب کن و Create API key را بزن.',
    models: {
      'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
      'gemini-3.6-flash': 'Gemini 3.6 Flash',
      'gemini-3.8-flash': 'Gemini 3.8 Flash',
      'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
      'gemini-4-carbon': 'Gemini 4 Carbon',
      'gemini-4-neon': 'Gemini 4 Neon',
    },
  },
  claude: {
    label: 'Anthropic Claude',
    keys: 'https://platform.claude.com/settings/keys',
    guide: 'در کنسول Claude به API keys برو و یک کلید معمولی برای فضای کارت بساز.',
    models: {
      'claude-haiku-5-5': 'Claude Haiku 5.5',
      'claude-sonnet-5-5': 'Claude Sonnet 5.5',
      'claude-fable-5-2': 'Claude Fable 5.2',
      'claude-opus-5-5': 'Claude Opus 5.5',
    },
  },
};

export type Provider = keyof typeof providers;
export type Turn = {role:'user'|'assistant'; content:string};
const instruction = 'مشاور مطالعه هستی. به پرسش دانش‌آموز فارسی و کاربردی پاسخ بده. اگر برنامه خواست بر اساس زمان و هدف او برنامه پیشنهاد بده و اگر اطلاعات کافی نیست سؤال کن. نمره یا تسلط را حدس نزن. امکان ثبت یا تغییر برنامه را نداری.';

export class StudyError extends Error {}
function explain(status:number, code:string) {
  const prefix = 'خطای ' + status.toLocaleString('fa-IR') + ' — ';
  let reason = 'درخواست پذیرفته نشد. مدل و تنظیمات پروژه را بررسی کن.';
  if (/overloaded|high demand|capacity exceeded/i.test(code) || status===529)
    reason = 'سرویس شلوغ است. کمی بعد تلاش کن یا مدل دیگری را امتحان کن.';
  else if (status===504 || status===408) reason = 'مهلت پاسخ‌گویی سرویس تمام شد. دوباره تلاش کن.';
  else if (status===502) reason = 'سرور واسط پاسخ معتبری از سرویس نگرفت. کمی بعد دوباره امتحان کن.';
  else if (status===503) reason = 'سرویس فعلاً در دسترس نیست. کمی بعد یا با مدل دیگری امتحان کن.';
  else if (status>=500) reason = 'سرور هنگام پردازش درخواست خطا داد. از این پاسخ نمی‌توان اعتبار کلید را تشخیص داد.';
  else if (/API_KEY_INVALID|invalid_api_key|api key not valid|api_key_expired/i.test(code) || status===401)
    reason = 'سرویس کلید را نپذیرفت. کلید و تاریخ اعتبارش را بررسی کن.';
  else if (/unsupported_country|location is not supported|not available in your (region|country)/i.test(code))
    reason = 'سرویس در منطقهٔ فعلی در دسترس نیست.';
  else if (/insufficient_quota|billing_disabled|credit balance is too low|billing_hard_limit/i.test(code) || status===402)
    reason = 'اعتبار API یا وضعیت پرداخت پروژه را بررسی کن.';
  else if (/SERVICE_DISABLED/i.test(code)) reason = 'API در پروژه فعال نیست. تنظیمات پروژه را بررسی کن.';
  else if (/API_KEY_HTTP_REFERRER_BLOCKED/i.test(code)) reason = 'این نشانی در فهرست وب‌سایت‌های مجاز کلید نیست.';
  else if (status===403) reason = 'دسترسی رد شد. مجوز کلید برای پروژه و مدل انتخابی را بررسی کن.';
  else if (status===429) reason = 'سقف درخواست یا سهمیهٔ API پر شده. کمی صبر کن و سهمیهٔ پروژه را بررسی کن.';
  else if (status===404 || /model_not_found/i.test(code)) reason = 'مدل یا مسیر درخواست در دسترس نیست. مدل دیگری انتخاب کن.';
  return prefix + reason;
}

function authHeaders(provider: Provider, token: string): Record<string,string> {
  if (!/^[!-~]+$/.test(token)) throw new StudyError('کلید خالی است یا نویسهٔ نامعتبر دارد. دوباره کپی کن.');
  if (provider === 'gemini') return {'x-goog-api-key':token};
  if (provider === 'openai') return {Authorization:'Bearer '+token};
  return {'x-api-key':token, 'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true'};
}

function chatModel(provider: Provider, id: string) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,180}$/.test(id)) return false;
  if (/(?:^|[-.:])(tts|image|embedding|audio|live|realtime|transcribe|moderation|search|deep-research|robotics|computer-use|codex|instruct|video|music)(?:[-.:]|$)/i.test(id)) return false;
  if (provider === 'openai') return /^(?:ft:)?(?:gpt-|o\d)/.test(id);
  return provider === 'claude' ? id.startsWith('claude-') : /^(gemini|gemma)-/.test(id);
}

export async function listStudyModels(provider:Provider, token:string, signal:AbortSignal) {
  const endpoints = {
    openai:'https://api.openai.com/v1/models',
    claude:'https://api.anthropic.com/v1/models',
    gemini:'https://generativelanguage.googleapis.com/v1beta/models',
  };
  const headers = authHeaders(provider,token);
  const models = new Map<string,string>();
  const seen = new Set<string>();
  let cursor = '';
  do {
    const url = new URL(endpoints[provider]);
    if (provider==='gemini') url.searchParams.set('pageSize','100');
    if (cursor) url.searchParams.set(provider==='claude'?'after_id':'pageToken',cursor);
    seen.add(cursor);
    const response = await fetch(url,{headers,signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'});
    const data = await response.json().catch(()=>null);
    if (!response.ok) throw new StudyError(explain(response.status,JSON.stringify(data?.error||'')));
    const rows = provider==='gemini' ? data?.models : data?.data;
    if (!Array.isArray(rows)) throw new StudyError('پاسخ فهرست مدل‌ها خوانا نبود.');
    for (const row of rows) {
      if (provider==='gemini' && !row.supportedGenerationMethods?.includes('generateContent')) continue;
      const id = provider==='gemini' ? row.name?.replace(/^models\//,'') : row.id;
      if (typeof id!=='string' || !chatModel(provider,id)) continue;
      const name = row.displayName || row.display_name;
      models.set(id,typeof name==='string' && name!==id ? name+' · '+id : id);
    }
    cursor = provider==='gemini' ? data.nextPageToken : provider==='claude' && data.has_more ? data.last_id : '';
    if (cursor && seen.has(cursor)) throw new StudyError('فهرست کامل دریافت نشد. دوباره تلاش کن.');
  } while (cursor);
  return Object.fromEntries([...models].sort(([a],[b])=>a.localeCompare(b)));
}

export function testStudyConnection(provider:Provider, model:string, token:string, signal:AbortSignal) {
  return sendRequest(provider, model, token, 'پاسخ کوتاه بده.',
    [{role:'user',content:'فقط بنویس OK'}], signal);
}

export function requestAdvice(
  provider: Provider, model: string, token: string, stats: string, messages: Turn[], signal: AbortSignal,
) {
  return sendRequest(provider, model, token, instruction + '\nخلاصهٔ بازهٔ انتخابی\n' + stats, messages, signal);
}

async function sendRequest(
  provider: Provider, model: string, token: string, system: string, messages: Turn[], signal: AbortSignal,
) {
  if (!chatModel(provider,model)) throw new StudyError('مدل معتبر انتخاب کن.');
  const headers = { 'Content-Type': 'application/json', ...authHeaders(provider,token) };
  let url: string;
  let body: object;
  switch (provider) {
    case 'gemini':
      url = 'https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent';
      body = {
        system_instruction:{parts:[{text:system}]},
        contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),
      };
      break;
    case 'claude':
      url = 'https://api.anthropic.com/v1/messages';
      body = {model, system, max_tokens:1024, messages};
      break;
    case 'openai':
      url = 'https://api.openai.com/v1/chat/completions';
      body = {model, store:false, messages:[{role:'system',content:system}, ...messages]};
      break;
  }
  const response = await fetch(url, {
    method:'POST', signal, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
    headers, body:JSON.stringify(body),
  });
  const data = await response.json().catch(()=>null);
  if (!response.ok) throw new StudyError(explain(response.status,JSON.stringify(data?.error||'')));
  if (!data) throw new StudyError('پاسخ سرویس خوانا نبود. اتصال را بررسی کن.');
  type Part = {type?:string; thought?:boolean; text?:string};
  const parts: Part[] = provider === 'gemini'
    ? data.candidates?.[0]?.content?.parts
    : data.content;
  const answer = provider === 'openai' ? data.choices?.[0]?.message?.content
    : parts?.filter(p=>provider==='gemini'?!p.thought:p.type==='text').map(p=>p.text).join('\n');
  if (typeof answer !== 'string' || !answer.trim()) throw new StudyError('سرویس پاسخی متنی نداد. پرسش را کوتاه‌تر یا به شکل دیگری مطرح کن.');
  return answer;
}
