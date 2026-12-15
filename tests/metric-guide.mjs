import test from 'node:test';
import assert from 'node:assert/strict';
import {metricGraph} from '../src/utils/metricGraph.ts';
import {interpretation,relatedSettings} from '../src/utils/metricGuide.ts';
import {COEFFICIENT_METADATA_CATALOG,DEFAULT_ANALYTICS_COEFFICIENTS} from '../src/utils/analyticsCoefficients.ts';

test('metric guide covers every node and links each coefficient to the rules it affects',()=>{
  const defaults=DEFAULT_ANALYTICS_COEFFICIENTS;
  const graph=metricGraph(defaults);
  assert.deepEqual(Object.keys(interpretation).sort(),Object.keys(graph).sort());
  for(const [id,[,,inputs]] of Object.entries(graph)){
    assert.ok(interpretation[id].trim());
    for(const key of Object.keys(inputs)) assert.ok(graph[key],key);
  }
  for(const {key} of COEFFICIENT_METADATA_CATALOG){
    const changed=metricGraph({...defaults,[key]:defaults[key]+1});
    const affected=Object.keys(graph).filter(id=>JSON.stringify(changed[id])!==JSON.stringify(graph[id]));
    assert.ok(affected.length,key);
    assert.deepEqual(Object.keys(graph).filter(id=>relatedSettings[id]?.includes(key)),affected,key);
  }
});
