import test from 'node:test';
import assert from 'node:assert/strict';
import {providers, testStudyConnection} from '../src/services/studyProviders.ts';

test('connection probe uses selected model and a single synthetic message', async t => {
  for (const [provider, config] of Object.entries(providers)) {
    const model = Object.keys(config.models).at(-1);
    const part = {type:'text', text:'OK'};
    const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
      const body = JSON.parse(options.body);
      assert.ok(body.model === model || url.includes(model));
      assert.ok(options.body.includes('فقط بنویس OK'));
      assert.ok(!options.body.includes('خلاصهٔ بازه'));
      assert.ok(!options.body.includes('fake-key') && !url.includes('fake-key'));
      return Response.json({choices:[{message:{content:'OK'}}], content:[part], candidates:[{content:{parts:[part]}}]});
    });
    assert.equal(await testStudyConnection(provider, model, 'fake-key', new AbortController().signal),'OK');
    assert.equal(mock.mock.callCount(),1);
    mock.mock.restore();
  }
});

test('errors include Persian status and never echo upstream secrets', async t => {
  const model = Object.keys(providers.gemini.models)[0];
  for (const status of [401,403,404,429,500,502,503,504,529]) {
    const mock = t.mock.method(globalThis,'fetch',async () => Response.json({error:'fake-key'}, {status}));
    await assert.rejects(testStudyConnection('gemini', model, 'fake-key', new AbortController().signal),
      error => error.message.includes(status.toLocaleString('fa-IR')) && !error.message.includes('fake-key'));
    mock.mock.restore();
  }
});
