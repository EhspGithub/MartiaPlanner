import test from 'node:test';
import assert from 'node:assert/strict';
import {listStudyModels} from '../src/services/studyProviders.ts';

for (const provider of ['gemini','claude','openai']) {
  test(provider+' lists conversation models with pagination and no key in URL', async t=>{
    const prefix=provider==='openai'?'gpt':provider;
    const ids=[prefix+'-one',prefix+'-two'];
    const mock=t.mock.method(globalThis,'fetch',async (url,opts)=>{
      assert.ok(!url.href.includes('fake-key'));
      assert.ok(Object.values(opts.headers).some(v=>v.endsWith('fake-key')));
      const next=url.searchParams.get(provider==='gemini'?'pageToken':'after_id');
      if(next) assert.equal(next,'cursor');
      if(provider==='gemini')return Response.json({
        models:[ids[next?1:0],'gemini-live-test'].map(id=>({name:'models/'+id,supportedGenerationMethods:['generateContent']})),
        nextPageToken:next?undefined:'cursor',
      });
      if(provider==='claude')return Response.json({data:[{id:ids[next?1:0]}],has_more:!next,last_id:'cursor'});
      return Response.json({data:[...ids,'gpt-image-1','gpt-tts'].map(id=>({id}))});
    });
    assert.deepEqual(Object.keys(await listStudyModels(provider,'fake-key',new AbortController().signal)),ids);
    assert.equal(mock.mock.callCount(),provider==='openai'?1:2);
  });
}
