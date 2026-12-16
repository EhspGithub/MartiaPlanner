// The prefix detects accidental cross-project use. Authorization stays on the server.
function inviteRoleCode(role: string): 'P' | 'C' | 'M' {
  if (role === 'counselor') return 'C';
  if (role === 'manager') return 'M';
  return 'P';
}

function inviteRoleFromCode(codeChar: string): 'parent' | 'counselor' | 'manager' {
  if (codeChar === 'C') return 'counselor';
  if (codeChar === 'M') return 'manager';
  return 'parent';
}

export function invitePrefix(provider:'firebase'|'supabase', project:string, role:string) {
  let hash = 2166136261;
  for (const c of project.toLowerCase().replace(/\/+$/, '')) hash = Math.imul(hash ^ c.charCodeAt(0),16777619);
  return 'MP-'+(provider==='firebase'?'F':'S')+inviteRoleCode(role)+'-'+(hash>>>0).toString(36).toUpperCase().padStart(7,'0');
}

export function normalizeInviteCodeInput(raw:string) {
  const clean = raw.normalize('NFKC').toUpperCase()
    .replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\s\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,'')
    .replace(/[‐‑‒–—−]/g,'-');
  if(!/^[A-Z0-9_-]{8,64}$/.test(clean)) return '';
  const flat=clean.replace(/-/g,'');
  return flat.replace(/^MP([FS][PCM])([A-Z0-9]{7})([A-Z0-9]{16})$/,'MP-$1-$2-$3')!==flat
    ? flat.replace(/^MP([FS][PCM])([A-Z0-9]{7})([A-Z0-9]{16})$/,'MP-$1-$2-$3')
    : /^MP[A-Z0-9]{12}$/.test(flat) ? flat.replace(/^MP(.{4})(.{4})(.{4})$/,'MP-$1-$2-$3') : clean;
}

export function inviteMismatch(code:string, provider:'firebase'|'supabase',project:string,role:string) {
  const parsed=/^MP-([FS])([PCM])-([A-Z0-9]{7})-[A-Z0-9]{16}$/.exec(code);
  if(!parsed) return '';
  const target=parsed[1]==='F'?'firebase':'supabase';
  if(target!==provider) return 'برای این دعوت موتور '+(target==='firebase'?'Firebase':'Supabase')+' را انتخاب کن.';
  const expected=inviteRoleFromCode(parsed[2]);
  if(!code.startsWith(invitePrefix(provider,project,expected)+'-')) return 'پروژهٔ ابری دو دستگاه متفاوت است. تنظیمات پروژه را با مالک بررسی کن.';
  const roleMatches = expected === 'manager'
    ? (role === 'manager' || role === 'super_admin')
    : role === expected;
  if(!roleMatches) {
    const label = expected === 'parent' ? 'والدین' : expected === 'counselor' ? 'مشاور' : 'مدیر';
    return 'این دعوت مخصوص '+label+' است. کد مناسب نقش خود را بگیر.';
  }
  return '';
}

/** Only a complete, versioned code can select a provider. Never route legacy codes by guessing. */
export function inviteProvider(code: string): 'firebase' | 'supabase' | undefined {
  const match = /^MP-([FS])[PCM]-[A-Z0-9]{7}-[A-Z0-9]{16}$/.exec(code);
  return match ? (match[1] === 'F' ? 'firebase' : 'supabase') : undefined;
}

// Only public Supabase clients are portable. Never forward an arbitrary URL,
// secret key, user access token or credentials embedded in a URL.
function publicKeyFor(host: string, key: string) {
  if (!/^[a-z0-9]{20}\.supabase\.(co|in)$/.test(host)) return false;
  if (/^sb_publishable_[A-Za-z0-9_-]{16,128}$/.test(key)) return true;
  if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key) || key.length > 1024) return false;
  try {
    const claims = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return claims.role === 'anon' && claims.iss === 'supabase' &&
      claims.ref === host.split('.')[0] && !claims.sub && !claims.email;
  } catch { return false; }
}

export function portableInvite(code: string, url: string, key: string): string {
  const host = /^https:\/\/([^/]+)\/?$/.exec(url)?.[1];
  if (!host || inviteProvider(code) !== 'supabase' || !publicKeyFor(host, key)) return code;
  const role = code.startsWith('MP-SC-') ? 'counselor' : code.startsWith('MP-SM-') ? 'manager' : 'parent';
  return inviteMismatch(code, 'supabase', url, role) ? code : [code, host, key].join('~');
}

export function parseSharedInvite(raw: string) {
  const text = raw.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim();
  const token = text.match(/کد دعوت اختصاصی[:：]\s*([A-Za-z0-9_.~-]+)/)?.[1] ?? text;
  const [short, host, key, ...extra] = token.split('~');
  const code = normalizeInviteCodeInput(short);
  if (!token.includes('~')) return {code};
  if (!key || extra.length || !publicKeyFor(host, key) || inviteProvider(code) !== 'supabase')
    return {code:''};
  const url = 'https://' + host;
  if (portableInvite(code, url, key) === code) return {code:''};
  return {code, config:{url,key}};
}
