import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Exercise just the framework-independent controller in the shipped client factory.
const source = readFileSync(new URL('./client.js', import.meta.url), 'utf8');
const { controls, visit, validCount, candidates } = Function(source.slice(source.indexOf('function current('), source.indexOf('function keyboard(')) + 'return { controls, visit, validCount, candidates };')();

test('TabGrid preserves old preferences and prefers new values', () => {
  const values = new Map();
  const read = Function('localStorage', source.slice(source.indexOf('function readPreference('), source.indexOf('const zh =')) + 'return readPreference;')({getItem:key=>values.get(key) ?? null});
  for (const [field,value] of [['visits','["B","A"]'],['count','6'],['badges','off']]) {
    const key = `dsh-tabgrid.${field}.v1`;
    assert.equal(read(key),null);
    values.set(`local.session-glance.${field}.v1`,value);
    assert.equal(read(key),value);
    values.set(key,'new');
    assert.equal(read(key),'new');
  }
});

test('local text drafts and independent task status', () => {
  const values = new Map();
  const {hasDraft,taskLabel} = Function('localStorage', source.slice(source.indexOf('function hasDraft('), source.indexOf('function visit(')) + 'return {hasDraft,taskLabel};')({getItem:key=>values.get(key)});
  for (const [draft, expected] of [['typing',true],[{text:'未发送',references:[]},true],[' \n',false],[{text:''},false],[null,false]]) {
    values.set('dsh.conversation.A', JSON.stringify({draft}));
    assert.equal(hasDraft('A'), expected);
  }
  values.set('dsh.conversation.A', '{');
  assert.equal(hasDraft('A'),false);
  assert.equal(hasDraft('missing'),false);
  const list = {ids:['A','B'], byId:{A:{blank:true},B:{blank:false}}};
  values.set('dsh.conversation.A', JSON.stringify({draft:'first question'}));
  assert.deepEqual(candidates(list,[],['B','A'],'B',2,hasDraft),['B','A']);
  assert.deepEqual(candidates(list,['A'],['B','A'],'B',2,hasDraft),['B']);
  assert.deepEqual(candidates(list,[],['B','A'],'B',2),['B']);
  assert.equal(taskLabel({pendingInteraction:{},running:true}), 'pending');
  assert.equal(taskLabel({running:true,completionUnread:true}), 'running');
  assert.equal(taskLabel({completionFailed:true,completionUnread:true}), 'error');
  assert.equal(taskLabel({completionUnread:true}), 'unread');
  assert.equal(taskLabel(undefined,true), 'running');
  assert.equal(taskLabel({running:false},true), null);
});

test('MRU switching and preview lifecycle', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const ids = ['A','B','C','archived','blank','child'];
  const byId = Object.fromEntries(ids.map(id => [id, {id, retainedBy:{}, updatedAt:1}]));
  byId.blank.blank = true;
  byId.child.origin = 'subagent';
  const history = {current:[]}, opened = [], archived = ['archived'];
  let view, modal = false;
  function focus(id) {
    for (const row of Object.values(byId)) row.retainedBy.mainView = Number(row.id === id);
    history.current = visit(history.current, id);
  }
  ['A','B','C'].forEach(focus);
  const keys = controls({sessions:{list:{getSnapshot:()=>({ids,byId})}},workspaces:{list:{getSnapshot:()=>({archivedSessionIds:archived})}},uiWorkspace:{openSession(id){opened.push(id);focus(id);}}}, history, v => view = v, () => modal);
  const press = props => keys.down({key:'Tab',ctrlKey:true,preventDefault(){},stopImmediatePropagation(){},...props});
  const release = () => keys.up({key:'Control'});
  byId.A.updatedAt = 999;
  press(); assert.equal(view,undefined); release(); press(); release();
  assert.deepEqual(opened,['B','C']);
  press(); t.mock.timers.tick(130);
  assert.deepEqual(view.ids,['C','B','A']); assert.equal(view.index,1);
  press({repeat:true}); assert.equal(view.index,1);
  press(); assert.equal(view.index,2); press({shiftKey:true}); assert.equal(view.index,1);
  press({key:'Escape'}); release(); assert.equal(view,null);
  press({shiftKey:true}); release(); assert.equal(opened.at(-1),'A');
  press(); archived.push('C'); release(); assert.equal(view.error,'failed');
  press(); keys.cancel(); release();
  modal = true; press(); release(); modal = false;
  press({isComposing:true}); release();
  assert.equal(opened.length,3);
  press({key:'`',code:'Backquote'}); release(); assert.equal(opened.at(-1),'B');
  press(); keys.dispose(); t.mock.timers.tick(200); assert.equal(view,null);
});

test('number keys, configured size and frozen order', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  assert.deepEqual(['2','10','0','11','abc',null].map(validCount), [2,10,8,8,8,8]);
  const ids = Array.from({length:12}, (_, i) => `chat${i}`);
  const byId = Object.fromEntries(ids.map(id => [id, {id, retainedBy:{mainView:Number(id === ids[0])}}]));
  const opened = [];
  let count = 10, view;
  const keys = controls({sessions:{list:{getSnapshot:()=>({ids,byId})}},workspaces:{list:{getSnapshot:()=>({archivedSessionIds:[]})}},uiWorkspace:{openSession:id=>opened.push(id)}}, {current:ids}, v=>view=v, ()=>false, ()=>count);
  const press = key => keys.down({key,ctrlKey:true,preventDefault(){},stopImmediatePropagation(){}});
  const release = () => keys.up({key:'Control'});
  press('3'); assert.equal(view,undefined);
  press('Tab'); press('9'); assert.equal(view.index,9); assert.equal(view.ids.length,10);
  count = 4; press('Tab'); assert.equal(view.index,0); assert.equal(view.ids.length,10);
  press('7'); assert.deepEqual(opened,[]); release(); assert.deepEqual(opened,['chat7']);
  press('Tab'); press('9'); assert.equal(view.ids.length,4); assert.ok(view.invalid); release();
  assert.equal(opened.length,1);
  press('Tab'); press('0'); press('3'); release(); assert.equal(opened.at(-1),'chat3');
  press('Tab'); press('0'); assert.equal(view.index,0); assert.equal(view.ids[0],'chat0'); release(); assert.equal(opened.length,2);
  press('Tab'); press('1'); release(); assert.equal(opened.at(-1),'chat1');
  keys.dispose();
});
