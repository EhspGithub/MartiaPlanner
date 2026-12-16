export function newEvent(before, after) {
  if (!after || after.isClosed || !(after.syncRevision > before?.syncRevision)) return [];
  const old = JSON.parse(before.payloadJson || '{}');
  const next = JSON.parse(after.payloadJson || '{}');
  const prior = new Set((old.performance_logs || []).map(log => log.id));
  const created = new Set(next.studentPerformanceIds || []);
  return (next.performance_logs || []).filter(log =>
    typeof log.id === 'string' && log.id && !prior.has(log.id) && created.has(log.id)
  ).map(log=>({id:log.id,recipients:next.performanceRecipients?.[log.id]}))
    .filter(event=>Array.isArray(event.recipients)&&event.recipients.length>0);
}
export function eligible(members, author, recipients) {
  const active = members.filter(m=>m.status==='active');
  if (!active.some(m=>m.uid===author && m.role==='student')) return [];
  if(!Array.isArray(recipients))return [];
  return active.filter(m=>['parent','counselor'].includes(m.role) && m.uid!==author && recipients.includes(m.uid)).map(m=>m.uid);
}
