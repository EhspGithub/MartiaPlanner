import {useEffect} from 'react';
import {api} from './api';
import {evaluateGlobalXpLedger} from '../utils/analyticsEngine';
import {ANALYTICS_COEFFICIENTS_CHANGED_EVENT, getAnalyticsCoefficientsSignature} from '../utils/analyticsCoefficients';

// Rebuildable local projection, never a second input to scoring or cloud merge.
// One atomic replacement per account/workspace also removes superseded events.
export function useXpJournal(scope:string|null, today:string, revision:number) {
  useEffect(()=>{
    if(!scope || typeof indexedDB==='undefined') return;
    let disposed=false;
    let generation=0;
    const refresh=async()=>{
      const current=++generation;
      const stale=()=>disposed || generation!==current;
      try {
        const plans=await api.getPlansByRange('2020-01-01','2099-12-31');
        if(stale()) return;
        const ledger=evaluateGlobalXpLedger(plans,today);
        const snapshot={
          calculatedAt:new Date().toISOString(), through:today,
          coefficients:getAnalyticsCoefficientsSignature(),
          events:ledger.historyEvents, rewards:ledger.dailyRewards,
          gross:ledger.grossTotalXp, deductions:ledger.totalPenaltyXp, net:ledger.netTotalXp
        };
        const request=indexedDB.open('martia-xp-journal',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('ledgers');
        request.onerror=()=>console.warn('XP journal unavailable',request.error?.name);
        request.onsuccess=()=>{
          const db=request.result;
          try {
            if(stale()) return;
            const tx=db.transaction('ledgers','readwrite');
            tx.onabort=()=>console.warn('XP journal write failed',tx.error?.name);
            tx.objectStore('ledgers').put(snapshot,scope);
          } finally { db.close() }
        };
      } catch(error) { if(!stale()) console.warn('XP journal refresh failed',error) }
    };
    void refresh();
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT,refresh);
    return ()=>{
      disposed=true;
      window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT,refresh);
    };
  },[scope,today,revision]);
}
