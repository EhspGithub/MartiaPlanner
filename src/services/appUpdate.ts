import { getBuildAppEdition } from '../config/licenseConfig.ts';
import { APP_VERSION } from '../version.ts';

type Platform = 'android' | 'msi' | 'windows' | 'web' | 'portable';
export interface UpdateInfo {
  version: string;
  available: boolean;
  changes: string[];
  platform: Platform;
  download?: string;
}

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
export function nativeInvoke(): Invoke | undefined {
  const host = window as Window & { __TAURI_INTERNALS__?: {invoke: Invoke}, __TAURI__?: {core: {invoke: Invoke}} };
  return host.__TAURI_INTERNALS__?.invoke ?? host.__TAURI__?.core?.invoke;
}

function parts(version: string) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d{0,8})(\.(0|[1-9]\d{0,8})){2}$/.test(version)) throw Error('release');
  return version.split('.').map(Number);
}

export function newer(version: string, installed = APP_VERSION) {
  const next = parts(version);
  const current = parts(installed);
  const i = next.findIndex((n, index) => n !== current[index]);
  return i >= 0 && next[i] > current[i];
}

async function request(url: string, json = true) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const response = await fetch(url, {signal: controller.signal, cache: 'no-store', credentials: 'omit'});
    if (!response.ok) throw Error([403, 429].includes(response.status) ? 'limit' : 'network');
    return await (json ? response.json() : response.text());
  } finally { clearTimeout(timer); }
}

export function releaseChanges(text: string, version: string): string[] {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith('## [' + version + ']'));
  if (start < 0) return [];
  const items: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^(## |---)/.test(line)) break;
    if (/^[-*] /.test(line)) items.push(line.slice(2).replace(/[*`]/g, ''));
  }
  return items;
}

export async function checkUpdate(): Promise<UpdateInfo> {
  const invoke = nativeInvoke();
  const platform = invoke ? await invoke<Platform>('update_platform') :
    (/^(file|content):$/.test(location.protocol) || '__MARTIA_SINGLEFILE_MODE__' in window) ? 'portable' : 'web';
  if (platform === 'web') {
    const {version, changes} = await request(new URL('martia-version.json', document.baseURI).href);
    const available = newer(version);
    return {version, available, platform, changes: available && Array.isArray(changes) ?
      changes.filter(c => typeof c === 'string') : []};
  }
  if (!['android', 'msi', 'windows', 'portable'].includes(platform)) throw Error('platform');
  const demo = getBuildAppEdition() === 'demo';
  const repo = 'EhspGithub/MartiaPlanner' + (demo ? '-demo' : '');
  const release = await request('https://api.github.com/repos/' + repo + '/releases/latest');
  if (release.draft !== false || release.prerelease !== false || !release.tag_name?.startsWith('v')) throw Error('release');
  const version = release.tag_name.slice(1);
  if (!newer(version)) return {version, platform, available: false, changes: []};
  const suffix = {msi: 'Windows-Tauri-v' + version + '.msi', android: 'Android-v' + version + '.apk', windows: 'Windows-Tauri-Setup-v' + version + '.exe',
    portable: 'Web-HTML-v' + version + '.html'}[platform];
  const name = (demo ? 'MartiaPlanner-Demo-' : 'MartiaPlanner-') + suffix;
  const download = 'https://github.com/' + repo + '/releases/download/v' + version + '/' + name;
  if (!release.assets?.some((a: Record<string, string>) => a.name === name && a.state === 'uploaded' &&
      a.browser_download_url === download && /^sha256:[a-f0-9]{64}$/.test(a.digest))) throw Error('release');
  const notes = await request('https://raw.githubusercontent.com/' + repo + '/v' + version + '/CHANGELOG.md', false).catch(() => '');
  return {version, platform, available: true, changes: releaseChanges(notes, version), download};
}

export async function refreshWeb() {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) {
    await registration.update();
    const worker = registration.installing || registration.waiting;
    if (worker && worker.state !== 'activated') {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('web')), 45000);
        worker.onstatechange = () => {
          if (worker.state === 'activated' || worker.state === 'redundant') {
            clearTimeout(timeout);
            if (worker.state === 'activated') resolve();
            else reject(Error('web'));
          }
        };
        worker.postMessage({type: 'SKIP_WAITING'});
      });
    }
  }
  location.reload();
}
