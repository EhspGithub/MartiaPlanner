import assert from 'node:assert/strict';
import test from 'node:test';
import { portableInvite, parseSharedInvite, inviteProvider, invitePrefix, inviteMismatch, normalizeInviteCodeInput } from '../src/utils/inviteCode.ts';

const code = invitePrefix('firebase','school/main','parent') + '-ABCD1234EFGH5678';

test('invites survive RTL copy, localized digits, whitespace and missing separators', () => {
  const copy = code.toLowerCase().replaceAll('-', ' – ').replace('1234','۱۲٣٤');
  assert.equal(normalizeInviteCodeInput('\u200f' + copy + '\u200c'), code);
  assert.equal(normalizeInviteCodeInput(code.replaceAll('-', '')), code);
  assert.equal(normalizeInviteCodeInput('mp-abcd-1234-efgh'), 'MP-ABCD-1234-EFGH');
  assert.equal(normalizeInviteCodeInput('https://example.com'), '');
});

test('wrong engine, project and role are distinguished before redemption', () => {
  assert.equal(inviteMismatch(code, 'firebase', 'school/main', 'parent'), '');
  assert.match(inviteMismatch(code, 'supabase', 'school/main', 'parent'), /Firebase/);
  assert.match(inviteMismatch(code, 'firebase', 'school/test', 'parent'), /پروژه/);
  assert.match(inviteMismatch(code, 'firebase', 'school/main', 'counselor'), /والد/);
  assert.equal(invitePrefix('supabase','https://example.com/','counselor'),invitePrefix('supabase','https://example.com','counselor'));
});

test('auto routing uses only a complete provider-aware code', () => {
  assert.equal(inviteProvider(code), 'firebase');
  const supabase = invitePrefix('supabase','https://qa.invalid','counselor') + '-1234567890ABCDEF';
  assert.equal(inviteProvider(normalizeInviteCodeInput(supabase.toLowerCase())), 'supabase');
  assert.equal(inviteProvider(supabase.slice(0,-1)), undefined);
  assert.equal(inviteProvider('MP-ABCD-1234-EFGH'), undefined);
});

const host = 'abcdefghijklmnopqrst.supabase.co';
const url = 'https://' + host;
const key = 'sb_publishable_AbCdEfGhIjKlMnOpQrStU';
const invite = invitePrefix('supabase', url, 'parent') + '-ABCD1234EFGH5678';

test('portable Supabase invitation carries public config, preserves case and supports pasted share text', () => {
  const token = portableInvite(invite, url, key);
  const expected = {code:invite, config:{url,key}};
  assert.deepEqual(parseSharedInvite(token), expected);
  assert.deepEqual(parseSharedInvite('کد دعوت اختصاصی: ' + token + 'در برنامه وارد شوید'), expected);
  assert.deepEqual(parseSharedInvite(invite), {code:invite});
  assert.deepEqual(parseSharedInvite(code), {code});
  assert.equal(parseSharedInvite(token.replace('abcdefghijklmnopqrst.', 'zzzzzzzzzzzzzzzzzzzz.')).code, '');
  assert.equal(parseSharedInvite(token+'~extra').code, '');
});

test('never share arbitrary URLs, service secrets, user sessions or credentials for a different project', () => {
  const jwt = (role, ref='abcdefghijklmnopqrst') => 'eyJ0ZXN0Ig.' +
    Buffer.from(JSON.stringify({role,ref,iss:'supabase'})).toString('base64url') + '.test';
  for (const invalid of ['sb_secret_1234567890', jwt('service_role'), jwt('authenticated'), jwt('anon','other')]) {
    assert.equal(portableInvite(invite,url,invalid),invite);
    assert.equal(parseSharedInvite([invite,host,invalid].join('~')).code,'');
  }
  assert.equal(parseSharedInvite(portableInvite(invite,url,jwt('anon'))).config.key,jwt('anon'));
  assert.equal(portableInvite(invite,url+'.example.com',key),invite);
  assert.equal(portableInvite(code,url,key),code);
});

test('manager invite codes use distinct M role prefix and accept manager or super_admin accounts only', () => {
  const fbManager = invitePrefix('firebase', 'school/main', 'manager') + '-ABCD1234EFGH5678';
  const sbManager = invitePrefix('supabase', url, 'manager') + '-1234567890ABCDEF';

  assert.match(fbManager, /^MP-FM-[A-Z0-9]{7}-ABCD1234EFGH5678$/);
  assert.match(sbManager, /^MP-SM-[A-Z0-9]{7}-1234567890ABCDEF$/);
  assert.notEqual(fbManager.slice(0, 5), code.slice(0, 5));
  assert.equal(inviteProvider(fbManager), 'firebase');
  assert.equal(inviteProvider(sbManager), 'supabase');
  assert.equal(normalizeInviteCodeInput('\u200f' + fbManager.toLowerCase().replaceAll('-', '')), fbManager);

  // Manager and super_admin accounts can redeem workspace manager invites
  assert.equal(inviteMismatch(fbManager, 'firebase', 'school/main', 'manager'), '');
  assert.equal(inviteMismatch(fbManager, 'firebase', 'school/main', 'super_admin'), '');

  // Parent, counselor, and student accounts are rejected on manager invites
  assert.match(inviteMismatch(fbManager, 'firebase', 'school/main', 'parent'), /مدیر/);
  assert.match(inviteMismatch(fbManager, 'firebase', 'school/main', 'counselor'), /مدیر/);
  assert.match(inviteMismatch(fbManager, 'firebase', 'school/main', 'student'), /مدیر/);

  // Existing parent/counselor invites still reject manager/super_admin accounts
  assert.match(inviteMismatch(code, 'firebase', 'school/main', 'manager'), /والد/);
  assert.match(inviteMismatch(code, 'firebase', 'school/main', 'super_admin'), /والد/);

  // Portable Supabase manager invite preserves config cleanly
  const portableManager = portableInvite(sbManager, url, key);
  assert.deepEqual(parseSharedInvite(portableManager), { code: sbManager, config: { url, key } });
});
