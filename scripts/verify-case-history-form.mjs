import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {CaseHistoryForm,HistoryTimeFields,draftNumber} from '../client/src/components/command/case-history-form.tsx';
import {structuredCaseHistorySchema} from '../shared/case-history.ts';
import {caseHistoryRevisionSchema} from '../shared/case-history-revisions.ts';
import {syntheticCaseHistoryFixture} from '../shared/case-history-fixtures.ts';
const initial=syntheticCaseHistoryFixture(),original=structuredClone(initial);
const file=ts.createSourceFile('form',readFileSync('client/src/components/command/case-history-form.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),node=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='CaseHistoryForm'),code=ts.transpileModule(node.getText(file).replace(/^export /,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
let draft=initial,changes=[],disabled=false;
const Form=new Function('React','useState','HistoryTimeFields','draftNumber',code+';return CaseHistoryForm;')(React,()=>[draft,v=>draft=v],HistoryTimeFields,draftNumber);
const render=()=>Form({initial,disabled,onChange:v=>changes.push(structuredClone(v))});
const all=(n,p,out=[])=>{if(!React.isValidElement(n))return out;if(p(n))out.push(n);for(const c of React.Children.toArray(n.props.children))all(c,p,out);return out;};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):React.isValidElement(n)?React.Children.toArray(n.props.children).map(text).join(''):'';
const field=(name,index=0)=>{const label=all(render(),n=>n.type==='label'&&text(n).startsWith(name))[index];assert.ok(label,name);return all(label,n=>['input','textarea','select'].includes(n.type))[0];};
const edit=(name,value,index=0)=>field(name,index).props.onChange({target:{value}});
const click=name=>{const button=all(render(),n=>n.type==='button'&&text(n)===name)[0];assert.ok(button,name);return button.props.onClick();};
const valid=()=>structuredCaseHistorySchema.safeParse(draft).success;
assert.match(renderToStaticMarkup(React.createElement(CaseHistoryForm,{initial,disabled:false,onChange:()=>{}})),/prior immutable versions remain stored/);
assert.deepEqual(initial,original);
edit('Finding label','SYN original label with preserved spacing  ');edit('Reported state','absent');assert.equal(draft.findings[0].state,'absent');assert.equal(draft.findings[0].id,original.findings[0].id);assert.deepEqual(draft.findings[0].report,original.findings[0].report);
edit('Original statement','SYN report: no finding reported. Preserve this text.');edit('Source reference','SYN-ORIGINAL-REFERENCE');edit('Report kind','caregiver_report');assert.equal(draft.findings[0].report.kind,'caregiver_report');
let tf=all(render(),n=>n.type===HistoryTimeFields&&n.props.label==='Finding onset')[0],t=HistoryTimeFields(tf.props);all(t,n=>n.type==='select')[0].props.onChange({target:{value:'month'}});tf=all(render(),n=>n.type===HistoryTimeFields&&n.props.label==='Finding onset')[0];t=HistoryTimeFields(tf.props);all(t,n=>n.type==='input')[0].props.onChange({target:{value:'2020-02'}});assert.deepEqual(draft.findings[0].onset,{precision:'month',value:'2020-02'});assert.equal(valid(),true);
edit('Age precision','exact');edit('Age value','0');edit('Age unit','days');assert.deepEqual(draft.onsetAge,{precision:'exact',value:0,unit:'days'});edit('Age value','NaN');assert.equal(valid(),false);assert.equal(draft.onsetAge.value,'NaN');edit('Age value','0');edit('Age precision','unknown');assert.deepEqual(draft.onsetAge,{precision:'unknown',value:null,unit:null});
edit('Reported value','0');assert.equal(draft.investigations[0].value,0);edit('Result state','not_performed');assert.equal(draft.investigations[0].value,0,'state change must not silently erase supplied value');assert.equal(valid(),false);edit('Reported value','');assert.equal(valid(),true);edit('Result state','measured');assert.equal(valid(),false);edit('Reported value','-0.25');assert.equal(draft.investigations[0].value,-0.25);assert.equal(valid(),true);edit('Reported value','Infinity');assert.equal(valid(),false);edit('Reported value','0');
edit('Episode kind','family_history');edit('Reported place reference','');edit('Reported route','SYN source-reported route');assert.equal(draft.episodes[0].kind,'family_history');assert.equal(Object.hasOwn(draft.episodes[0],'placeRef'),false);assert.equal(draft.episodes[0].route,'SYN source-reported route');
for(const kind of ['residence','travel','occupation','exposure','family_history','medication','intervention']){edit('Episode kind',kind);assert.equal(draft.episodes[0].kind,kind);assert.equal(valid(),true);}
const before=structuredClone(draft);click('Add finding');assert.equal(valid(),false,'blank new reports cannot be saved');assert.equal(draft.findings.at(-1).state,'unknown');assert.equal(draft.findings.at(-1).report.sourceRef,'');assert.equal(draft.findings.at(-1).report.originalText,'');const addedId=draft.findings.at(-1).id;assert.ok(addedId.startsWith('SYN-REPORT-'));click('Remove finding '+draft.findings.length);assert.deepEqual(draft,before);
for(const [button,key,remove] of [['Add lifetime episode','episodes','Remove episode '],['Add investigation','investigations','Remove investigation ']]){click(button);assert.equal(valid(),false);click(remove+draft[key].length);assert.deepEqual(draft,before);}
const frozen=structuredClone(draft),count=changes.length;disabled=true;edit('Finding label','SYN forbidden');click('Add finding');click('Remove finding 1');assert.deepEqual(draft,frozen);assert.equal(changes.length,count);assert.equal(render().props.disabled,true);disabled=false;
const request=caseHistoryRevisionSchema.parse({caseId:'SYN-FORM',prior:{sequence:1,eventId:'SYN-ORIGINAL',historyHash:'a'.repeat(64)},history:draft,reason:'SYN original report correction',idempotencyKey:'SYN-FORM-REVISION'});assert.equal(request.history.investigations[0].value,0);assert.equal(request.history.findings[0].state,'absent');assert.equal(request.history.findings[0].report.originalText,'SYN report: no finding reported. Preserve this text.');assert.deepEqual(initial,original,'source snapshot is immutable');
for(const raw of ['','  ','NaN','Infinity','1x','0','-1.5']){const v=draftNumber(raw);assert.equal(raw==='0'?v===0:raw===''?v===null:typeof v==='number'?Number.isFinite(v):v===raw,true);}
console.log('Structured history form actual callbacks/SSR passed: original report IDs/text preserved; present/absent/unknown, age/time precision, seven lifetime categories, zero/unknown/not-performed, invalid drafts, add/remove, source immutability and disabled/frozen editing. Existing strict revision API contract remains authority; synthetic only,0source imports.');
