const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/style-form.7U5zBKeA.js","_astro/theme.wle-rPd7.js","_astro/policy.jRUPSThB.js","_astro/content.C7ewb-hw.js","_astro/format.CScn_lQl.js","_astro/help.ClQj7piB.js","_astro/lit.WKJhnEqa.js","_astro/preload-helper.DHhhL8Zf.js","_astro/tokens.CDKKe3zN.js","_astro/style-placing.DnHsBVyK.js","_astro/style-messages.DhMQzgV_.js","_astro/messages.9xiYDvRT.js","_astro/color-control.C8OI9DmO.js","_astro/style-rules.CoSnMflu.js","_astro/help-form.CWZt_Hz4.js","_astro/scan.DyQFrl5m.js","_astro/style-popups._mKb2Uvy.js"])))=>i.map(i=>d[i]);
import{B as e,D as t,E as n,H as r,N as i,P as a,S as o,U as s,W as c,f as l,k as u,m as d,o as f,s as p,x as m}from"./theme.wle-rPd7.js";import{a as h,c as g,d as _,o as v,t as ee}from"./policy.jRUPSThB.js";import{b as te,h as ne,o as re,y as ie}from"./content.C7ewb-hw.js";import{a as y,l as ae,s as oe,t as b}from"./format.CScn_lQl.js";import{a as x,c as se,d as S,i as ce,l as C,n as w,o as le,r as ue,s as T,t as E,u as de}from"./scan.DyQFrl5m.js";import{n as fe,t as D}from"./messages.9xiYDvRT.js";import{a as O,l as k,n as A,s as j,t as M,u as pe}from"./lit.WKJhnEqa.js";import{t as N}from"./preload-helper.DHhhL8Zf.js";import{n as me,t as he}from"./tokens.CDKKe3zN.js";var ge=/^[a-z][a-z0-9-]*$/;function _e(e,t,n,r){if(!ge.test(n))throw TypeError(`Invalid attribute name "${n}"`);let i=t.attributes.filter(e=>e.name===n),a=i[0];if(r===null||r===!1)return i.map(t=>({start:C(e,t.start),end:t.end,text:``}));if(a!==void 0){let e=w(t,n)??``;if(r===!0?e===``||e.toLowerCase()===n:e===r)return[]}let o=r===!0?n:`${n}="${ce(r)}"`;if(a!==void 0)return[{start:a.start,end:a.end,text:o}];let s=t.attributes[t.attributes.length-1]?.end??t.start+1+t.name.length;return[{start:s,end:s,text:` ${o}`}]}function P(e,t){return e.children.flatMap(e=>e.name===t?[e]:P(e,t))}function ve(e,n){let[r]=t(e.slice(n.start,n.end));return s(r)?c(r):``}function ye(e){return e.endTag?.start??e.end}function be(e,t,n){let r=t.startTag;if(r.selfClosing&&t.endTag===null){let i=e.slice(r.start,C(e,r.end-2));return{start:t.start,end:t.end,text:`${i}>${n}</${t.name}>`}}return{start:r.end,end:ye(t),text:n}}function xe(e,t,n){return t.startTag.selfClosing&&t.endTag===null?be(e,t,n):t.endTag===null?{start:t.end,end:t.end,text:`${n}</${t.name}>`}:{start:t.endTag.start,end:t.endTag.start,text:n}}function Se(e,t,n){let[r,i]=n;if(r===void 0)return``;let a=i===void 0?e.slice(Math.max(t.startTag.end,C(e,r.start)),r.start):e.slice(r.end,i.start);return/^\s*$/.test(a)?a:``}function Ce(e,t,n,r){let i=P(t,n),a=[];if(i.forEach((t,n)=>{let i=r[n];i===void 0?a.push({start:C(e,t.start),end:t.end,text:``}):ve(e,t)!==i&&a.push(be(e,t,le(i)))}),r.length>i.length){let o=Se(e,t,i),s=r.slice(i.length).map(e=>`<${n}>${le(e)}</${n}>`),c=i[i.length-1];c===void 0?a.push(xe(e,t,s.join(o))):a.push({start:c.end,end:c.end,text:s.map(e=>o+e).join(``)})}return a}function we(e,t){let n=ue(e)[0];if(n===void 0)return e;switch(t.kind){case`attribute`:return E(e,_e(e,n.startTag,t.name,t.value));case`child-flag`:case`child-choice`:{let r=P(n,t.tag)[t.index];return r===void 0?e:E(e,_e(e,r.startTag,t.attribute,t.value))}case`text-list`:return E(e,Ce(e,n,t.tag,t.values));case`child-attributes`:{let n=e;for(let[e,r]of Object.entries(t.attributes))n=we(n,{kind:`child-choice`,tag:t.tag,attribute:e,index:t.index,value:r});return n}case`child-add`:{if(!ge.test(t.tag))throw TypeError(`Invalid tag name "${t.tag}"`);let r=Object.entries(t.attributes).map(([e,t])=>{if(!ge.test(e))throw TypeError(`Invalid attribute name "${e}"`);return` ${e}="${ce(t)}"`}),i=`<${t.tag}${r.join(``)}></${t.tag}>`,a=P(n,t.tag),o=a.at(-1)??n.children.at(-1);if(o===void 0)return E(e,[xe(e,n,i)]);let s=Se(e,n,a.length>0?a:n.children);return E(e,[{start:o.end,end:o.end,text:s+i}])}case`child-remove`:{let r=P(n,t.tag)[t.index];return r===void 0?e:E(e,[{start:C(e,r.start),end:r.end,text:``}])}}}var F=(e,t)=>Object.hasOwn(e.attrs,t)?e.attrs[t]??``:null,I=(e,t)=>e.children.flatMap(e=>e.type===`element`?e.tag===t?[e]:I(e,t):[]);function Te(e){let t=e=>({kind:`attribute`,name:e.name,label:`editor.${e.name}`}),n=e=>e.visibility!==`derived`,r=e.scoring===null?[]:[`scoring`,`points`],i=v(e).filter(e=>r.includes(e.name));return[...e.attributes.filter(n).map(t),...e.children.filter(e=>e.visibility===`private`&&e.content===`text`).map(e=>({kind:`text-list`,tag:e.tag,label:`editor.${e.tag}`})),...e.children.flatMap(e=>e.attributes.filter(e=>(e.type===`boolean`||e.type===`enum`)&&n(e)).map(t=>({kind:t.type===`boolean`?`child-flag`:`child-choice`,tag:e.tag,attribute:t.name,label:`editor.${e.tag}.${t.name}`}))),...i.map(t)]}function Ee(e,t,n){return(t.name===`scoring`&&e.scoring!==null?Object.keys(e.scoring.modes):[...t.values??[]]).map(e=>({value:e,label:n.message(`editor.value.${t.name}.${e}`,e)}))}function De(e,t){return t.name===`scoring`&&e.scoring!==null?e.scoring.default:t.default===void 0?null:String(t.default)}function Oe(e,t,n,r,i=n.name,a=()=>null){let o=v(t).find(e=>e.name===n.name);if(o===void 0)return null;let s=o.name,c=r.message(n.label,i),l=n.help===void 0?null:r.message(n.help,``),u={kind:`attribute`,name:s,label:c,help:l===``?null:l},d=F(e,s),f=o.required===!0,p=n.options===void 0?null:a(F(e,n.options.from)??``);if(p!==null&&n.options!==void 0){let e=d??``;return{...u,control:`select`,value:e,options:Ie(p,n.options.tag,r)(e)}}let m=s===`scoring`&&t.scoring!==null;if(o.type===`enum`||m){let e=Ee(t,o,r),n=d??De(t,o)??``;return n===``&&!e.some(e=>e.value===``)?e.unshift({value:``,label:r.unset}):e.some(e=>e.value===n)||e.push({value:n,label:n}),{...u,control:`select`,value:n,options:e}}if(o.type===`number`||o.type===`integer`)return{...u,control:`number`,value:d??De(t,o)??``,min:o.min??null,max:o.max??null,step:o.type===`integer`?`1`:`any`,required:f};if(o.type===`boolean`)return{...u,control:`checkbox`,checked:d!==null};let h=o.type===`url`?n.accept??null:null;return{...u,control:`text`,value:d??``,required:f,accept:h}}function ke(e){return new Map(e.flatMap(e=>e.kind===`picture-regions`||e.kind===`picture-points`?[[e.tag,e.kind]]:[]))}function Ae(e,t){let n=e.children.find(e=>e.tag===t)?.attributes.find(e=>e.name===`shape`);if(n===void 0)return[`rect`];let r=[`rect`,`circle`,`polygon`].filter(e=>n.values?.includes(e));return r.length>0?r:[`rect`]}function je(e,t,n,r,i=[n],a=()=>null){let o=n.help===void 0?null:r.message(n.help,``)||null,s=`tag`in n?ke(i).get(n.tag):void 0,l=(e,t)=>Fe(e,t,r,s);switch(n.kind){case`attribute`:return Oe(e,t,n,r,n.name,a);case`text-list`:return{kind:`text-list`,tag:n.tag,label:r.message(n.label,n.tag),help:o,values:I(e,n.tag).map(c),max:t.children.find(e=>e.tag===n.tag)?.max??null,multiline:n.multiline===!0};case`child-flag`:{let t=I(e,n.tag).map((e,t)=>({index:t,id:F(e,`id`),label:l(e,t),checked:F(e,n.attribute)!==null})),i={count:t.length,checked:t.filter(e=>e.checked).length},a=`${n.tag} ${n.attribute}`,o=n.help===void 0?null:r.message(n.help,``,i)||null;return{kind:`child-flag`,tag:n.tag,attribute:n.attribute,label:r.message(n.label,a,i),help:o,children:t}}case`child-text`:return{kind:`child-text`,tag:n.tag,attribute:n.attribute,label:r.message(n.label,`${n.tag} ${n.attribute}`),help:o,children:I(e,n.tag).map((e,t)=>({index:t,id:F(e,`id`),label:l(e,t),value:F(e,n.attribute)??``}))};case`child-choice`:{let i=Le(e,t,n,r);return i===null?null:{kind:`child-choice`,tag:n.tag,attribute:n.attribute,label:r.message(n.label,`${n.tag} ${n.attribute}`),help:o,control:i.control,children:I(e,n.tag).map((e,t)=>{let r=F(e,n.attribute)??``,a=i.options(r);return{index:t,id:F(e,`id`),label:l(e,t),value:r,options:a}})}}case`child-table`:return Me(e,t,n,r,o);case`picture-regions`:case`picture-points`:{let a={tag:n.tag,label:r.message(n.label,n.tag),help:o,elementTag:e.tag,srcAttribute:n.src,src:F(e,n.src)??``},s=I(e,n.tag);if(n.kind===`picture-points`)return{...a,kind:`picture-points`,points:s.map((e,t)=>({index:t,id:F(e,`id`)??``,x:L(F(e,`x`)),y:L(F(e,`y`)),label:F(e,`label`)??``}))};let c=i.find(e=>e.kind===`child-flag`&&e.tag===n.tag),l=c!==void 0&&`attribute`in c?c.attribute:null;return{...a,kind:`picture-regions`,shapes:Ae(t,n.tag),flag:l,regions:s.map((e,t)=>{let n=F(e,`shape`);return{index:t,id:F(e,`id`)??``,shape:n===`circle`||n===`polygon`?n:`rect`,x:L(F(e,`x`)),y:L(F(e,`y`)),width:L(F(e,`width`)),height:L(F(e,`height`)),r:L(F(e,`r`)),points:Ne(F(e,`points`)),label:F(e,`label`)??``,flagged:l!==null&&F(e,l)!==null}})}}}}function Me(e,t,n,r,i){let a=t.children.find(e=>e.tag===n.tag);if(a===void 0)return null;let o=n.columns.flatMap(e=>{let t=a.attributes.find(t=>t.name===e.attribute);if(t===void 0)return[];let n=t.type===`integer`||t.type===`number`;return[{attribute:t.name,label:r.message(e.label,t.name),control:t.type===`enum`?`select`:n?`number`:`text`,options:(t.values??[]).map(e=>({value:e,label:r.message(`editor.value.${t.name}.${e}`,e)})),min:t.min??null,max:t.max??null,step:t.type===`integer`?`1`:`any`,required:t.required===!0}]}),s=I(e,n.tag),c=n.tag.replace(/^astl-/,``),l=new Set(s.map(e=>F(e,`id`))),u=s.length+1;for(;l.has(`${c}-${u}`);)u++;let d={id:`${c}-${u}`};for(let e of a.attributes)e.required===!0&&e.name!==`id`&&(d[e.name]=e.values?.[0]??(e.min===void 0?``:String(e.min)));return{kind:`child-table`,tag:n.tag,label:r.message(n.label,n.tag),help:i,columns:o,rows:s.map((e,t)=>({index:t,id:F(e,`id`),label:Fe(e,t,r),values:o.map(t=>F(e,t.attribute)??``)})),added:d,min:a.min,max:a.max}}function L(e){let t=Number.parseFloat(e??``);return Number.isFinite(t)?Math.min(100,Math.max(0,t)):0}function Ne(e){return(e??``).trim().split(/\s+/).filter(e=>e!==``).map(e=>{let[t=``,n=``]=e.split(`,`);return[L(t),L(n)]})}var Pe=e=>e.type===`text`?e.value:e.tag===`img`?` ${e.attrs.alt??``} `:e.children.map(Pe).join(``);function Fe(e,t,n,r){let i=Pe(e).replace(/\s+/g,` `).trim();return i!==``||r===void 0?i||n.untitled(t+1):(F(e,`label`)??``).replace(/\s+/g,` `).trim()||(r===`picture-regions`?n.region(t+1):n.point(t+1))}function Ie(e,t,n){let r=I(e,t).flatMap((e,t)=>{let r=F(e,`id`);return r===null||r===``?[]:[{value:r,label:Fe(e,t,n)}]});return e=>e===``?[{value:``,label:n.unset},...r]:r.some(t=>t.value===e)?r:[...r,{value:e,label:e}]}function Le(e,t,n,r){if(n.options===void 0){let e=t.children.find(e=>e.tag===n.tag)?.attributes.find(e=>e.name===n.attribute);if(e?.type!==`enum`)return null;let i=(e.values??[]).map(t=>({value:t,label:r.message(`editor.value.${e.name}.${t}`,t)}));return{control:`radios`,options:()=>i}}return{control:`select`,options:Ie(e,n.options,r)}}function Re(e,t,n,r){let i=F(e,`style-template`)??``,a=[{value:``,label:n},...r];return a.some(e=>e.value===i)||a.push({value:i,label:i}),{kind:`attribute`,control:`select`,name:g,label:t,help:null,value:i,options:a}}function ze(e,t){if(t.variants===null)return null;let n=F(e,`variant`);return n!==null&&t.variants.values.includes(n)?n:t.variants.default}function Be(e,t){return e.kind!==`attribute`||e.variants===void 0||e.variants.includes(t??``)}function Ve(e,t,n,r,i){let a=e=>n.some(t=>t.kind===`attribute`&&t.name===e),o=[];if(t.variants!==null&&!a(`variant`)){let n=Oe(e,t,{kind:`attribute`,name:`variant`,label:`editor.variant`},r,r.variant);n!==null&&o.push(n)}let s=F(e,g)!==null;if((i.length>0||s)&&!a(`style-template`)){let t=r.message(`editor.${g}`,r.styleTemplate);o.push(Re(e,t,r.sameAsDocument,i))}return o}function He(e,t,n,r,i=[],a=()=>null){let o=n?.fields??Te(t),s=ze(e,t),c=o.filter(e=>Be(e,s)).flatMap(n=>je(e,t,n,r,o,a)??[]);return{tag:e.tag,id:F(e,`id`),label:n===null?e.tag:r.message(n.label,e.tag),icon:n?.icon??null,fields:[...c,...Ve(e,t,c,r,i)]}}var Ue=e=>new Map(e.split(`;`).flatMap(e=>{let t=e.indexOf(`:`);return t<0?[]:[[e.slice(0,t).trim().toLowerCase(),e.slice(t+1).trim().toLowerCase()]]})),We=[{name:`Arial`,stack:`Arial, Helvetica, sans-serif`},{name:`Verdana`,stack:`Verdana, Geneva, sans-serif`},{name:`Georgia`,stack:`Georgia, serif`},{name:`Times New Roman`,stack:`"Times New Roman", Times, serif`},{name:`Courier New`,stack:`"Courier New", Courier, monospace`}],Ge=[{name:`note`,style:`background-color: #fff4d6; border-inline-start: 4px solid #b7791f; padding: 12px 16px; border-radius: 6px`},{name:`tip`,style:`background-color: #e7f6ec; border-inline-start: 4px solid #2f855a; padding: 12px 16px; border-radius: 6px`},{name:`important`,style:`background-color: #fdecec; border-inline-start: 4px solid #c53030; padding: 12px 16px; border-radius: 6px`},{name:`definition`,style:`background-color: #eef1fe; border: 1px solid #5a67d8; padding: 12px 16px; border-radius: 6px`},{name:`example`,style:`border: 2px dashed #718096; padding: 12px 16px; border-radius: 6px`},{name:`quote`,style:`border-inline-start: 3px solid #a0aec0; padding-inline-start: 16px; font-style: italic; color: #4a5568`},{name:`highlight`,style:`background-color: #fff3a3`,text:!0},{name:`small-print`,style:`font-size: 14px; color: #4a5568`,text:!0}],Ke=[`two`,`three`,`wide-narrow`,`narrow-wide`,`picture-text`],qe=[`two`,`three`,`wide-narrow`,`narrow-wide`],Je={two:[null,null],three:[null,null,null],"wide-narrow":[2,null],"narrow-wide":[null,2]},Ye=(e=`<p></p>`,t=null)=>`<astl-column${t===null?``:` style="flex-grow: ${t}"`}>${e}</astl-column>`;function Xe(e,t=``){let n=e===`picture-text`?Ye(t.startsWith(`<figure`)?t:`<p>${t}</p>`)+Ye():Je[e].map(e=>Ye(`<p></p>`,e)).join(``);return`<astl-columns${e===`picture-text`?` style="align-items: start"`:``}>${n}</astl-columns>`}function Ze(e){let t=i(`font-family: ${e.stack}`).declarations[0]?.[1];if(t===void 0)throw TypeError(`Font "${e.name}": the style allow-list refuses its stack`);return{name:e.name,stack:t}}function Qe(e,t){let n=new Set;return e.map(e=>{let{name:r}=e;if(!a(r))throw TypeError(`Style "${r}": not a style name`);if(n.has(r))throw TypeError(`Style "${r}" is given twice`);n.add(r);let{style:o,removed:s}=i(e.style);if(s.length>0)throw TypeError(`Style "${r}": the style allow-list refuses ${s.join(`, `)}`);return{...e,style:o,label:e.label??t(r)}})}function R(e){return e instanceof Error&&e.name===`UploadRefused`&&e.message.trim()!==``?e.message:void 0}function z(e){let t=typeof e==`number`?e:typeof e==`string`&&/^[1-9]\d*$/.test(e)?Number(e):NaN;return Number.isSafeInteger(t)&&t>0?t:void 0}function $e(e){let t=(e,t)=>{let n=z(t);return n===void 0?``:` ${e}="${n}"`},n=`<img src="${x(String(e.src))}" alt="${x(String(e.alt))}"${t(`width`,e.width)}${t(`height`,e.height)}>`,r=String(e.caption??``).trim();return r===``?n:`<figure>${n}<figcaption>${x(r)}</figcaption></figure>`}function et(){let e=crypto.getRandomValues(new Uint8Array(16));return`preview-${Array.from(e,e=>e.toString(16).padStart(2,`0`)).join(``)}`}var tt=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;function nt(e,t){for(let n=1;;n++){let r=`${e}-${n}`;if(!t.has(r))return r}}var rt=e=>e.flatMap(e=>s(e,`astl-style`)?rt(e.children):[e]);function it(e){return e.find(e=>e.type===`element`)??null}var at=Number(h.find(e=>e.name===`points`)?.default??1);function ot(e){let t=e.filter(e=>e!==null);return t.length===0?null:Math.round(t.reduce((e,t)=>e+t,0)*100)/100}function B(e,t){let n={errors:0,warnings:0};for(let r of e)t(r)&&(r.severity===`error`?n.errors++:n.warnings++);return n}function st(e){let{engine:i,locale:a}=e,o=new Map(i.manifests.map(e=>[e.tag,e])),c=new Map;for(let t of e.descriptors){let e=t.manifest.tag;if(c.has(e))throw TypeError(`Editor descriptor for <${e}> is given twice`);if(!o.has(e))throw TypeError(`Editor descriptor <${e}> has no component in the engine`);if(!ae(`${t.idPrefix}-1`))throw TypeError(`Editor descriptor <${e}>: idPrefix "${t.idPrefix}" does not make valid ids`);let n=(t.templates??[]).map(e=>e.id);if(n.some((e,t)=>!tt.test(e)||n.indexOf(e)!==t))throw TypeError(`Editor descriptor <${e}>: template ids must be distinct kebab-case names`);c.set(e,t)}let l=e.styleTemplates??[],d=t=>_({catalogs:[...fe,...n,...e.descriptors.flatMap(e=>e.messages??[]),...t,...l.flatMap(e=>e.catalogs??[]),...e.catalogs??[]]}),f=d([]),p=[],m=e=>{let t=e.filter(e=>!p.includes(e));t.length!==0&&(p=[...p,...t],f=d(p))},h=null,v=(e,t,n)=>f.t(a,e,t,n),ee=e=>c.get(e)?.manifest??o.get(e)??null,ne=et(),re=e=>({message:(t,n,r)=>{let i=v(e.messages,t,r);return i===t?n:i},unset:v(D,`inspector.unset`),untitled:e=>v(D,`inspector.untitled`,{n:e}),region:e=>v(D,`field.region`,{n:e}),point:e=>v(D,`field.point`,{n:e}),variant:v(D,`inspector.variant`),styleTemplate:v(D,`inspector.styleTemplate`),sameAsDocument:v(D,`inspector.styleTemplate.inherit`)}),oe=(e,t)=>l.filter(n=>n.scopes.includes(e)&&(t===void 0||n.components===void 0||n.components.includes(t))).map(e=>{let t=v(e.messages,`label`);return{value:e.name,label:t===`label`?e.name:t}}),ce=e=>{let t=c.get(e);if(t===void 0)return e;let n=v(t.manifest.messages,t.label);return n===t.label?e:n},C=e=>{if(o.get(e.tag)?.graded!==!0)return null;let t=Object.hasOwn(e.attrs,`points`)?Number(e.attrs.points):NaN;return Number.isFinite(t)&&t>0?t:at},le=e=>{let{issues:n}=i.validate(e),r=e=>Object.hasOwn(e.attrs,`id`)?e.attrs.id??null:null,a=e=>{let t=r(e),i=B(n,e=>t!==null&&e.at.element===t);return{id:t,tag:e.tag,label:ce(e.tag),points:C(e),...i}},c=(e,t=[])=>{for(let n of e)n.type===`element`&&(o.has(n.tag)?t.push(a(n)):c(n.children,t));return t},l=(e,t,i)=>{let a=new Set(i.flatMap(e=>e.id===null?[]:[e.id])),o=ot(i.map(e=>e.points)),s=t===null?v(D,o===null?`block.text`:`block.gap`):ce(t.tag);return{kind:e,id:t===null?null:r(t),tag:t?.tag??null,label:s,points:o,components:i,...B(n,e=>e.at.element!==null&&a.has(e.at.element))}},u=e=>{let t=[],n=[],r=()=>{n.some(e=>e.type===`element`||e.value.trim()!==``)&&t.push(l(`text`,null,c(n))),n=[]};for(let i of e)if(i.type===`element`&&i.tag===`astl-columns`){r();for(let e of i.children)s(e,`astl-column`)&&t.push(...u(e.children))}else i.type===`element`&&o.get(i.tag)?.display===`block`?(r(),t.push(l(`component`,i,[a(i)]))):n.push(i);return r(),t},d=(e,t,r)=>{let i=u(r);return{id:e,label:t,...B(n,t=>e===null?t.at.page===null&&t.at.tag!==null&&t.at.tag!==`astl-doc`:t.at.page===e),components:c(r),blocks:i,points:ot(i.map(e=>e.points))}},f=t(e),p=rt(f.find(e=>s(e,b))?.children??f),m=[];if(p.some(e=>s(e,`astl-page`))){let e=[],t=()=>{let t=d(null,null,e);t.components.length>0&&m.push(t),e=[]};for(let n of p){if(!s(n,`astl-page`)){e.push(n);continue}t();let r=e=>Object.hasOwn(n.attrs,e)?n.attrs[e]??null:null;m.push(d(r(`id`),r(`label`),n.children))}t()}else m.push(d(null,null,p));return{pages:m,...B(n,()=>!0),points:ot(m.map(e=>e.points))}},O=null,k=e=>{if(O?.source===e)return O.names;let n=new Map,r=t(e),i=rt(r.find(e=>s(e,`astl-doc`))?.children??r),a=i.some(e=>s(e,y)),c=(e,t,r)=>{let i=Object.hasOwn(e.attrs,`id`)?e.attrs.id:void 0;i===void 0||i===``||n.has(i)||n.set(i,{n:t,page:r})},l=(e,t,n)=>{for(let r of e){if(r.type!==`element`)continue;if(!o.has(r.tag)){l(r.children,t,n);continue}let e=(n.get(r.tag)??0)+1;n.set(r.tag,e),c(r,e,t)}},u=(e,t)=>{let n=new Map,r=0,i=!1,a=e=>{for(let u of e)if(u.type===`element`&&u.tag===`astl-columns`){for(let e of u.children)i=!1,s(e,`astl-column`)&&a(e.children);i=!1}else u.type===`element`&&o.get(u.tag)?.display===`block`?(r++,i=!1,c(u,r,t)):(!i&&(u.type===`element`||u.value.trim()!==``)&&(r++,i=!0),l([u],t,n))};a(e)};return a?i.filter(e=>s(e,y)).forEach((e,t)=>{u(e.children,t+1)}):u(i,null),O={source:e,names:n},n};function A(e,t){let n=[];for(let{tag:r,id:i,range:a}of se(e)){if(i!==null&&i.trim()!==``||r!==`astl-page`&&!o.has(r))continue;let e=r===`astl-page`?`page`:c.get(r)?.idPrefix??r.replace(/^astl-/,``),s=nt(ae(`${e}-1`)?e:`item`,t);t.add(s);let l=a.startTag.attributes.find(e=>e.name===`id`),u=a.startTag.start+1+r.length;n.push(l===void 0?{start:u,end:u,text:` id="${s}"`}:{start:l.start,end:l.end,text:`id="${s}"`})}return E(e,n)}function j(e,t,n){let r=[];for(let{tag:i,range:a}of se(e)){let o=c.get(i)?.companion,s=o===void 0?void 0:c.get(o.tag);if(o===void 0||s===void 0||w(a.startTag,o.attribute))continue;let l=e=>T(e).find(e=>e.tag===o.tag&&e.id)?.id,u=l(e)??l(t)??nt(s.idPrefix,n),d=we(e.slice(a.start,a.end),{kind:`attribute`,name:o.attribute,value:u});r.push({start:a.start,end:a.end,text:d})}return E(e,r)}function M(e,t,n,r=``){let i=c.get(e);if(i===void 0)throw TypeError(`No editor descriptor for <${e}>`);let a=n===void 0?null:i.templates?.find(e=>e.id===n);if(a===void 0)throw TypeError(`Editor descriptor <${e}> has no template "${n}"`);let o=S(t),s=nt(i.idPrefix,o),l=i.manifest.messages,u=(a?.template??i.template).replace(/\{\{t:([^}]+)\}\}/g,(e,t)=>x(v(l,t.trim()))).replace(/\{\{id\}\}/g,s).replace(/\{\{selection\}\}/g,()=>x(r));for(let e of S(u))o.add(e);return j(A(u,o),t,o)}return{engine:i,locale:a,descriptors:[...c.values()],elements:e.elements??[],styleTemplates:l,urlPolicy:te(e.urlPolicy??ie),fonts:(e.fonts??We).map(Ze),styles:Qe(e.styles??Ge,e=>{let t=`style.preset.${e}`,n=v(D,t);return n===t?e:n}),uploadAsset:e.uploadAsset??null,pickPicture:e.pickPicture??null,descriptor:e=>c.get(e)??null,templates:e=>c.get(e)?.templates??[],t:v,loadMenuMessages:()=>h??=Promise.resolve(e.menuMessages?.()??[]).then(m,e=>{h=null,console.error(e)}),addMessages:m,instantiate:M,withCompanion(e,t,n){let r=c.get(e)?.companion;if(r===void 0||!c.has(r.tag))return null;let i=ue(t).find(e=>e.name===b);if(i===void 0)return null;let a=i.children.filter(e=>e.name===y),o=se(t),s=e=>a.find(t=>t.start<=e.start&&e.end<=t.end)??i,l=e=>o.flatMap(t=>t.tag===r.tag&&t.id&&e.start<=t.start&&t.end<=e.end?[t.id]:[]),u=e=>w(e.startTag,r.attribute)??``,d=o.find(t=>t.tag===e&&(n===void 0?!l(s(t.range)).includes(u(t.range)):t.id===n));if(d===void 0)return null;let f=s(d.range),p=l(f);if(p.includes(u(d.range)))return null;let[m]=p,h=m===void 0?M(r.tag,t):``,g=m??T(h).find(e=>e.tag===r.tag)?.id??``,_=t.slice(d.start,d.end),v=f.endTag?.start??f.end;return E(t,[{start:d.start,end:d.end,text:we(_,{kind:`attribute`,name:r.attribute,value:g})},{start:v,end:v,text:h}])},inspect(e,n){let r=it(t(e));if(r===null)return null;let i=ee(r.tag);if(i===null)return null;let a=oe(`component`,r.tag);return He(r,i,c.get(r.tag)??null,re(i),a,e=>{if(n===void 0||e===``)return null;let r=T(n).find(t=>t.id===e);return r===void 0?null:it(t(n.slice(r.start,r.end)))})},inspectDocument(e){let t=de(e).find(e=>e.type===`start`);if(t?.name!==`astl-doc`)return null;let n=w(t,g),i=oe(`document`);if(i.length===0&&n===null)return null;let a=r(b,n===null?{}:{[g]:n}),o=v(D,`inspector.documentStyle`),s=v(D,`inspector.styleTemplate.default`);return{tag:b,id:null,label:v(D,`inspector.document`),icon:null,fields:[Re(a,o,s,i)]}},update:we,validate:e=>i.validate(e),describe(e,t,n){let{id:r}=e.params,o=t!==void 0&&e.namespace!==`astl.engine`&&r===e.at.element&&typeof r==`string`?k(t).get(r):void 0,s=o===void 0?void 0:o.page===null||n?.page===!1?String(o.n):v(D,`issue.onPage`,{n:o.n,page:o.page}),c=s===void 0?e:{...e,params:{...e.params,id:s}},l=v(c.namespace,c.code,c.params);return l===c.code?i.describe(c,a):l},assignIds:e=>A(e,S(e)),outline:le,async preview(e,t){let n=await i.compile(e,{salt:ne});return n.ok?{ok:!0,view:n.view,checker:u(i,n.key,t?.policy),issues:n.issues}:{ok:!1,issues:n.issues}}}}var V=class extends M{static properties={authoring:{attribute:!1},adapter:{attribute:!1}};#e=null;constructor(){super(),this.authoring=null,this.adapter=null}connectedCallback(){super.connectedCallback(),this.#t()}disconnectedCallback(){super.disconnectedCallback(),this.#n()}willUpdate(e){e.has(`adapter`)&&this.#t()}#t(){let e=this.isConnected?this.adapter:null;if((this.#e?.adapter??null)===e||(this.#n(),e===null))return;let t=[e.onChange(()=>this.sourceChanged()),e.onSelectionChange(e=>this.selectionChanged(e)),e.onCursorChange?.(()=>this.cursorChanged())??(()=>{})];this.#e={adapter:e,off:()=>{for(let e of t)e()}}}#n(){this.#e?.off(),this.#e=null}sourceChanged(){this.requestUpdate()}selectionChanged(e){this.requestUpdate()}cursorChanged(){}t(e,t){return this.authoring?.t(`astl.editor`,e,t)??e}get ui(){let e=this.authoring?.locale??`en`;return{lang:e,dir:oe(e)}}},ct=`astl-style-open`,lt=null,ut=null;function dt(e){lt=e}function ft(){return ut??=Promise.all([N(()=>import(`./style-form.7U5zBKeA.js`),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])),N(()=>import(`./style-rules.CoSnMflu.js`),__vite__mapDeps([13,6,9,1,2,3,4,5,7,8,10,11]))]).then(([{AstlStyleForm:e},{AstlStyleRules:t}])=>{let n=lt??customElements;n.get(`astl-style-form`)===void 0&&n.define(`astl-style-form`,e),n.get(`astl-style-rules`)===void 0&&n.define(`astl-style-rules`,t)},e=>{throw ut=null,e}),ut}var pt=null;function mt(){let e=N(()=>import(`./help-form.CWZt_Hz4.js`),__vite__mapDeps([14,1,2,3,4,5,6,7,8,15,11]));return pt??=e.then(({AstlHelpForm:e})=>{let t=lt??customElements;t.get(`astl-help-form`)===void 0&&t.define(`astl-help-form`,e)},e=>{throw pt=null,e}),pt.then(()=>e)}function H(e){let t=[`color-scheme: inherit;`,...[me.scale,me.themes.light,me.themeScale.light].flatMap(Object.keys).map(e=>`--astl-${e}: inherit;`)];return pe(`${e} {\n${t.join(`
`)}\n}`)}var U=[pe(d(`:host`)),m,k`
    :host {
      display: block;
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    :host([hidden]) {
      display: none;
    }
    .kit {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-3);
      min-inline-size: 0;
      padding: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink);
      overflow-wrap: anywhere;
    }
    .title {
      margin: 0;
      font-family: var(--astl-font-display);
      font-size: 1.125rem;
      line-height: 1.3;
    }
    .note {
      margin: 0;
      color: var(--astl-ink-muted);
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: var(--astl-space-2);
      min-block-size: var(--astl-target-min);
      min-inline-size: var(--astl-target-min);
      margin: 0;
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    button:hover:not(:disabled) {
      background: var(--astl-accent-soft);
    }
  `,k`
    button:is(:disabled, [aria-disabled='true']) {
      border-color: var(--astl-line);
      border-style: dashed;
      background: transparent;
      color: var(--astl-ink-muted);
      cursor: not-allowed;
    }
    button.primary {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
      font-weight: 600;
    }
    button.primary:hover:not(:disabled) {
      background: var(--astl-accent);
      text-decoration: underline;
    }
    button.primary:disabled {
      border-color: var(--astl-line);
      background: transparent;
      color: var(--astl-ink-muted);
    }
    input:not([type='checkbox'], [type='radio']),
    select,
    textarea {
      box-sizing: border-box;
      inline-size: 100%;
      min-inline-size: 0;
      min-block-size: var(--astl-target-min);
      margin: 0;
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-2);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-s);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
    }
    input[type='checkbox'],
    input[type='radio'] {
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
      margin: 0;
      accent-color: var(--astl-accent);
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
    .icon {
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }
  `,k`
    @media (forced-colors: active) {
      button.primary {
        border-color: ButtonText;
      }
      button:disabled,
      button.primary:disabled {
        border-color: GrayText;
        color: GrayText;
      }
      button.primary:not(:disabled) {
        forced-color-adjust: none;
      }
    }
  `],W={inline:j`<rect x="2.5" y="6.5" width="15" height="7" rx="1.5"/><path d="M6 10h5"/>`,block:j`<path d="M3.5 5h13M3.5 10h13M3.5 15h8"/>`,picture:j`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M4.5 14l4-4.5 3 3 2-2 2.5 3.5"/><circle cx="13.5" cy="7" r="1.5"/>`,page:j`<path d="M4.5 2.5v4h11v-4M4.5 17.5v-4h11v4M2.5 10h2.5M8.75 10h2.5M15 10h2.5"/>`,columns:j`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M10 3.5v13"/>`},G=new Map([[`list-checks`,j`<path d="M3 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m0 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 6h7m-7 8h7"/><circle cx="5" cy="6" r="1"/>`],[`list-numbers`,j`<path d="M6.5 16V4M3.5 7l3-3 3 3m4 9V4m-3 9l3 3 3-3"/>`],[`kanban`,j`<path d="M3.5 3.5h5v5h-5zm8 0h5v5h-5zm-8 8h5v5h-5zm8 0h5v5h-5z"/>`],[`help-hint`,j`<path d="M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z"/>`],[`help-explanation`,j`<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5m0-7.5v.5"/>`],[`help-feedback`,j`<path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/>`]]),ht=[`hint`,`explanation`,`feedback`],gt=[`components`,`exercises`,`content`,`layouts`],_t=`astl-inserted`,vt=e=>e.normalize(`NFD`).replace(/\p{M}/gu,``).toLocaleLowerCase();function yt(e){for(let t of e.fields??[])if(t.kind===`picture-regions`||t.kind===`picture-points`)return t.src;return null}function bt(e,t,n,r,i){let a=T(t).find(e=>e.tag===n),o=e.descriptor(n)?.manifest;if(a===void 0||o===void 0)return t;let s=e=>o.attributes.some(t=>t.name===e),c=[[r,i.src],[`alt`,s(`alt`)?i.alt:void 0],[`width`,s(`width`)?i.width?.toString():void 0],[`height`,s(`height`)?i.height?.toString():void 0]],l=t.slice(a.start,a.end);for(let[t,n]of c)n!==void 0&&(l=e.update(l,{kind:`attribute`,name:t,value:n}));return t.slice(0,a.start)+l+t.slice(a.end)}var xt=class extends V{static properties={...V.properties,filter:{},groups:{attribute:!1},dialog:{attribute:!1}};constructor(){super(),this.filter=``,this.groups=gt,this.dialog=null}#e=null;updated(e){super.updated(e);let t=this.authoring,n=this.closest(`[popover]`);t!==null&&t!==this.#e&&n?.matches(`:popover-open`)!==!1&&(this.#e=t,t.loadMenuMessages().then(()=>this.requestUpdate()))}#t(){return this.dialog??this.renderRoot.querySelector(`astl-picture-dialog`)}static styles=[U,H(`astl-picture-dialog`),k`
      .group {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .group-title {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .insert {
        inline-size: 100%;
        align-items: flex-start;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .label {
        font-weight: 600;
      }
      .description {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      button:disabled .description {
        color: inherit;
      }
      .icon {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .icon circle {
        fill: currentColor;
        stroke: none;
      }
    `];insert(e,t,n){let{authoring:r,adapter:i}=this;if(r===null||i===null)return null;let a=(t===void 0?r.descriptor(e)?.template:r.templates(e).find(e=>e.id===t)?.template)?.includes(`{{selection}}`)===!0?i.selectedText?.()??``:``,o=r.instantiate(e,i.getSource(),t,a),s=r.descriptor(e),c=s===null?null:yt(s),l=n===void 0||c===null?o:bt(r,o,e,c,n);i.insert(l,a===``?void 0:{replaceSelection:!0});let u=T(l)[0]?.id??void 0,d=t===void 0?r.withCompanion(e,i.getSource(),u):null;return d!==null&&(i.setSource(d),u&&i.select(u)),this.#n(l),l}#n(e){this.dispatchEvent(new CustomEvent(_t,{detail:{html:e},bubbles:!0,composed:!0}))}add(e,t){return this.#r(e,t)}async#r(e,t){let n=this.authoring?.descriptor(e)??null,r=n===null?null:yt(n);if(r===null)return this.insert(e,t);let i=await this.#t()?.ask({caption:!1,altRequired:!0,target:{tag:e,attribute:r}});return i==null?null:this.insert(e,t,i)}async insertPicture(){let e=this.#t();if(e===null||this.adapter===null)return null;let t=await e.ask(),n=this.adapter;if(t===null||n===null)return null;let r=$e(t);return n.insert(r),this.#n(r),r}async insertLayout(e){let t=``;if(e===`picture-text`){let e=await this.#t()?.ask();if(e==null)return null;t=$e(e)}let n=Xe(e,t);return this.adapter?.style?.insertLayout(n)===!0?(this.#n(n),n):null}async addHelp(e){let{authoring:t,adapter:n}=this;if(t===null||n===null)return null;let{addHelp:r}=await mt(),i=r(t,n,e)??``;return this.#n(i),i}insertPageBreak(){let e=this.adapter?.splitPage?.()??null;return e!==null&&this.#n(``),e}#i(e,t,n,r,i,a){let o=vt(this.filter.trim());return o!==``&&!vt(`${n} ${r??``}`).includes(o)?null:O`<li>
      <button
        type="button"
        class="insert"
        part="button"
        data-tag=${i.tag??A}
        data-template=${i.template??A}
        data-content=${i.content??A}
        aria-label=${r===null?A:this.t(`label.text`,{label:n,text:r})}
        ?disabled=${this.adapter===null}
        @click=${a}
      >
        <svg class="icon" part="icon icon-${t}" data-icon=${t} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          ${G.get(t)??W[e]}
        </svg>
        <span class="text">
          <span class="label">${n}</span>
          ${r===null?A:O`<span class="description">${r}</span>`}
        </span>
      </button>
    </li>`}#a(e,t,n){let r=n.filter(e=>e!==null);return r.length===0?A:O`<div class="group" role="group" aria-labelledby=${e}>
      <h3 class="group-title ${this.groups.length===1?`astl-vh`:``}" id=${e} part="group-title">${t}</h3>
      <ul role="list">
        ${r}
      </ul>
    </div>`}render(){let e=this.authoring;if(e===null)return A;let{lang:t,dir:n}=this.ui,r=t=>n=>e.t(t.manifest.messages,n),i=(e,t)=>{let n=t===void 0?t:r(e)(t);return n===t?null:n??null},a=e=>this.groups.includes(e),o=a(`components`)?e.descriptors.map(e=>this.#i(e.manifest.display,e.icon,r(e)(e.label),i(e,e.description),{tag:e.manifest.tag},()=>void this.#r(e.manifest.tag))):[],s=(a(`exercises`)?e.descriptors:[]).flatMap(t=>e.templates(t.manifest.tag).map(e=>{let n=r(t),a=i(t,e.description);return this.#i(t.manifest.display,e.icon??t.icon,n(e.label),a,{tag:t.manifest.tag,template:e.id},()=>void this.#r(t.manifest.tag,e.id))})),c=[];if(a(`content`)&&c.push(this.#i(`picture`,`image`,this.t(`insert.picture`),this.t(`insert.picture.description`),{content:`picture`},()=>{this.insertPicture()})),a(`content`))for(let e of ht)c.push(this.#i(`block`,`help-${e}`,this.t(`insert.${e}`),this.t(`insert.${e}.description`),{content:e},()=>void this.addHelp(e)));a(`content`)&&this.adapter?.splitPage!==void 0&&c.push(this.#i(`page`,`files`,this.t(`insert.pageBreak`),this.t(`insert.pageBreak.description`),{content:`page-break`},()=>{this.insertPageBreak()}));let l=a(`layouts`)&&this.adapter?.style!==void 0?Ke.map(e=>this.#i(`columns`,`columns`,this.t(`insert.layout.${e}`),this.t(`insert.layout.${e}.description`),{content:`layout-${e}`},()=>void this.insertLayout(e))):[],u=[o,s,c,l].every(e=>e.every(e=>e===null));return O`<section class="kit" part="root" lang=${t} dir=${n} aria-labelledby="title">
        <h2 class="title" id="title" part="title">${this.t(`insert.title`)}</h2>
        ${this.#a(`group-components`,this.t(`insert.components`),o)}
        ${this.#a(`group-exercises`,this.t(`insert.exercises`),s)}
        ${this.#a(`group-content`,this.t(`insert.content`),c)}
        ${this.#a(`group-layouts`,this.t(`insert.layouts`),l)}
        ${u?O`<p class="note" part="no-match">${this.t(`insert.noMatch`,{query:this.filter.trim()})}</p>`:A}
      </section>
      ${this.dialog===null?O`<astl-picture-dialog .authoring=${e}></astl-picture-dialog>`:A}`}},St={error:j`<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 7l6 6m0-6l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,warning:j`<path d="M10 2.8l7.6 13.4H2.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14" r="1.1" fill="currentColor"/>`};function Ct(e){return[...e].sort((e,t)=>Number(e.severity!==`error`)-Number(t.severity!==`error`))}function wt(e){return e.at.element??e.at.page}var Tt=k`
  .issue > button,
  .issue > .static {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--astl-space-1) var(--astl-space-2);
    inline-size: 100%;
    min-block-size: var(--astl-target-min);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-inline-start-width: var(--astl-space-1);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    text-align: start;
  }
  .issue[data-severity='error'] > * {
    border-inline-start-color: var(--astl-danger);
  }
  .issue[data-severity='warning'] > * {
    border-inline-start-color: var(--astl-warning);
  }
  .severity {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    font-weight: 700;
  }
  .issue[data-severity='error'] .severity {
    color: var(--astl-danger);
  }
  .issue[data-severity='warning'] .severity {
    color: var(--astl-warning);
  }
  .message {
    flex: 1 1 12rem;
    min-inline-size: 0;
  }
`;function Et(e,t,n,r){let i=wt(e),a=t.t(D,`severity.${e.severity}`),o=t.describe(e,r),s=O`<span class="severity"
      ><svg class="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${St[e.severity]}</svg
      >${a}<span class="astl-vh">:</span></span
    >
    <span class="message">${o}</span>`;return O`<li class="issue" data-code=${e.code} data-severity=${e.severity}>
    ${i===null||n===null?O`<div class="static">${s}</div>`:O`<button type="button" data-target=${i} aria-label=${t.t(D,`label.text`,{label:a,text:o})} @click=${()=>n.select(i)}>${s}</button>`}
  </li>`}function Dt(e,t,n,r){return e.length===0?A:O`<ul class="issues" role="list">
    ${Ct(e).map(e=>Et(e,t,n,r))}
  </ul>`}var Ot={moveUp:j`<path d="M10 16V4M5 9l5-5 5 5"/>`,moveDown:j`<path d="M10 4v12M5 11l5 5 5-5"/>`,delete:j`<path d="M4 6h12M8 6V4h4v2M6 6l.8 10h6.4L14 6M9 9v4M11 9v4"/>`},kt=e=>e.kind===`attribute`&&e.control!==`checkbox`&&(e.control!==`text`||e.accept===null),K=e=>e.target.value,At=e=>e.target.checked,jt=class extends V{static styles=[U,H(`astl-picture-field, astl-style-form, astl-help-form`),k`
      .style {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding-block-start: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
      }
      .style-title {
        margin: 0;
        font-size: 1rem;
      }
      .style-targets {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-1);
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(var(--astl-inspector-columns, 1), minmax(0, 1fr));
        gap: var(--astl-space-3);
      }
      .fields > * {
        grid-column: 1 / -1;
      }
      .fields > .short {
        grid-column: auto;
      }
      .field,
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      label:not(.check),
      legend {
        padding: 0;
        font-weight: 600;
      }
      fieldset > ul,
      fieldset > .check:first-of-type {
        margin-block-start: var(--astl-space-1);
      }
      .check {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        cursor: pointer;
      }
    `,k`
      .pick {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin-block-start: var(--astl-space-1);
      }
      .pick label {
        font-weight: 400;
      }
      .item {
        display: flex;
        gap: var(--astl-space-2);
        align-items: center;
      }
      .item :is(input, textarea) {
        flex: 1 1 auto;
      }
      .item:has(textarea) {
        align-items: flex-start;
      }
      .item button {
        flex: none;
      }
      fieldset > button {
        align-self: flex-start;
      }
    `,k`
      .choice > legend {
        font-weight: 400;
      }
      .choice > .values {
        display: flex;
        flex-wrap: wrap;
        column-gap: var(--astl-space-4);
      }
      .help {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
    `,k`
      .row {
        margin-block-start: var(--astl-space-2);
        padding: var(--astl-space-2) var(--astl-space-3) var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .row > legend {
        padding-inline: var(--astl-space-1);
        font-weight: 400;
      }
      .cells {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: var(--astl-space-2);
      }
      .cell {
        flex: 1 1 5rem;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        font-weight: 400;
      }
      .cell > input,
      .cell > select {
        inline-size: 100%;
      }
    `,k`
      .head,
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-2);
      }
      .title {
        flex: 0 1 auto;
        min-inline-size: 0;
      }
      .actions {
        margin-inline-start: auto;
      }
      .glyph {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .glyph circle {
        fill: currentColor;
        stroke: none;
      }
      .id {
        padding-inline: var(--astl-space-2);
        border-radius: var(--astl-radius-s);
        background: var(--astl-accent-soft);
        color: var(--astl-ink);
        font-family: var(--astl-font-mono);
        font-size: var(--astl-size-small);
      }
      .delete {
        color: var(--astl-danger);
      }
      .issue {
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-2);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border-radius: var(--astl-radius-s);
        background: var(--astl-danger-soft);
        color: var(--astl-ink);
      }
      .issue .icon {
        color: var(--astl-danger);
      }
      .issue[data-severity='warning'] {
        background: var(--astl-warning-soft);
      }
      .issue[data-severity='warning'] .icon {
        color: var(--astl-warning);
      }
      @media (forced-colors: active) {
        .issue {
          border: var(--astl-outline-width) solid CanvasText;
        }
      }
    `,k`
      textarea {
        field-sizing: content;
        min-block-size: 5lh;
        resize: vertical;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .upload p {
        margin-block: var(--astl-space-1) 0;
      }
      .error {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
    `];#e=null;#t=!1;#n=null;#r=null;#i=null;#a=null;get model(){return this.#n}#o(e,t){let{authoring:n,adapter:r}=this;if(n===null||r===null)return;if(t===void 0&&this.#t){let t=r.getSource(),i=n.update(t,e);i!==t&&r.setSource(i);return}let i=t===void 0?this.#e:t;if(i===null)return;let a=r.getElement(i);if(a===null)return;let o=n.update(a,e);o!==a&&r.replaceElement(i,o)}updated(){let e=this.#r;if(e===null)return;this.#r=null;let t=e.item===`add`?`[data-add]`:`[data-item="${e.item}"]`;this.renderRoot.querySelector(`[data-field="${e.field}"]${t}`)?.focus()}#s(e){return kt(e)?`field short`:`field`}#c(e,t){return e.help===null?A:O`<p class="help" id="help-${t}">${e.help}</p>`}#l(e,t){return e.help===null?void 0:`help-${t}`}#u(e,t){return O`<div class=${this.#s(e)} part="field">
      <label for="field-${t}" part="label">${e.label}</label>
      <input
        id="field-${t}"
        type="text"
        dir="auto"
        autocomplete="off"
        data-name=${e.name}
        .value=${p(e.value)}
        ?required=${e.required}
        aria-describedby=${o(this.#l(e,t))}
        @input=${t=>{let n=K(t);this.#o({kind:`attribute`,name:e.name,value:n===``&&!e.required?null:n})}}
      />
      ${this.#c(e,t)}
      ${e.accept===null||this.authoring?.uploadAsset==null?A:this.#d(e,e.accept)}
    </div>`}#d(e,t){let n=this.#i,r=n?.element===this.#e&&n.name===e.name?n:null,i=r===null?``:r.text??this.t(r.key);return O`<div class="upload">
      <button
        type="button"
        aria-label=${this.t(`inspector.uploadItem`,{label:e.label})}
        @click=${e=>e.currentTarget.nextElementSibling.click()}
      >
        ${this.t(`inspector.upload`)}
      </button>
      <input type="file" accept=${t} hidden data-name=${e.name} @change=${t=>{let n=t.target,r=n.files?.[0];n.value=``,r!==void 0&&this.#f(e,r)}} />
      <div role="status">${r!==null&&!r.error?O`<p class="help">${i}</p>`:A}</div>
      <div role="alert">${r?.error?O`<p class="error">${i}</p>`:A}</div>
    </div>`}async#f(e,t){let n=this.authoring,r=n?.uploadAsset??null;if(n===null||r===null)return;let i=this.#e,a=this.#n?.tag??``;this.#a?.abort();let o=new AbortController;this.#a=o;let s=(t,n=!1,r)=>{this.#i={element:i,name:e.name,key:t,error:n,text:r},this.requestUpdate()};s(`inspector.uploading`);try{let c=await r(t,{signal:o.signal});if(o.signal.aborted)return;let l=typeof c?.src==`string`?c.src.trim():``;if(l===``||!n.urlPolicy(l,{tag:a,attribute:e.name})){s(`inspector.uploadBlocked`,!0);return}this.#o({kind:`attribute`,name:e.name,value:l},i),s(`inspector.uploaded`)}catch(e){o.signal.aborted||s(`inspector.uploadFailed`,!0,R(e))}}#p(e,t){return O`<div class=${this.#s(e)} part="field">
      <label for="field-${t}" part="label">${e.label}</label>
      <input
        id="field-${t}"
        type="number"
        data-name=${e.name}
        min=${o(e.min??void 0)}
        max=${o(e.max??void 0)}
        step=${e.step}
        .value=${p(e.value)}
        ?required=${e.required}
        aria-describedby=${o(this.#l(e,t))}
        @change=${t=>{let n=K(t);this.#o({kind:`attribute`,name:e.name,value:n===``?null:n})}}
      />
      ${this.#c(e,t)}
    </div>`}#m(e,t){return O`<div class="field" part="field">
      <label class="check" part="label">
        <input
          type="checkbox"
          data-name=${e.name}
          .checked=${p(e.checked)}
          aria-describedby=${o(this.#l(e,t))}
          @change=${t=>this.#o({kind:`attribute`,name:e.name,value:At(t)})}
        />
        <span>${e.label}</span>
      </label>
      ${this.#c(e,t)}
    </div>`}#h(e,t){return O`<div class=${this.#s(e)} part="field">
      <label for="field-${t}" part="label">${e.label}</label>
      <select
        id="field-${t}"
        data-name=${e.name}
        aria-describedby=${o(this.#l(e,t))}
        @change=${t=>{let n=K(t);this.#o({kind:`attribute`,name:e.name,value:n===``?null:n})}}
      >
        ${e.options.map(t=>O`<option value=${t.value} .selected=${p(t.value===e.value)}>${t.label}</option>`)}
      </select>
      ${this.#c(e,t)}
    </div>`}#g(e,t){let n=e.values,r=t=>this.#o({kind:`text-list`,tag:e.tag,values:t}),i=()=>{this.#r={field:t,item:n.length},r([...n,``])},a=e=>{let i=n.filter((t,n)=>n!==e);this.#r={field:t,item:i.length===0?`add`:Math.min(e,i.length-1)},r(i)},s=e.max!==null&&n.length>=e.max;return O`<fieldset data-tag=${e.tag} part="field">
      <legend part="label">${e.label}</legend>
      ${this.#c(e,t)}
      ${n.length===0?A:O`<ul role="list">
            ${n.map((i,s)=>{let c=this.t(`inspector.item`,{label:e.label,n:s+1}),l=o(this.#l(e,t)),u=e=>r(n.map((t,n)=>n===s?K(e):t));return O`<li class="item">
                  ${e.multiline?O`<textarea dir="auto" data-field=${t} data-item=${s} aria-label=${c}
                          aria-describedby=${l} .value=${p(i)} @input=${u}></textarea>`:O`<input type="text" dir="auto" autocomplete="off" data-field=${t} data-item=${s}
                          aria-label=${c} aria-describedby=${l} .value=${p(i)} @input=${u} />`}
                  <button
                    type="button"
                    aria-label=${this.t(`inspector.removeItem`,{label:e.label,n:s+1})}
                    @click=${()=>a(s)}
                  >
                    ${this.t(`inspector.remove`)}
                  </button>
                </li>`})}
          </ul>`}
      <button type="button" data-field=${t} data-add ?disabled=${s} @click=${i}>${this.t(`inspector.add`)}</button>
    </fieldset>`}#_(e,t){return O`<fieldset data-tag=${e.tag} part="field" aria-describedby=${o(this.#l(e,t))}>
      <legend part="label">${e.label}</legend>
      ${this.#c(e,t)}
      ${e.children.map(t=>O`<label class="check">
          <input
            type="checkbox"
            data-index=${t.index}
            .checked=${p(t.checked)}
            @change=${n=>this.#o({kind:`child-flag`,tag:e.tag,attribute:e.attribute,index:t.index,value:At(n)})}
          />
          <span dir="auto">${t.label}</span>
        </label>`)}
    </fieldset>`}#v(e,t){return O`<fieldset data-tag=${e.tag} part="field" aria-describedby=${o(this.#l(e,t))}>
      <legend part="label">${e.label}</legend>
      ${this.#c(e,t)}
      ${e.children.map(n=>O`<div class="pick">
          <label for="field-${t}-${n.index}" dir="auto">${n.label}</label>
          <input
            id="field-${t}-${n.index}"
            type="text"
            dir="auto"
            autocomplete="off"
            data-index=${n.index}
            .value=${p(n.value)}
            @input=${t=>this.#o({kind:`child-attributes`,tag:e.tag,index:n.index,attributes:{[e.attribute]:K(t)||null}})}
          />
        </div>`)}
    </fieldset>`}#y(e,t){let n=(t,n)=>this.#o({kind:`child-choice`,tag:e.tag,attribute:e.attribute,index:t,value:n});return O`<fieldset data-tag=${e.tag} part="field" aria-describedby=${o(this.#l(e,t))}>
      <legend part="label">${e.label}</legend>
      ${this.#c(e,t)}
      ${e.children.map(r=>e.control===`radios`?O`<fieldset class="choice" data-index=${r.index}>
              <legend dir="auto">${r.label}</legend>
              <div class="values">
                ${r.options.map(e=>O`<label class="check">
                    <input
                      type="radio"
                      name="choice-${t}-${r.index}"
                      value=${e.value}
                      .checked=${p(r.value===e.value)}
                      @change=${()=>n(r.index,e.value)}
                    />
                    <span>${e.label}</span>
                  </label>`)}
              </div>
            </fieldset>`:O`<div class="pick">
              <label for="field-${t}-${r.index}" dir="auto">${r.label}</label>
              <select
                id="field-${t}-${r.index}"
                data-index=${r.index}
                @change=${e=>n(r.index,K(e)||null)}
              >
                ${r.options.map(e=>O`<option value=${e.value} .selected=${p(e.value===r.value)}>${e.label}</option>`)}
              </select>
            </div>`)}
    </fieldset>`}#b(e,t){let{tag:n,rows:r,columns:i}=e,a=(e,t,r,i)=>this.#o({kind:`child-attributes`,tag:n,index:e,attributes:{[t]:r||(i?``:null)}}),s=()=>{this.#r={field:t,item:r.length},this.#o({kind:`child-add`,tag:n,attributes:e.added})},c=e=>{this.#r={field:t,item:r.length>1?Math.min(e,r.length-2):`add`},this.#o({kind:`child-remove`,tag:n,index:e})},l=(e,n,r)=>{let i=n.values[r]??``,s=t=>a(n.index,e.attribute,K(t),e.required),c=r===0?{field:t,item:n.index}:null;if(e.control===`select`){let t=e.options.some(e=>e.value===i)?e.options:[...e.options,{value:i,label:i||this.t(`inspector.unset`)}];return O`<select data-field=${o(c?.field)} data-item=${o(c?.item)} data-name=${e.attribute} @change=${s}>
          ${t.map(e=>O`<option value=${e.value} .selected=${p(e.value===i)}>${e.label}</option>`)}
        </select>`}return O`<input
        type=${e.control}
        dir=${e.control===`text`?`auto`:A}
        autocomplete="off"
        data-field=${o(c?.field)}
        data-item=${o(c?.item)}
        data-name=${e.attribute}
        min=${o(e.min??void 0)}
        max=${o(e.max??void 0)}
        step=${o(e.control===`number`?e.step:void 0)}
        .value=${p(i)}
        @input=${e.control===`text`?s:A}
        @change=${e.control===`number`?s:A}
      />`};return O`<fieldset data-tag=${n} part="field" aria-describedby=${o(this.#l(e,t))}>
      <legend part="label">${e.label}</legend>
      ${this.#c(e,t)}
      ${r.map(t=>O`<fieldset class="row" data-index=${t.index}>
          <legend dir="auto">${t.label}</legend>
          <div class="cells">
            ${i.map((e,n)=>O`<label class="cell"><span>${e.label}</span>${l(e,t,n)}</label>`)}
            <button
              type="button"
              aria-label=${this.t(`inspector.removeItem`,{label:e.label,n:t.index+1})}
              ?disabled=${r.length<=e.min}
              @click=${()=>c(t.index)}
            >
              ${this.t(`inspector.remove`)}
            </button>
          </div>
        </fieldset>`)}
      <button type="button" data-field=${t} data-add ?disabled=${e.max!==null&&r.length>=e.max} @click=${s}>
        ${this.t(`inspector.add`)}
      </button>
    </fieldset>`}#x(e,t){switch(e.kind){case`picture-regions`:case`picture-points`:return O`<astl-picture-field
          .field=${e}
          .authoring=${this.authoring}
          .element=${this.#e}
          @astl-field-change=${e=>this.#o(e.detail.change,e.detail.element)}
        ></astl-picture-field>`;case`text-list`:return this.#g(e,t);case`child-flag`:return this.#_(e,t);case`child-text`:return this.#v(e,t);case`child-choice`:return this.#y(e,t);case`child-table`:return this.#b(e,t);case`attribute`:switch(e.control){case`text`:return this.#u(e,t);case`number`:return this.#p(e,t);case`checkbox`:return this.#m(e,t);case`select`:return this.#h(e,t)}}}#S(e){let{authoring:t,adapter:n}=this,r=n?.getCursor?.()??null;if(t===null||n===null||r===null||t.descriptor(e)?.manifest.display!==`block`)return A;let i=t.outline(n.getSource()).pages.find(e=>e.id===r.page),a=(e,t,n)=>O`<button type="button" class=${e} data-action=${e} aria-label=${this.t(`inspector.${e}`)}
        title=${this.t(`inspector.${e}`)} aria-disabled=${t?`true`:A}
        @click=${()=>{t||n()}}><svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${Ot[e]}</svg></button>`,o=e=>()=>n.moveBlock?.(r,e);return O`<div class="actions" part="actions">
      ${n.moveBlock===void 0?A:a(`moveUp`,r.index===0,o(`up`))}
      ${n.moveBlock===void 0?A:a(`moveDown`,r.index>=(i?.blocks.length??0)-1,o(`down`))}
      ${n.removeBlock===void 0?A:a(`delete`,!1,()=>{n.removeBlock?.(r),n.focus?.()})}
    </div>`}#C(e){let{authoring:t,adapter:n}=this;if(t===null||n===null||e.id===null)return A;let r=n.getSource(),i=Ct(t.validate(r).issues.filter(t=>t.at.element===e.id));return i.length===0?A:O`<ul class="issues" role="list">
      ${i.map(e=>O`<li class="issue" part="issue" data-code=${e.code} data-severity=${e.severity}>
          <svg class="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${St[e.severity]}</svg>
          <span class="astl-vh">${this.t(`severity.${e.severity}`)}: </span>
          <span>${t.describe(e,r,{page:!1})}</span>
        </li>`)}
    </ul>`}#w(e){let t=this.authoring?.descriptor(e.tag)?.manifest.display,n=G.get(e.icon??``)??W[t===`inline`?`inline`:`block`];return O`<div class="head" part="head header">
      <svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${n}</svg>
      <h2 class="title" id="title" part="title" data-id=${e.id??A}>${e.label}</h2>
      ${e.id===null?A:O`<code class="id" part="id">${e.id}</code>`}
      ${this.#S(e.tag)}
    </div>`}#T=``;#E=null;cursorChanged(){let e=this.adapter?.style?.state().targets??[],t=e.map(e=>e.kind).join(` `);if(t===this.#T)return;this.#T=t;let n=e[0]?.kind;this.#E=n===`picture`?n:null,this.#E!==null&&this.#D(this.#E),this.requestUpdate()}async#D(e){await ft(),this.#E=e,this.requestUpdate()}#O(e){if(this.#E===e){this.#E=null,this.requestUpdate();return}let t=new CustomEvent(ct,{detail:{target:e},bubbles:!0,composed:!0,cancelable:!0});this.dispatchEvent(t)&&this.#D(e)}#k(){let e=this.adapter?.style?.state().targets??[];if(e.length===0)return A;let t=e.some(e=>e.kind===this.#E)?this.#E:null;return O`<div class="style" part="style">
      <h3 class="style-title">${this.t(`inspector.style`)}</h3>
      <div class="style-targets">
        ${e.map(e=>O`<button
            type="button"
            data-style-target=${e.kind}
            aria-expanded=${String(t===e.kind)}
            @click=${()=>this.#O(e.kind)}
          >
            ${this.t(`style.target.${e.kind}`)}
          </button>`)}
      </div>
      ${t===null?A:O`<astl-style-form .authoring=${this.authoring} .adapter=${this.adapter} .target=${t}></astl-style-form>`}
    </div>`}render(){let{authoring:e,adapter:t}=this;if(e===null)return A;let n=t?.getSelection()??null,r=n===null||t===null?null:t.getElement(n.id),i=r===null?null:e.inspect(r,t?.getSource()),a=n===null&&t!==null?e.inspectDocument(t.getSource()):null;this.#e=i===null?null:n?.id??null,this.#t=i===null&&a!==null,this.#n=i??a;let{lang:o,dir:s}=this.ui,c;if(i===null){let e=r!==null&&n!==null?this.t(`inspector.unsupported`,{tag:n.tag}):this.t(`inspector.empty`);c=O`<h2 class="title" id="title" part="title">${this.t(`inspector.title`)}</h2>
        <p class="note">${e}</p>
        ${a===null?A:O`<div class="fields" data-tag=${a.tag}>${a.fields.map((e,t)=>this.#x(e,t))}</div>`}`}else{let n=e.descriptor(i.tag)?.manifest;n?.graded===!0&&mt().catch(()=>{}),c=O`${this.#w(i)}${this.#C(i)}
        <div class="fields" data-tag=${i.tag}>${i.fields.map((e,t)=>this.#x(e,t))}</div>
        ${n?.graded===!0?O`<astl-help-form .authoring=${e} .adapter=${t} .element=${this.#e}
                ?inline=${n.display===`inline`}></astl-help-form>`:A}`}return O`<section class="kit" part="root" lang=${o} dir=${s} aria-labelledby="title">${c}${this.#k()}</section>`}},Mt=class extends V{static styles=[U,Tt];#e=null;#t=``;#n;get issues(){return this.#e}validate(){clearTimeout(this.#n),this.#n=void 0,this.#r(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this.hasUpdated&&this.validate()}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.#n),this.#n=void 0}willUpdate(e){super.willUpdate(e),(e.has(`authoring`)||e.has(`adapter`))&&this.#r()}#r(){let{authoring:e,adapter:t}=this;this.#t=t?.getSource()??``,this.#e=e===null||t===null?null:e.validate(this.#t).issues}sourceChanged(){clearTimeout(this.#n),this.#n=setTimeout(()=>this.validate(),300)}selectionChanged(){}render(){let{authoring:e,adapter:t}=this;if(e===null)return A;let n=t===null?null:this.#e,{lang:r,dir:i}=this.ui,a=``;if(n!==null&&n.length===0)a=this.t(`issues.none`);else if(n!==null){let e=n.filter(e=>e.severity===`error`).length;a=this.t(`issues.summary`,{errors:this.t(`issues.errors`,{count:e}),warnings:this.t(`issues.warnings`,{count:n.length-e})})}return O`<section class="kit" part="root" lang=${r} dir=${i} aria-labelledby="title">
      <h2 class="title" id="title" part="title">${this.t(`issues.title`)}</h2>
      <p class="note summary" role="status" ?hidden=${n===null}>${a}</p>
      ${n===null?A:Dt(n,e,t,this.#t)}
    </section>`}},Nt=class extends V{static styles=[U,k`
      dialog {
        box-sizing: border-box;
        inline-size: min(32rem, calc(100vw - 2 * var(--astl-space-4)));
        max-block-size: calc(100dvh - 2 * var(--astl-space-4));
        padding: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface);
        color: var(--astl-ink);
      }
      dialog::backdrop {
        background: color-mix(in srgb, var(--astl-ink) 40%, transparent);
      }
      form {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      label {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        font-weight: 600;
      }
      label input {
        font-weight: 400;
      }
      label.check {
        flex-direction: row;
        align-items: center;
        min-block-size: var(--astl-target-min);
        font-weight: 400;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .sources {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .upload :is(.note, .error),
      .messages :is(.note, .error) {
        margin-block-start: var(--astl-space-2);
      }
      .preview {
        display: block;
        max-inline-size: 100%;
        max-block-size: 10rem;
        object-fit: contain;
        align-self: flex-start;
        border: var(--astl-outline-width) solid var(--astl-line);
      }
      .error {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--astl-space-2);
      }
    `];#e=null;#t=!1;#n=!0;#r=!1;#i={tag:`img`,attribute:`src`};#a=``;#o=``;#s=!1;#c=``;#l;#u;#d=null;#f=null;#p=!1;#m=!1;#h=0;#g=null;#_=``;#v;async ask(e={}){this.#b(null);let t=e.current;this.#t=t!==void 0,this.#n=e.caption??!this.#t,this.#r=e.altRequired??!1,this.#i=e.target??{tag:`img`,attribute:`src`},this.#a=t?.src??``,this.#o=t?.alt??``,this.#s=!this.#r&&(e.decorative??t?.alt===``),this.#c=t?.caption??``,this.#l=t?.width,this.#u=t?.height,this.#_=this.#a,this.#d=null,this.#f=null,this.#x(),this.requestUpdate(),await this.updateComplete;let n=new Promise(e=>{this.#e=e});return this.#y()?.showModal(),e.file!==void 0&&this.#w(e.file),n}disconnectedCallback(){super.disconnectedCallback(),this.#b(null)}#y(){return this.renderRoot.querySelector(`dialog`)}#b(e){let t=this.#e;this.#e=null,clearTimeout(this.#v),this.#x();let n=this.#y();n?.open&&n.close(),t?.(e)}#x(){this.#g?.abort(),this.#g=null,this.#h++,this.#p=!1,this.#m=!1}#S(e){let t=this.authoring?.urlPolicy;return e.trim()!==``&&t!==void 0&&t(e,this.#i)}#C(e){let t=typeof e?.src==`string`?e.src.trim():``;return this.#S(t)?(this.#a=t,this.#_=t,this.#l=z(e.width),this.#u=z(e.height),!0):!1}async#w(e){let t=this.authoring?.uploadAsset??null;if(t===null)return;this.#x();let n=this.#h,r=new AbortController;this.#g=r,this.#p=!0,this.#f={key:`picture.uploading`,error:!1},this.requestUpdate();let i;try{let a=await t(e,{signal:r.signal});if(n!==this.#h)return;i=this.#C(a)?{key:`picture.uploaded`,error:!1}:{key:`picture.uploadBlocked`,error:!0}}catch(e){if(n!==this.#h)return;i={key:`picture.uploadFailed`,error:!0,text:R(e)}}this.#g=null,this.#p=!1,this.#f=i,this.requestUpdate()}async#T(){let e=this.authoring?.pickPicture??null,t=this.#y();if(e===null||t===null||!t.open)return;this.#x();let n=this.#h,r=new AbortController;this.#g=r,this.#m=!0,this.#f=null,t.close();let i=null,a=!1;try{let t=await e({signal:r.signal});if(n!==this.#h)return;t!=null&&(a=this.#C(t),i=a?{key:`picture.picked`,error:!1}:{key:`picture.pickBlocked`,error:!0})}catch(e){if(n!==this.#h)return;i={key:`picture.pickFailed`,error:!0,text:R(e)}}if(this.#g=null,this.requestUpdate(),await this.updateComplete,n!==this.#h)return;let o=this.#y();if(o===null){this.#b(null);return}this.#m=!1,o.showModal();let s=a?this.#s?`button[type="submit"]`:`#alt`:`[data-library]`;this.renderRoot.querySelector(s)?.focus(),this.#f=i,this.requestUpdate()}#E(e){let t=e===null?``:e.text??this.t(e.key);return O`<div role="status">${e!==null&&!e.error?O`<p class="note">${t}</p>`:A}</div>
      <div role="alert">${e?.error?O`<p class="error">${t}</p>`:A}</div>`}#D(e){if(e.preventDefault(),this.#p)return;let t=this.#a.trim(),n=this.#o.trim();if(t===``)this.#d={key:`picture.srcMissing`,error:!0};else if(!this.#S(t))this.#d={key:`picture.srcBlocked`,error:!0};else if(!this.#s&&n===``)this.#d={key:this.#r?`picture.altRequired`:`picture.altMissing`,error:!0};else{let e=this.#n?this.#c.trim():``;this.#b({src:t,alt:this.#s?``:n,...this.#l===void 0?{}:{width:this.#l},...this.#u===void 0?{}:{height:this.#u},...e===``?{}:{caption:e}});return}this.requestUpdate()}render(){if(this.authoring===null)return A;let{lang:e,dir:t}=this.ui,n=this.authoring.uploadAsset!==null,r=this.authoring.pickPicture!==null,i=this.#d;return O`<dialog
      part="dialog"
      lang=${e}
      dir=${t}
      aria-labelledby="picture-title"
      @close=${()=>{!this.#m&&!this.#y()?.open&&this.#b(null)}}
    >
      <form @submit=${e=>this.#D(e)} novalidate>
        <h2 class="title" id="picture-title">${this.t(this.#t?`picture.editTitle`:`picture.title`)}</h2>
        ${n||r?O`<div class="upload">
                <div class="sources">
                  ${n?O`<button
                          type="button"
                          part="button"
                          ?disabled=${this.#p}
                          @click=${()=>this.renderRoot.querySelector(`input[type="file"]`)?.click()}
                        >
                          ${this.t(`picture.file`)}
                        </button>`:A}
                  ${r?O`<button type="button" part="button" data-library @click=${()=>void this.#T()}>
                          ${this.t(`picture.library`)}
                        </button>`:A}
                </div>
                ${n?O`<input
                        type="file"
                        accept="image/*"
                        hidden
                        @change=${e=>{let t=e.target,n=t.files?.[0];t.value=``,n!==void 0&&this.#w(n)}}
                      />`:A}
                ${this.#E(this.#f)}
              </div>`:O`<p class="note">${this.t(`picture.urlOnly`)}</p>`}
        <label>
          ${this.t(`picture.src`)}
          <input
            type="url"
            inputmode="url"
            autocomplete="off"
            .value=${p(this.#a)}
            @input=${e=>{this.#a=e.target.value,this.#l=void 0,this.#u=void 0,clearTimeout(this.#v),this.#v=setTimeout(()=>{this.#_=this.#a.trim(),this.requestUpdate()},600)}}
          />
        </label>
        ${this.#S(this.#_)?O`<img class="preview" src=${this.#_} alt="" referrerpolicy="no-referrer" />`:A}
        <label>
          ${this.t(`picture.alt`)}
          <input
            type="text"
            id="alt"
            aria-describedby="alt-help"
            .value=${p(this.#o)}
            ?disabled=${this.#s}
            @input=${e=>{this.#o=e.target.value}}
          />
        </label>
        <p class="note" id="alt-help">${this.t(`picture.altHelp`)}</p>
        ${this.#r?A:O`<label class="check">
                <input
                  type="checkbox"
                  .checked=${this.#s}
                  @change=${e=>{this.#s=e.target.checked,this.requestUpdate()}}
                />
                ${this.t(`picture.decorative`)}
              </label>`}
        ${this.#n?O`<label>
                ${this.t(`picture.caption`)}
                <input
                  type="text"
                  .value=${p(this.#c)}
                  @input=${e=>{this.#c=e.target.value}}
                />
              </label>`:A}
        <div class="messages">${this.#E(i)}</div>
        <div class="actions">
          <button type="button" part="button" @click=${()=>this.#b(null)}>${this.t(`picture.cancel`)}</button>
          <button type="submit" class="primary" part="button" ?disabled=${this.#p}>
            ${this.t(this.#t?`picture.save`:`picture.insert`)}
          </button>
        </div>
      </form>
    </dialog>`}},Pt=`astl-field-change`,q=e=>Math.round(Math.min(100,Math.max(0,e))*10)/10,J=e=>String(q(e)),Y=64,Ft=e=>`c${e%he.length+1}`;function It(e,t){let n=Lt(e),r=(n.left+n.right)/2,i=(n.top+n.bottom)/2,a=Math.max(1,n.right-n.left),o=Math.max(1,n.bottom-n.top),s={x:null,y:null,width:null,height:null,r:null,points:null};if(t===`circle`)return{...s,shape:t,x:J(r),y:J(i),r:J(a/2)};if(t===`polygon`){let e=[[n.left,n.top],[n.right,n.top],[n.right,n.bottom],[n.left,n.bottom]];return{...s,shape:t,points:e.map(([e=0,t=0])=>`${J(e)},${J(t)}`).join(` `)}}return{...s,shape:t,x:J(r-a/2),y:J(i-o/2),width:J(a),height:J(o)}}function Lt(e){if(e.shape===`circle`)return{left:e.x-e.r,top:e.y-e.r,right:e.x+e.r,bottom:e.y+e.r};if(e.shape===`polygon`&&e.points.length>0){let t={left:100,top:100,right:0,bottom:0};for(let[n,r]of e.points)t.left=Math.min(t.left,n),t.top=Math.min(t.top,r),t.right=Math.max(t.right,n),t.bottom=Math.max(t.bottom,r);return t}return{left:e.x,top:e.y,right:e.x+e.width,bottom:e.y+e.height}}function Rt(e){let t=Lt(e);return[(t.left+t.right)/2,(t.top+t.bottom)/2]}var zt=class extends M{static properties={field:{attribute:!1},authoring:{attribute:!1},element:{attribute:!1}};static styles=[U,k`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        min-inline-size: 0;
        margin: 0;
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      legend {
        padding-inline: var(--astl-space-1);
        font-weight: 600;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
      }
      .canvas {
        position: relative;
        inline-size: 100%;
        touch-action: none;
        cursor: crosshair;
        user-select: none;
        border: var(--astl-outline-width) solid var(--astl-line);
        background: var(--astl-surface-raised);
      }
      .canvas img {
        display: block;
        inline-size: 100%;
        block-size: auto;
      }
      .canvas .blank {
        aspect-ratio: 4 / 3;
      }
      .canvas svg {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
      }
      .shape {
        fill: var(--soft);
        fill-opacity: 0.4;
        stroke: var(--line);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
      }
      .shape.unflagged {
        fill-opacity: 0.15;
        stroke-dasharray: 6 4;
      }
      .draft {
        fill: none;
        stroke: var(--astl-ink);
        stroke-width: 2;
        stroke-dasharray: 4 3;
        vector-effect: non-scaling-stroke;
      }
      .badge {
        position: absolute;
        inset-inline-start: var(--x);
        inset-block-start: var(--y);
        transform: translate(-50%, -50%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--line);
        border-radius: 999px;
        background: var(--astl-surface);
        color: var(--astl-ink);
        font-size: var(--astl-size-small);
        font-weight: 700;
        pointer-events: none;
      }
      .pin {
        border-width: calc(2 * var(--astl-outline-width));
      }
      .swatch {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        margin-inline-end: var(--astl-space-2);
        border: calc(2 * var(--astl-outline-width)) solid var(--line);
        border-radius: 999px;
        background: var(--soft);
        font-weight: 700;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .numbers {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
        gap: var(--astl-space-2);
      }
      .numbers label {
        justify-content: flex-end;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .upload :is(.note, .error) {
        margin-block-start: var(--astl-space-2);
      }
      .sources {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .error {
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .vertex {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: var(--astl-space-2);
      }
      .vertex label {
        flex: 1 1 6rem;
      }
      .c1 { --line: var(--astl-palette-1); --soft: var(--astl-palette-1-soft); }
      .c2 { --line: var(--astl-palette-2); --soft: var(--astl-palette-2-soft); }
      .c3 { --line: var(--astl-palette-3); --soft: var(--astl-palette-3-soft); }
      .c4 { --line: var(--astl-palette-4); --soft: var(--astl-palette-4-soft); }
      .c5 { --line: var(--astl-palette-5); --soft: var(--astl-palette-5-soft); }
      .c6 { --line: var(--astl-palette-6); --soft: var(--astl-palette-6-soft); }
      .c7 { --line: var(--astl-palette-7); --soft: var(--astl-palette-7-soft); }
      .c8 { --line: var(--astl-palette-8); --soft: var(--astl-palette-8-soft); }
      @media (forced-colors: active) {
        .shape {
          fill: none;
          stroke: CanvasText;
        }
        .badge,
        .swatch {
          border-color: CanvasText;
        }
      }
    `];#e=null;#t=1;#n=null;#r=null;constructor(){super(),this.field=null,this.authoring=null,this.element=null}willUpdate(e){e.has(`element`)&&e.get(`element`)!==void 0&&(this.#n=null)}#i(e,t){return this.authoring?.t(`astl.editor`,e,t)??e}#a(e,t=this.element){this.dispatchEvent(new CustomEvent(Pt,{detail:{change:e,element:t}}))}#o(e,t){let n={tag:e.elementTag,attribute:e.srcAttribute};return t.trim()!==``&&(this.authoring?.urlPolicy(t,n)??!1)}#s(e){let t=new Set(e.kind===`picture-points`?e.points.map(e=>e.id):e.regions.map(e=>e.id)),n=e.tag.replace(/^astl-/,``),r=1;for(;t.has(`${n}-${r}`);)r++;return`${n}-${r}`}#c(e,t){let n=this.#s(e);if(e.kind===`picture-points`){let r=this.#i(`field.point`,{n:e.points.length+1});this.#a({kind:`child-add`,tag:e.tag,attributes:{id:n,x:J(t?.x??50),y:J(t?.y??50),label:r}});return}let r=t?.width??20,i=t?.height??20,a=t===void 0?10:t.x,o=t===void 0?10:t.y,s=e.shapes.length>1?{shape:`rect`}:{};this.#a({kind:`child-add`,tag:e.tag,attributes:{id:n,...s,x:J(a),y:J(o),width:J(r),height:J(i)}})}#l(e,t,n){let r=typeof t?.src==`string`?t.src.trim():``;return this.#o(e,r)?(this.#a({kind:`attribute`,name:e.srcAttribute,value:r},n),!0):!1}async#u(e,t){let n=this.authoring?.uploadAsset??null;if(n===null)return;let r=this.element;this.#r?.abort();let i=new AbortController;this.#r=i,this.#n={key:`picture.uploading`,error:!1},this.requestUpdate();let a;try{let o=await n(t,{signal:i.signal});if(i.signal.aborted)return;a=this.#l(e,o,r)?{key:`picture.uploaded`,error:!1}:{key:`picture.uploadBlocked`,error:!0}}catch(e){if(i.signal.aborted)return;a={key:`picture.uploadFailed`,error:!0,text:R(e)}}this.#r=null,this.#n=this.element===r?a:null,this.requestUpdate()}async#d(e){let t=this.authoring?.pickPicture??null;if(t===null)return;let n=this.element;this.#r?.abort();let r=new AbortController;this.#r=r,this.#n=null,this.requestUpdate();let i=null;try{let a=await t({signal:r.signal});if(r.signal.aborted)return;a!=null&&(i=this.#l(e,a,n)?{key:`picture.picked`,error:!1}:{key:`picture.pickBlocked`,error:!0})}catch(e){if(r.signal.aborted)return;i={key:`picture.pickFailed`,error:!0,text:R(e)}}this.#r=null,this.#n=this.element===n?i:null,this.requestUpdate(),await this.updateComplete,this.isConnected&&this.renderRoot.querySelector(`[data-library]`)?.focus()}#f(e){let t=e.currentTarget,n=t.getBoundingClientRect();return{x:q((e.clientX-n.left-t.clientLeft)/Math.max(1,t.clientWidth)*100),y:q((e.clientY-n.top-t.clientTop)/Math.max(1,t.clientHeight)*100)}}#p(e){if(e.button!==0)return;let{x:t,y:n}=this.#f(e);e.currentTarget.setPointerCapture?.(e.pointerId),this.#e={x0:t,y0:n,x1:t,y1:n}}#m(e){if(this.#e===null)return;let{x:t,y:n}=this.#f(e);this.#e.x1=t,this.#e.y1=n,this.requestUpdate()}#h(e,t){let n=this.#e;if(this.#e=null,n===null)return;let{x:r,y:i}=this.#f(t);if(e.kind===`picture-points`){this.#c(e,{x:r,y:i});return}let a=Math.abs(r-n.x0),o=Math.abs(i-n.y0);a<2&&o<2?this.#c(e,{x:n.x0-5,y:n.y0-5,width:10,height:10}):this.#c(e,{x:Math.min(r,n.x0),y:Math.min(i,n.y0),width:a,height:o}),this.requestUpdate()}#g(e,t){let n=e.flag!==null&&!t.flagged,r=`shape ${Ft(t.index)}${n?` unflagged`:``}`;return t.shape===`circle`?j`<ellipse class=${r} cx=${t.x} cy=${t.y} rx=${t.r} ry=${t.r*this.#t}></ellipse>`:t.shape===`polygon`?j`<polygon class=${r} points=${t.points.map(([e,t])=>`${e},${t}`).join(` `)}></polygon>`:j`<rect class=${r} x=${t.x} y=${t.y} width=${t.width} height=${t.height}></rect>`}#_(e,[t,n],r){return O`<span
      class="badge ${r?`pin `:``}${Ft(e)}"
      aria-hidden="true"
      data-x=${t}
      data-y=${n}
      >${e+1}</span
    >`}updated(e){super.updated(e);for(let e of this.renderRoot.querySelectorAll(`.badge`))e.style.setProperty(`--x`,`${e.dataset.x}%`),e.style.setProperty(`--y`,`${e.dataset.y}%`)}#v(e){let t=this.#e,n=this.#o(e,e.src),r=e.kind===`picture-regions`?e.regions.map(t=>this.#g(e,t)):[],i=e.kind===`picture-regions`?e.regions.map(e=>this.#_(e.index,Rt(e),!1)):e.points.map(e=>this.#_(e.index,[e.x,e.y],!0));return O`<div
      class="canvas"
      dir="ltr"
      @pointerdown=${e=>this.#p(e)}
      @pointermove=${e=>this.#m(e)}
      @pointerup=${t=>this.#h(e,t)}
      @pointercancel=${()=>{this.#e=null,this.requestUpdate()}}
    >
      ${n?O`<img
              src=${e.src}
              alt=""
              referrerpolicy="no-referrer"
              draggable="false"
              @load=${e=>{let t=e.target;t.naturalHeight>0&&(this.#t=t.naturalWidth/t.naturalHeight),this.requestUpdate()}}
            />`:O`<div class="blank"></div>`}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        ${r}
        ${t===null||e.kind===`picture-points`?A:j`<rect class="draft" x=${Math.min(t.x0,t.x1)} y=${Math.min(t.y0,t.y1)}
                width=${Math.abs(t.x1-t.x0)} height=${Math.abs(t.y1-t.y0)}></rect>`}
      </svg>
      ${i}
    </div>`}#y(e){return e>Y?O`<p class="note">${this.#i(`field.more`,{shown:Y,count:e})}</p>`:A}#b(e,t,n){return O`<label>
      ${e}
      <input
        type="number"
        min="0"
        max="100"
        step="0.1"
        .value=${J(t)}
        @change=${e=>{let t=e.target.value;t!==``&&Number.isFinite(Number(t))&&n(J(Number(t)))}}
      />
    </label>`}#x(e,t,n){let r=e.kind===`picture-regions`;return O`<label>
      ${this.#i(r?`field.label.optional`:`field.label`)}
      <input
        type="text"
        dir="auto"
        .value=${n}
        @change=${n=>{let i=n.target.value.trim();this.#a({kind:`child-attributes`,tag:e.tag,index:t,attributes:{label:i===``&&r?null:i}})}}
      />
    </label>`}#S(e,t){let n=t.index+1,r=n=>this.#a({kind:`child-attributes`,tag:e.tag,index:t.index,attributes:n}),i=t.points,a=e=>r({points:e.map(([e,t])=>`${J(e)},${J(t)}`).join(` `)}),o=t.shape===`circle`?[this.#b(this.#i(`field.cx`),t.x,e=>r({x:e})),this.#b(this.#i(`field.cy`),t.y,e=>r({y:e})),this.#b(this.#i(`field.r`),t.r,e=>r({r:e}))]:t.shape===`rect`?[this.#b(this.#i(`field.x`),t.x,e=>r({x:e})),this.#b(this.#i(`field.y`),t.y,e=>r({y:e})),this.#b(this.#i(`field.width`),t.width,e=>r({width:e})),this.#b(this.#i(`field.height`),t.height,e=>r({height:e}))]:[];return O`<li data-index=${t.index}>
      <fieldset>
        <legend><span class="swatch ${Ft(t.index)}" aria-hidden="true">${n}</span>${this.#i(`field.region`,{n})}</legend>
        ${e.shapes.length>1?O`<label>
                ${this.#i(`field.shape`)}
                <select
                  @change=${e=>r(It(t,e.target.value))}
                >
                  ${e.shapes.map(e=>O`<option value=${e} ?selected=${e===t.shape}>${this.#i(`field.shape.${e}`)}</option>`)}
                </select>
              </label>`:A}
        ${o.length>0?O`<div class="numbers">${o}</div>`:A}
        ${t.shape===`polygon`?O`<ol class="items">
                  ${i.slice(0,Y).map(([e,t],n)=>O`<li class="vertex">
                      ${this.#b(this.#i(`field.vertex.x`,{n:n+1}),e,e=>a(i.map((t,r)=>r===n?[Number(e),t[1]]:t)))}
                      ${this.#b(this.#i(`field.vertex.y`,{n:n+1}),t,e=>a(i.map((t,r)=>r===n?[t[0],Number(e)]:t)))}
                      <button
                        type="button"
                        ?disabled=${i.length<=3}
                        @click=${()=>a(i.filter((e,t)=>t!==n))}
                      >
                        ${this.#i(`field.vertex.remove`,{n:n+1})}
                      </button>
                    </li>`)}
                </ol>
                ${this.#y(i.length)}
                <button
                  type="button"
                  ?disabled=${i.length>=Y}
                  @click=${()=>{let[e,t]=i[i.length-1]??[50,50];a([...i,[q(e+5),q(t+5)]])}}
                >
                  ${this.#i(`field.vertex.add`)}
                </button>`:A}
        ${this.#x(e,t.index,t.label)}
        <button type="button" @click=${()=>this.#a({kind:`child-remove`,tag:e.tag,index:t.index})}>
          ${this.#i(`field.region.remove`,{n})}
        </button>
      </fieldset>
    </li>`}#C(e,t){let n=t.index+1,r=n=>this.#a({kind:`child-attributes`,tag:e.tag,index:t.index,attributes:n});return O`<li data-index=${t.index}>
      <fieldset>
        <legend><span class="swatch ${Ft(t.index)}" aria-hidden="true">${n}</span>${this.#i(`field.point`,{n})}</legend>
        <div class="numbers">
          ${this.#b(this.#i(`field.x`),t.x,e=>r({x:e}))}
          ${this.#b(this.#i(`field.y`),t.y,e=>r({y:e}))}
        </div>
        ${this.#x(e,t.index,t.label)}
        <button type="button" @click=${()=>this.#a({kind:`child-remove`,tag:e.tag,index:t.index})}>
          ${this.#i(`field.point.remove`,{n})}
        </button>
      </fieldset>
    </li>`}render(){let e=this.field;if(e===null||this.authoring===null)return A;let t=e.kind===`picture-regions`,n=this.authoring.uploadAsset!==null,r=this.authoring.pickPicture!==null,i=this.#n,a=i===null?``:i.text??this.#i(i.key);return O`<fieldset data-tag=${e.tag}>
      <legend>${e.label}</legend>
      ${e.help===null?A:O`<p class="note">${e.help}</p>`}
      <label>
        ${this.#i(`field.picture.src`)}
        <input
          type="url"
          autocomplete="off"
          .value=${e.src}
          @change=${t=>{let n=t.target.value.trim();this.#a({kind:`attribute`,name:e.srcAttribute,value:n===``?null:n})}}
        />
      </label>
      ${n||r?O`<div class="upload">
              <div class="sources">
                ${n?O`<button
                        type="button"
                        @click=${()=>this.renderRoot.querySelector(`input[type="file"]`)?.click()}
                      >
                        ${this.#i(`picture.file`)}
                      </button>`:A}
                ${r?O`<button type="button" data-library @click=${()=>void this.#d(e)}>
                        ${this.#i(`picture.library`)}
                      </button>`:A}
              </div>
              ${n?O`<input
                      type="file"
                      accept="image/*"
                      hidden
                      @change=${t=>{let n=t.target,r=n.files?.[0];n.value=``,r!==void 0&&this.#u(e,r)}}
                    />`:A}
              <div role="status">${i!==null&&!i.error?O`<p class="note">${a}</p>`:A}</div>
              <div role="alert">${i?.error?O`<p class="error">${a}</p>`:A}</div>
            </div>`:O`<p class="note">${this.#i(`picture.urlOnly`)}</p>`}
      ${this.#v(e)}
      <p class="note">${this.#i(t?`field.regions.draw`:`field.points.place`)}</p>
      <ol class="items">
        ${t?e.regions.slice(0,Y).map(t=>this.#S(e,t)):e.points.slice(0,Y).map(t=>this.#C(e,t))}
      </ol>
      ${this.#y(t?e.regions.length:e.points.length)}
      <button type="button" data-add @click=${()=>this.#c(e)}>
        ${this.#i(t?`field.region.add`:`field.point.add`)}
      </button>
    </fieldset>`}},Bt=new WeakSet,Vt=class extends V{static properties={...V.properties,policy:{attribute:!1}};static styles=[U,Tt,H(`astl-player`),k`
      .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--astl-space-2) var(--astl-space-3);
      }
      astl-player {
        border-radius: var(--astl-radius-m);
        overflow: hidden;
      }
      astl-player[hidden] {
        display: none;
      }
    `];#e=`idle`;#t=[];#n=``;#r=!1;#i=0;constructor(){super(),this.policy=ee}createRenderRoot(){let t=super.createRenderRoot();for(let n of Object.values(e))t.addEventListener(n,e=>e.stopPropagation());return t}get state(){return this.#e}get player(){return this.renderRoot?.querySelector(`astl-player`)??null}async refresh(){let{authoring:e,adapter:t}=this;if(e===null||t===null)return;let n=++this.#i;this.#r=!1;try{Bt.has(e)||(l({elements:e.elements,styleTemplates:e.styleTemplates,...e.urlPolicy===ie?{}:{urlPolicy:e.urlPolicy}}),Bt.add(e)),this.#a(`loading`);let r=t.getSource(),{policy:i}=this,a=await e.preview(r,{policy:i});if(n!==this.#i)return;if(!a.ok){this.#t=a.issues.filter(e=>e.severity===`error`),this.#n=r,this.#a(`invalid`),await this.updateComplete;return}await this.updateComplete;let o=this.player;if(o===null)throw Error(`astl-player is not rendered`);await o.load({view:a.view,checker:a.checker,policy:i,snapshot:null}),n===this.#i&&this.#a(`ready`)}catch{n===this.#i&&this.#a(`failed`)}await this.updateComplete}#a(e){this.#e=e,this.requestUpdate()}updated(e){super.updated(e),e.has(`policy`)&&e.get(`policy`)!==void 0&&this.#e!==`idle`&&this.refresh()}sourceChanged(){this.#e===`idle`||this.#r||(this.#r=!0,this.requestUpdate())}selectionChanged(){}render(){let{authoring:e,adapter:t}=this;if(e===null)return A;let n=this.#e,{lang:r,dir:i}=this.ui,a=A;n===`idle`?a=O`<p class="note">${this.t(`preview.hint`)}</p>`:n===`loading`?a=O`<p class="note">${this.t(`preview.loading`)}</p>`:n===`failed`?a=O`<p class="note">${this.t(`preview.failed`)}</p>`:n===`invalid`&&(a=O`<p class="note">${this.t(`preview.invalid`,{count:this.#t.length})}</p>
        ${Dt(this.#t,e,t,this.#n)}`);let o=this.getAttribute(`data-theme`)??`light`;return O`<section class="kit" part="root" lang=${r} dir=${i} aria-labelledby="title">
      <div class="bar">
        <h2 class="title" id="title" part="title">${this.t(`preview.title`)}</h2>
        <button type="button" class="primary" part="button" ?disabled=${t===null} @click=${()=>this.refresh()}>
          ${this.t(n===`idle`?`preview.show`:`preview.refresh`)}
        </button>
      </div>
      <div role="status">${this.#r?O`<p class="note">${this.t(`preview.stale`)}</p>`:A}</div>
      ${a}
      ${n===`idle`?A:O`<astl-player part="player" locale=${e.locale} theme=${o} ?hidden=${n!==`ready`}></astl-player>`}
    </section>`}},X={bold:j`<path d="M6 4h5a3 3 0 0 1 0 6H6zm0 6h6a3 3 0 0 1 0 6H6z" stroke-width="2"/>`,italic:j`<path d="M9 4h7M4 16h7M12.5 4l-5 12"/>`,underline:j`<path d="M6 3v6a4 4 0 0 0 8 0V3M5 17h10"/>`,link:j`<path d="M8.5 11.5l3-3M7.5 9.5l-2 2a2.8 2.8 0 0 0 4 4l2-2M12.5 10.5l2-2a2.8 2.8 0 0 0-4-4l-2 2"/>`,bulleted:j`<path d="M8 5h9M8 10h9M8 15h9"/><circle cx="4" cy="5" r="1.3"/><circle cx="4" cy="10" r="1.3"/><circle cx="4" cy="15" r="1.3"/>`,numbered:j`<path d="M9 5h8M9 10h8M9 15h8M3 3.5h1.5V8M2.5 12.2c.4-.8 2.5-.9 2.5.4 0 1-2.5 2-2.5 3.4H5" stroke-width="1.5"/>`,undo:j`<path d="M7.5 5L4 8.5 7.5 12M4 8.5h8a4 4 0 0 1 0 8H9"/>`,redo:j`<path d="M12.5 5L16 8.5 12.5 12M16 8.5H8a4 4 0 0 0 0 8h3"/>`,text:j`<path d="M4 5V4h12v1M10 4v12M7.5 16h5"/>`,add:j`<path d="M10 4v12M4 10h12"/>`,layouts:W.columns,templates:j`<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M3 8h14M8 8v9"/>`,wrap:j`<path d="M3 6h14M3 10h6M11 10h6M3 14h14" stroke-width="1.6"/><rect x="8" y="8" width="4" height="4" rx="1" stroke-width="1.4"/>`,chevron:j`<path d="M6 8l4 4 4-4"/>`,color:j`<path d="M5.5 13L10 3l4.5 10M7 10h6" stroke-width="1.8"/>`,highlight:j`<path d="M12.5 3.5l4 4-7.5 7.5H5v-4zM3.5 16.5h6" stroke-width="1.6"/>`,"align-start":j`<path d="M3.5 5h13M3.5 9h8M3.5 13h13M3.5 17h8"/>`,"align-center":j`<path d="M3.5 5h13M6 9h8M3.5 13h13M6 17h8"/>`,"align-end":j`<path d="M3.5 5h13M8.5 9h8M3.5 13h13M8.5 17h8"/>`,"align-justify":j`<path d="M3.5 5h13M3.5 9h13M3.5 13h13M3.5 17h13"/>`,spacing:j`<path d="M9 5h8M9 10h8M9 15h8M4.5 4v12M2.5 6l2-2 2 2M2.5 14l2 2 2-2"/>`,clear:j`<path d="M5 5V4h10v1M10 4l-1.5 7M4 16h7M13 11.5l4 4M17 11.5l-4 4"/>`},Ht=[`paragraph`,`heading`,`subheading`],Ut={elements:[`components`,`content`],templates:[`exercises`],layouts:[`layouts`]},Wt=new Set(Object.keys(Ut)),Gt=[`bold`,`italic`,`underline`],Kt=[`bulleted`,`numbered`],qt=new Set([`font`,`size`,`color`,`highlight`,`align`,`spacing`]),Jt=e=>Wt.has(e),Z=e=>Jt(e)?`insert`:e,Yt=e=>e===`panel`?`style`:e,Xt=`astl-toolbar-view`,Zt={active:[],enabled:[],href:null,undo:!1,redo:!1},Qt=k`
  :host {
    display: block;
    container-type: inline-size;
  }
  .bar {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) calc(2 * var(--astl-space-2) + var(--astl-outline-width));
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
  }
  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1);
  }
  .group + .group {
    position: relative;
    margin-inline-start: calc(-1 * var(--astl-space-2) - var(--astl-outline-width));
    padding-inline-start: calc(var(--astl-space-2) + var(--astl-outline-width));
  }
  .separator {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .group.history {
    margin-inline-start: auto;
  }
  @container (inline-size < 30rem) {
    .bar {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: thin;
      background:
        linear-gradient(90deg, var(--astl-surface) 50%, #0000) left / 1.5rem no-repeat local,
        linear-gradient(-90deg, var(--astl-surface) 50%, #0000) right / 1.5rem no-repeat local,
        radial-gradient(farthest-side at 0, var(--astl-outline), #0000) left / 0.5rem no-repeat,
        radial-gradient(farthest-side at 100%, var(--astl-outline), #0000) right / 0.5rem no-repeat,
        var(--astl-surface);
    }
    .group {
      flex: none;
      flex-wrap: nowrap;
    }
  }
`,$t=k`
  .bar button {
    justify-content: center;
    padding-inline: var(--astl-space-2);
    border-color: transparent;
    background: transparent;
    white-space: nowrap;
  }
  .bar button.labelled {
    padding-inline: var(--astl-space-2) var(--astl-space-3);
  }
  .bar button:hover {
    border-color: var(--astl-line);
    background: var(--astl-accent-soft);
  }
  .bar button[aria-pressed='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .group.views {
    gap: 0;
    padding: calc(2 * var(--astl-outline-width));
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
  }
  .bar .views [aria-checked='true'] {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
    font-weight: 600;
  }
`,en=k`
  .bar button[aria-disabled='true'] {
    border-color: var(--astl-line);
    border-style: dashed;
    background: transparent;
    color: var(--astl-ink-muted);
    cursor: not-allowed;
  }
  .bar button[aria-expanded='true'] {
    border-color: var(--astl-outline);
  }
  .icon {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon circle {
    fill: currentColor;
    stroke: none;
  }
  .chevron {
    inline-size: 1rem;
    block-size: 1rem;
  }
  [popover] {
    box-sizing: border-box;
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.2);
    overflow: auto;
  }
  [popover]:not(:popover-open) {
    display: none;
  }
  .menu {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 12rem;
    max-block-size: calc(100dvh - 2 * var(--astl-space-4));
  }
  .menu button {
    justify-content: flex-start;
    padding: var(--astl-space-1) var(--astl-space-2);
    border-color: transparent;
  }
  .menu button[aria-checked='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    font-weight: 600;
  }
  .insert {
    inline-size: min(26rem, calc(100vw - 2 * var(--astl-space-4)));
    max-block-size: min(32rem, calc(100vh - 2 * var(--astl-space-4)));
    padding: 0;
  }
  .insert .search {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    padding: var(--astl-space-2);
    border-block-end: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-surface);
  }
  .insert astl-insert-menu::part(root) {
    padding: var(--astl-space-2);
    border: 0;
    border-radius: 0;
  }
  .insert astl-insert-menu::part(title) {
    display: none;
  }
  .insert astl-insert-menu::part(button) {
    padding-inline: var(--astl-space-2);
  }
  .insert astl-insert-menu::part(button):enabled {
    border-color: transparent;
  }
  .link {
    display: flex;
    flex-direction: column;
    inline-size: min(22rem, calc(100vw - 2 * var(--astl-space-4)));
  }
  .menu .menu-section {
    display: contents;
  }
  .menu .menu-group {
    margin-block: var(--astl-space-2) 0;
    padding-inline: var(--astl-space-2);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .menu hr {
    inline-size: 100%;
    margin-block: var(--astl-space-1);
    border: 0;
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .bar button .value {
    max-inline-size: 8rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .color-mark {
    position: absolute;
    inset-inline: 25%;
    inset-block-end: var(--astl-space-1);
    block-size: 0.2rem;
    border: var(--astl-outline-width) solid var(--astl-outline);
    forced-color-adjust: none;
  }
  .bar button[data-popup='color'],
  .bar button[data-popup='highlight'] {
    position: relative;
  }
  .link > * + * {
    margin-block-start: var(--astl-space-2);
  }
  .link > [role='alert']:empty {
    margin-block-start: 0;
  }
  .link label {
    font-weight: 600;
  }
  .link .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-2);
  }
  .link .error {
    margin: 0;
    padding: var(--astl-space-2);
    border-inline-start: var(--astl-space-1) solid var(--astl-danger);
    background: var(--astl-danger-soft);
  }
  @media (forced-colors: active) {
    .bar button:is([aria-pressed='true'], [aria-checked='true']) {
      border-color: Highlight;
    }
    .bar button[aria-disabled='true'] {
      color: GrayText;
    }
  }
`,tn=class extends V{static properties={...V.properties,featured:{attribute:!1},views:{attribute:!1},view:{}};static styles=[U,H(`astl-insert-menu, astl-picture-dialog, astl-style-form, astl-style-rules`),Qt,$t,en];#e=Zt;#t=null;#n=null;#r=null;#i=`block`;#a=!1;#o=`elements`;#s=``;#c=!1;#l=null;#u=[];#d=new f(this,{count:()=>this.#u.length,item:e=>this.renderRoot.querySelector(`.bar [data-item="${e}"]`),axis:`inline`});constructor(){super(),this.featured=[],this.views=[],this.view=``}get menu(){return this.renderRoot.querySelector(`astl-insert-menu`)}async openMenu(e){await this.#g(e)}async openStyle(e){let t={target:e};this.#_(!1);let n=new CustomEvent(ct,{detail:t,bubbles:!0,composed:!0,cancelable:!0});this.dispatchEvent(n)&&(await ft(),this.#i=e,await this.#g(`panel`))}async#f(){if(this.#r!==null)return!0;try{let e=await N(()=>import(`./style-popups._mKb2Uvy.js`),__vite__mapDeps([16,6,12,1,2,3,4,5,7,8])),t=this.renderRoot,n=e.stylePopupStyles.styleSheet;return this.#r===null&&n!==void 0&&(t.adoptedStyleSheets=[...t.adoptedStyleSheets,n]),this.#r=e,!0}catch(e){return console.error(e),!1}}connectedCallback(){super.connectedCallback(),this.#p(),document.addEventListener(`pointerdown`,this.#m,!0),document.addEventListener(`keydown`,this.#h)}disconnectedCallback(){super.disconnectedCallback(),this.#p(),document.removeEventListener(`pointerdown`,this.#m,!0),document.removeEventListener(`keydown`,this.#h)}willUpdate(e){super.willUpdate(e),e.has(`adapter`)&&this.#p(),this.#e=this.adapter?.formatState?.()??Zt,this.#t=this.adapter?.style?.state()??null}#p(){let e=this.isConnected?this.adapter:null;if((this.#l?.adapter??null)===e)return;this.#l?.off(),this.#l=null;let t=e?.onCursorChange;e!==null&&t!==void 0&&(this.#l={adapter:e,off:t.call(e,()=>this.requestUpdate())})}#m=e=>{if(this.#n===null)return;let t=e.composedPath(),n=this.renderRoot.querySelector(`#${Z(this.#n)}`),r=this.renderRoot.querySelector(`[data-popup="${Yt(this.#n)}"]`);n!==null&&t.includes(n)||r!==null&&t.includes(r)||t.some(e=>e instanceof Element&&e.localName===`astl-picture-dialog`)||this.#_(!1)};#h=e=>{if(this.#n!==`panel`||e.key!==`Escape`)return;let t=this.renderRoot.querySelector(`#panel`),n=t!==null&&e.composedPath().includes(t);n&&e.defaultPrevented||(e.preventDefault(),this.#_(n))};async#g(e){if((e===`panel`||qt.has(e))&&!await this.#f())return;this.#n!==null&&this.#n!==e&&this.#_(!1),this.#n=e,this.#c=!1,this.#a=!1,Jt(e)&&(this.#s=``,this.#o=e),this.requestUpdate(),await this.updateComplete;let t=this.renderRoot.querySelector(`#${Z(e)}`),n=this.renderRoot.querySelector(`[data-popup="${Yt(e)}"]`);t!==null&&n!==null&&(t.matches(`:popover-open`)||t.showPopover(),this.menu?.requestUpdate(),this.#v(t,n),(e===`style`||qt.has(e)?t.querySelector(`[aria-checked="true"], [aria-pressed="true"]`)??t.querySelector(`button`):e===`panel`?t:t.querySelector(`input`))?.focus())}#_(e){let t=this.#n;if(t===null)return;this.#n=null;let n=this.renderRoot.querySelector(`#${Z(t)}`);n?.matches(`:popover-open`)===!0&&n.hidePopover(),e&&this.renderRoot.querySelector(`[data-popup="${Yt(t)}"]`)?.focus(),this.requestUpdate()}#v(e,t){let n=t.getBoundingClientRect(),r=getComputedStyle(t).direction===`rtl`,i=e.offsetWidth,a=document.documentElement.clientWidth,o=r?a-n.right:n.left,s=Math.max(8,Math.min(o,a-i-8));e.style.setProperty(`inset-inline-start`,`${s}px`);let c=document.documentElement.clientHeight-e.offsetHeight-8;e.style.setProperty(`inset-block-start`,`${Math.max(8,Math.min(n.bottom+4,c))}px`)}#y(){this.adapter?.focus?.()}#b(e,t){this.#e.enabled.includes(e)&&(this.adapter?.format?.(e,t),this.#y(),this.requestUpdate())}#x(e){this.adapter?.style?.setText(e),this.#_(!1),this.#y(),this.requestUpdate()}#S(e){this.adapter?.style?.setTarget(`block`,e),this.#_(!1),this.#y(),this.requestUpdate()}#C(e=!1){let t=this.#t;return t===null?null:t.hasSelection&&!e?`text`:t.targets[0]?.kind??null}#w(e=!1){let t=this.#C(e);return t===`text`?this.#t?.textClass??null:this.#t?.targets.find(e=>e.kind===t)?.className??null}#T(e){return this.authoring?.styles.some(t=>t.name===e&&t.text!==!0)??!1}#E(e,t){let n=this.#T(e),r=this.#C(n);r!==null&&(t===void 0?this.adapter?.style?.setClass(r,this.#w(n)===e?null:e):this.adapter?.style?.setClass(r,e,t)),this.#_(!1),this.#y(),this.requestUpdate()}#D(){let e=this.#t?.text[`font-family`];return e===void 0?``:this.authoring?.fonts.find(t=>t.stack===e)?.name??(e.split(`,`)[0]??``).replace(/"/g,``).trim()}#O(){let e=this.#t;if(e===null)return{fonts:[],colors:[],blocks:[],clear:[]};let{text:t,textEnabled:n,targets:r}=e,i=r.some(e=>e.kind===`block`),a=(e,t,n,r,i)=>({id:e,label:t,text:null,icon:r,iconName:i,disabled:!n,popup:e,press:()=>{this.#n===e?this.#_(!0):this.#g(e)}}),o=this.#D(),s=/^(\d+(?:\.\d+)?)px$/.exec(t[`font-size`]??``)?.[1]??t[`font-size`]??``,c=(e,t,r)=>({...a(e,this.t(t,{value:r===``?this.t(`toolbar.default`):r}),n,X.chevron,`chevron`),text:r===``?this.t(`toolbar.${e}.name`):r,menu:!0}),l=Ue(r.find(e=>e.kind===`block`)?.style??``).get(`text-align`),u=l===`right`||l===`end`?`align-end`:l===`center`?`align-center`:l===`justify`?`align-justify`:`align-start`;return{fonts:[c(`font`,`toolbar.font`,o),c(`size`,`toolbar.size`,s)],colors:[{...a(`color`,this.t(`toolbar.color`),n,X.color,`color`),bar:t.color??null},{...a(`highlight`,this.t(`toolbar.highlight`),n,X.highlight,`highlight`),bar:t[`background-color`]??null}],blocks:[a(`align`,this.t(`toolbar.align`),i,X[u],u),a(`spacing`,this.t(`toolbar.spacing`),i,X.spacing,`spacing`)],clear:[{id:`clear`,label:this.t(`toolbar.clear`),text:null,icon:X.clear,iconName:`clear`,disabled:!n&&!i,press:()=>{this.adapter?.style?.clear(),this.#y(),this.requestUpdate()}}]}}async#k(e){let t=this.menu,n=this.adapter;if(t!==null&&n!==null){if(e===`text`)n.insert(`<p></p>`),this.#y();else{if(e===`picture`)await t.insertPicture();else if(e===`page-break`)t.insertPageBreak();else{let[n=``,r]=e.split(`:`);await t.add(n,r)}this.#y()}}}#A(){let e=this.authoring;if(e===null)return[];let t=this.adapter===null,n=[];for(let r of this.featured){if(r===`text`||r===`picture`){let e=this.t(r===`text`?`insert.text`:`insert.picture`);n.push({id:`insert-${r}`,label:e,text:e,icon:r===`text`?X.text:W.picture,iconName:r===`text`?`text`:`image`,disabled:t,data:{content:r},press:()=>void this.#k(r)});continue}if(r===`page-break`){if(this.adapter?.splitPage===void 0)continue;let e=this.t(`insert.pageBreak`);n.push({id:`insert-page-break`,label:e,text:e,icon:W.page,iconName:`files`,data:{content:r},press:()=>void this.#k(r)});continue}let[i=``,a]=r.split(`:`),o=e.descriptor(i);if(o===null)continue;let s=a===void 0?null:e.templates(i).find(e=>e.id===a);if(s===void 0)continue;let c=e.t(o.manifest.messages,s?.label??o.label),l=s?.icon??o.icon;n.push({id:`insert-${r}`,label:c,text:c,icon:G.get(l)??W[o.manifest.display],iconName:l,disabled:t,data:a===void 0?{tag:i}:{tag:i,template:a},press:()=>void this.#k(r)})}return n}#j(){let e=this.adapter,t=this.authoring,n=this.#e,r=[],i=(e,t)=>({id:e,label:this.t(`toolbar.${e}`),text:null,icon:X[e],iconName:e,pressed:n.active.includes(e),disabled:!n.enabled.includes(e),...t===void 0?{}:{popup:t},press:()=>{t===void 0?this.#b(e):this.#g(t)}});if(e?.format!==void 0&&e.formatState!==void 0){let t=Ht.find(e=>n.active.includes(e)),a=this.#w(),o=a===null?void 0:e.style?.rules().find(e=>e.name===a),s=o?.label??o?.name??this.t(`toolbar.${t??`paragraph`}`),c=this.#O();r.push([`group`,[{id:`style`,label:this.t(`toolbar.style`,{style:s}),text:s,icon:X.chevron,iconName:`chevron`,menu:!0,disabled:!Ht.some(e=>n.enabled.includes(e))&&(this.#t?.targets.length??0)===0,popup:`style`,press:()=>void this.#g(`style`)}]]),c.fonts.length>0&&r.push([`group`,c.fonts]),r.push([`group`,[...Gt.map(e=>i(e)),i(`link`,`link`)]]),c.colors.length>0&&r.push([`group`,c.colors]),c.blocks.length>0&&r.push([`group`,c.blocks]),r.push([`group`,[...Kt.map(e=>i(e)),...c.clear]])}let a=(t,n)=>({id:t,label:this.t(`toolbar.${t}`),text:this.t(`toolbar.${t}`),icon:X[n],iconName:n,disabled:e===null,popup:t,press:()=>{this.#n===t?this.#_(!0):this.#g(t)}}),o=t?.descriptors.some(e=>(e.templates??[]).length>0)===!0;if(r.push([`group inserts`,[...this.#A(),a(`elements`,`add`),...o?[a(`templates`,`templates`)]:[],...e?.style===void 0?[]:[a(`layouts`,`layouts`)]]]),e?.wrap!==void 0&&t!==null){let e=t.descriptors.filter(e=>e.wrap!==void 0);e.length>0&&r.push([`group`,e.map(e=>{let n=t.t(e.manifest.messages,e.wrap?.label??``);return{id:`wrap-${e.manifest.tag}`,label:n,text:n,icon:X.wrap,iconName:`wrap`,data:{wrap:e.manifest.tag},press:()=>{this.adapter?.wrap?.(e.manifest.tag),this.#y()}}})])}if(this.views.length>0&&r.push([`group views`,this.views.map(e=>({id:`view-${e.name}`,label:e.label,text:e.label,icon:null,iconName:``,checked:e.name===this.view,press:()=>{if(e.name===this.view)return;let t={view:e.name};this.dispatchEvent(new CustomEvent(Xt,{detail:t,bubbles:!0,composed:!0}))}}))]),e?.undo!==void 0&&e.redo!==void 0){let t=t=>({id:t,label:this.t(`toolbar.${t}`),text:null,icon:X[t],iconName:t,disabled:!n[t],press:()=>{n[t]&&(e[t]?.(),this.#y())}});r.push([`group history`,[t(`undo`),t(`redo`)]])}return r}#M(e){let t=e.target.closest(`[data-item]`);if(t===null)return;let n=Number(t.dataset.item),r=this.#u[n];(r?.popup===`style`||qt.has(r?.popup??``))&&(e.key===`ArrowDown`||e.key===`ArrowUp`)?(e.preventDefault(),r?.disabled!==!0&&r?.popup!==void 0&&this.#g(r.popup)):this.#d.keydown(e,n)}#N(e,t){let n=e.disabled===!0,r=e.checked===void 0?e.text===null?`button icon-button`:`button`:`button view`;return O`<button
      type="button"
      part=${r}
      class=${e.text===null?`icon-only`:`labelled`}
      data-item=${t}
      data-id=${e.id}
      data-tag=${e.data?.tag??A}
      data-template=${e.data?.template??A}
      data-content=${e.data?.content??A}
      data-popup=${e.popup??A}
      tabindex=${this.#d.tabIndex(t)}
      aria-label=${e.text===null||e.menu===!0?e.label:A}
      title=${e.text===null?e.label:A}
      aria-pressed=${e.pressed===void 0?A:String(e.pressed)}
      role=${e.checked===void 0?A:`radio`}
      aria-checked=${e.checked===void 0?A:String(e.checked)}
      aria-disabled=${n?`true`:A}
      aria-haspopup=${e.popup===void 0?A:e.popup===`style`||e.menu===!0||e.popup===`align`||e.popup===`spacing`?`menu`:`dialog`}
      aria-expanded=${e.popup===void 0?A:String(this.#n===e.popup)}
      aria-controls=${e.popup===void 0?A:Z(e.popup)}
      @click=${()=>{this.#d.focus(t),n||e.press()}}
    >
      ${e.menu===!0?O`<span class="value">${e.text}</span>
            <svg class="icon chevron" part="icon icon-chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${e.icon}</svg>`:O`${e.icon===null?A:O`<svg class="icon" part="icon icon-${e.iconName}" data-icon=${e.iconName} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${e.icon}</svg>`}
            ${e.text===null?A:O`<span>${e.text}</span>`}${e.bar===void 0||e.bar===null?A:O`<span class="color-mark" data-color=${e.bar}></span>`}`}
    </button>`}#P=e=>{let t=[...e.currentTarget.querySelectorAll(`button`)],n=t.indexOf(e.target),r=e.key===`ArrowDown`?1:e.key===`ArrowUp`?-1:0;r===0?e.key===`Home`||e.key===`End`?(e.preventDefault(),t[e.key===`Home`?0:t.length-1]?.focus()):e.key===`Escape`?(e.preventDefault(),this.#_(!0)):e.key===`Tab`&&this.#_(!1):(e.preventDefault(),t[(n+r+t.length)%t.length]?.focus())};#F(){let e=this.#t;if(e===null)return A;let t=this.adapter?.style?.rules().filter(e=>e.name!==void 0)??[],n=new Set(t.map(e=>e.name)),r=(this.authoring?.styles??[]).filter(e=>!n.has(e.name)),i=e.targets,a=(e,t)=>O`<hr />
      <div class="menu-section" role="group" aria-label=${e}>
        <div class="menu-group" aria-hidden="true">${e}</div>
        ${t}
      </div>`;return O`${t.length===0?A:a(this.t(`toolbar.myStyles`),t.map(e=>{let t=e.name??``,n=this.#T(t),r=this.#C(n)===null;return O`<button
                type="button"
                role="menuitemradio"
                tabindex="-1"
                data-named=${t}
                aria-checked=${String(this.#w(n)===t)}
                aria-disabled=${r?`true`:A}
                @click=${()=>{r||this.#E(t)}}
              >
                ${e.label??t}
              </button>`}))}
      ${r.length===0?A:a(this.t(`toolbar.readyStyles`),r.map(({name:e,label:t,style:n,text:r})=>{let i=this.#C(r!==!0)===null;return O`<button
                  type="button"
                  role="menuitem"
                  tabindex="-1"
                  data-ready=${e}
                  aria-disabled=${i?`true`:A}
                  @click=${()=>{i||this.#E(e,{name:e,label:t,style:n})}}
                >
                  ${t}
                </button>`}))}
      <hr />
      ${i.map(e=>O`<button
          type="button"
          role="menuitem"
          tabindex="-1"
          data-style-target=${e.kind}
          @click=${()=>void this.openStyle(e.kind)}
        >
          ${this.t(`style.target.more`,{target:this.t(`style.target.${e.kind}`)})}
        </button>`)}
      <button
        type="button"
        role="menuitem"
        tabindex="-1"
        data-style-target="rules"
        @click=${()=>void this.openStyle(`rules`)}
      >
        ${this.t(`style.rules.open`)}
      </button>`}#I(){let e=this.#r,t=this.#n,n=this.#t;return e===null||n===null||t!==`panel`&&!qt.has(t??``)?A:e.stylePopup({popup:t===`panel`?{panel:this.#i}:t,styles:n,fonts:this.authoring?.fonts??[],colorError:this.#a,authoring:this.authoring,adapter:this.adapter,t:(e,t)=>this.t(e,t),setText:e=>this.#x(e),setBlock:e=>this.#S(e),refuseColor:()=>{this.#a=!0,this.requestUpdate()},close:e=>this.#_(e),menuKeydown:this.#P})}#L(){let e=this.#e,t=t=>{this.#_(!1),!e.active.includes(t)||t===`paragraph`?this.#b(t):this.#y()};return O`<div
      id="style"
      class="menu"
      popover="manual"
      role="menu"
      aria-label=${this.t(`toolbar.style`,{style:this.t(`toolbar.${Ht.find(t=>e.active.includes(t))??`paragraph`}`)})}
      part="style-menu"
      @keydown=${this.#P}
    >
      ${Ht.map(n=>O`<button
          type="button"
          role="menuitemradio"
          tabindex="-1"
          data-format=${n}
          aria-checked=${String(e.active.includes(n))}
          aria-disabled=${e.enabled.includes(n)?A:`true`}
          @click=${()=>t(n)}
        >
          ${this.t(`toolbar.${n}`)}
        </button>`)}
      ${this.#F()}
    </div>`}#R(){let e=this.#e,t=()=>{let e=this.renderRoot.querySelector(`#link-address`),t=e?.value.trim()??``;t===``?(this.#_(!1),this.#b(`link`)):this.authoring?.urlPolicy(t,{tag:`a`,attribute:`href`})===!0?(this.#_(!1),this.#b(`link`,t)):(this.#c=!0,this.requestUpdate(),e?.focus())};return O`<div
      id="link"
      class="link"
      popover="manual"
      role="dialog"
      aria-label=${this.t(`toolbar.link`)}
      part="link"
      @keydown=${e=>{e.key===`Escape`?(e.preventDefault(),this.#_(!0)):e.key===`Enter`&&e.target.localName===`input`&&(e.preventDefault(),t())}}
    >
      <label for="link-address">${this.t(`toolbar.link.address`)}</label>
      <input
        id="link-address"
        type="url"
        inputmode="url"
        .value=${this.#n===`link`?e.href??``:``}
        aria-invalid=${this.#c?`true`:A}
        aria-describedby=${this.#c?`link-error`:A}
      />
      <div role="alert">${this.#c?O`<p class="error" id="link-error">${this.t(`toolbar.link.blocked`)}</p>`:A}</div>
      <div class="buttons">
        <button type="button" class="primary" @click=${t}>${this.t(`toolbar.link.apply`)}</button>
        ${e.href===null?A:O`<button
              type="button"
              @click=${()=>{this.#_(!1),this.#b(`link`)}}
            >
              ${this.t(`toolbar.link.remove`)}
            </button>`}
      </div>
    </div>`}#z(){let e=this.authoring;return O`<div
      id="insert"
      class="insert"
      popover="manual"
      role="dialog"
      aria-label=${this.t(`toolbar.${this.#o}`)}
      part="insert"
      @keydown=${e=>{e.key===`Escape`&&(e.preventDefault(),this.#_(!0))}}
      @focusout=${e=>{let t=e.relatedTarget;t!==null&&!e.currentTarget.contains(t)&&this.#_(!1)}}
      @astl-inserted=${()=>{this.#_(!1),this.#y()}}
    >
      <div class="search">
        <input
          type="search"
          aria-label=${this.t(`toolbar.search`)}
          placeholder=${this.t(`toolbar.search`)}
          .value=${this.#s}
          @input=${e=>{this.#s=e.target.value,this.requestUpdate()}}
          @keydown=${e=>{e.key===`Enter`&&(e.preventDefault(),(this.menu?.renderRoot.querySelector(`button.insert:not(:disabled)`))?.click())}}
        />
      </div>
      <astl-insert-menu
        part="menu"
        .authoring=${e}
        .adapter=${this.adapter}
        .filter=${this.#s}
        .groups=${Ut[this.#o]}
      ></astl-insert-menu>
    </div>`}render(){if(this.authoring===null)return A;let{lang:e,dir:t}=this.ui,n=this.views.length>0&&this.view!==this.views[0]?.name,r=this.#j().map(([e,t])=>[e,n?t.map(e=>e.checked===void 0?{...e,disabled:!0}:e):t]);this.#u=r.flatMap(([,e])=>e);let i=0;return O`<div
        class="bar"
        part="toolbar"
        role="toolbar"
        aria-label=${this.t(`toolbar.label`)}
        lang=${e}
        dir=${t}
        @mousedown=${e=>{e.target.closest(`button`)!==null&&e.preventDefault()}}
        @keydown=${e=>this.#M(e)}
      >
        ${r.map(([e,t],n)=>O`<div class=${e} role=${e===`group views`?`radiogroup`:`presentation`}
            part=${e===`group views`?`views`:A}
            aria-label=${e===`group views`?this.t(`toolbar.view`):A}>
            ${n===0||e===`group views`?A:O`<span class="separator" part="separator" aria-hidden="true"></span>`}
            ${t.map(e=>this.#N(e,i++))}
          </div>`)}
      </div>
      <div lang=${e} dir=${t}>
        ${this.#L()} ${this.#R()} ${this.#z()} ${this.#I()}
      </div>
      <astl-picture-dialog .authoring=${this.authoring}></astl-picture-dialog>`}updated(e){super.updated(e);let t=this.menu;t!==null&&(t.dialog=this.renderRoot.querySelector(`astl-picture-dialog`));for(let e of this.renderRoot.querySelectorAll(`.color-mark`))e.style.background=e.dataset.color??``;for(let e of this.renderRoot.querySelectorAll(`[data-font]`))e.style.fontFamily=e.dataset.font??``;if(this.#n===null)return;let n=this.renderRoot.querySelector(`#${Z(this.#n)}`),r=this.renderRoot.querySelector(`[data-popup="${Yt(this.#n)}"]`);n!==null&&r!==null&&n.matches(`:popover-open`)&&this.#v(n,r)}},nn=[[`astl-insert-menu`,xt],[`astl-inspector`,jt],[`astl-issues`,Mt],[`astl-preview`,Vt],[`astl-toolbar`,tn],[`astl-picture-dialog`,Nt],[`astl-picture-field`,zt]];function rn(e=customElements){dt(e);for(let[t,n]of nn){let r=e.get(t);if(r!==n){if(r!==void 0)throw Error(`<${t}> is already defined by another class`);e.define(t,n)}}}var an=new Set([`p`,`h2`,`h3`,`h4`]),Q=e=>e.endTag?.start??e.end;function on(e){let t=ue(e),n=t.find(e=>e.name===b),r=n?.children??t,i=r.findIndex(e=>e.name!==ne),a=i<0?[]:r.slice(i);return{start:(i<0?r.at(-1):r[i-1])?.end??n?.startTag.end??0,end:n===void 0?e.length:Q(n),blocks:a,pages:a.filter(e=>e.name===y)}}function $(e){let t=1;for(;e.has(`page-${t}`);)t++;return e.add(`page-${t}`),`page-${t}`}function sn(e){let t=0;for(let n of de(e)){if(e.slice(t,n.start).trim()!==``||n.type===`start`&&(n.name===`br`||n.name===`img`||n.name.includes(`-`)))return!1;t=n.end}return e.slice(t).trim()===``}function cn(e,t){let n=[e];for(let r=e;;){if(t<r.startTag.end||t>Q(r))return null;let e=r.children.find(e=>e.start<t&&t<e.end);if(e===void 0)return n;if(e.name.includes(`-`))return null;n.push(e),r=e}}function ln(e,t){let n=on(e),r=n.pages.find(e=>e.startTag.end<=t&&t<=Q(e));if(n.pages.length>0?r===void 0:t<n.start||t>n.end)return null;let[i,a]=r===void 0?[n.start,n.end]:[r.startTag.end,Q(r)],o=r?.children??n.blocks,s=t,c=``,l=``,u=o.find(e=>e.start<t&&t<e.end);if(u!==void 0){let n=an.has(u.name)?cn(u,t):null;n===null?s=u.end:sn(e.slice(u.startTag.end,t))?s=u.start:sn(e.slice(t,Q(u)))?s=u.end:(c=n.map(e=>`</${e.name}>`).reverse().join(``),l=n.map(t=>e.slice(t.startTag.start,t.startTag.end)).join(``))}let d=S(e),f=r===void 0?`<astl-page id="${$(d)}">`:``,p=$(d),m=(r?.startTag.attributes??[]).filter(e=>re.has(e.name)||e.name===`class`).map(t=>` ${e.slice(t.start,t.end)}`).join(``),h=l!==``||o.some(e=>e.end<=s)?``:`<p></p>`,g=l===``&&!o.some(e=>e.start>=s),_=`${e.slice(0,i)}${f}${e.slice(i,s)}${c}${h}</astl-page><astl-page id="${p}"${m}>${g?`<p>`:l}`;return{source:_+`${g?`</p>`:``}${e.slice(s,a)}${f===``?``:`</astl-page>`}${e.slice(a)}`,caret:_.length,id:p}}function un(e,t){let n=on(e),r=S(e),i=n.pages.find(e=>w(e.startTag,`id`)===t)??n.pages.at(-1),a=i===void 0?`${e.slice(0,n.start)}<astl-page id="${$(r)}">${e.slice(n.start,n.end)}</astl-page>`:e.slice(0,i.end),o=$(r),s=`${a}<astl-page id="${o}"><p>`;return{source:`${s}</p></astl-page>${e.slice(i?.end??n.end)}`,caret:s.length,id:o}}function dn(e,t){let{pages:n}=on(e),r=n.findIndex(e=>w(e.startTag,`id`)===t),i=n[r-1]?.endTag,a=n[r]?.startTag;if(r<1||i==null||a===void 0)return null;let o=e.slice(0,i.start)+e.slice(i.end,a.start);return{source:o+e.slice(a.end),caret:o.length}}var fn=[`select`,`keyup`,`click`,`focus`];function pn(e,t){return e?.id===t?.id&&e?.tag===t?.tag}var mn=e=>e.tag!==y;function hn(e,t,n){let r=T(e),i=r.filter(e=>mn(e)&&(t===n?e.start<t:e.start<n)&&t<e.end),a=i[i.length-1];if(a!==void 0)return[a.end,a.end];let o=de(e),s=e=>o.find(t=>t.start<e&&e<t.end),c=s(t);if(c!==void 0)return[c.end,c.end];if(s(n)!==void 0)return[t,t];let l=o.find(e=>e.type===`start`&&e.name===`astl-doc`),u=o.findLast(e=>e.type===`end`&&e.name===`astl-doc`);if(l===void 0||t>=l.end&&(u===void 0||n<=u.start))return[t,n];let d=r.filter(e=>e.tag===y),f=d[d.length-1],p=(f&&o.find(e=>e.type===`end`&&e.name===`astl-page`&&e.end===f.end))?.start??u?.start??e.length;return[p,p]}function gn(e,t){let n=e.value.slice(0,t).split(`
`).length-1,r=Number.parseFloat(getComputedStyle(e).lineHeight)||20;e.scrollTop=Math.max(0,n*r-e.clientHeight/3),e.setSelectionRange(t,t)}function _n(e){let t=new Set,n=new Set,r=null,i=()=>{let t=e.value;return r?.value!==t&&(r={value:t,elements:T(t)}),r.elements},a=e=>i().find(t=>mn(t)&&t.id===e)??null,o=()=>{let t=e.selectionStart,n=i().find(e=>mn(e)&&e.start<=t&&t<e.end);return n?.id?{id:n.id,tag:n.tag}:null},s=o(),c=()=>{let e=o();if(!pn(e,s)){s=e;for(let t of[...n])t(e)}},l=()=>{for(let e of[...t])e();c()};e.addEventListener(`input`,l);for(let t of fn)e.addEventListener(t,c);let u=t=>{let n=e.value,r=Math.min(n.length,t.length),i=0;for(;i<r&&n[i]===t[i];)i++;let a=0;for(;a<r-i&&n[n.length-1-a]===t[t.length-1-a];)a++;e.setRangeText(t.slice(i,t.length-a),i,n.length-a,`preserve`),l()},d=t=>{u(t.source),gn(e,t.caret),c()};return{getSource:()=>e.value,setSource:u,insert(t){let[n,r]=hn(e.value,e.selectionStart,e.selectionEnd);e.setRangeText(t,n,r,`select`),l()},getElement(t){let n=a(t);return n===null?null:e.value.slice(n.start,n.end)},replaceElement(t,n){let r=a(t);if(r===null)return;let{selectionStart:i,selectionEnd:o,selectionDirection:s}=e,c=n.length-(r.end-r.start),u=e=>e<r.start?e:e>=r.end?e+c:Math.min(e,r.start+Math.max(0,n.length-1));e.setRangeText(n,r.start,r.end,`preserve`),e.setSelectionRange(u(i),u(o),s),l()},getSelection:o,select(t){let n=i().find(e=>e.id===t);n!==void 0&&(gn(e,n.start),e.focus(),c())},splitPage(){let t=ln(e.value,e.selectionStart);return t!==null&&d(t),t?.id??null},addPage(t){let n=un(e.value,t);return d(n),n.id},mergePage(t){let n=dn(e.value,t);return n!==null&&d(n),n!==null},onChange(e){return t.add(e),()=>t.delete(e)},onSelectionChange(e){return n.add(e),()=>n.delete(e)},destroy(){e.removeEventListener(`input`,l);for(let t of fn)e.removeEventListener(t,c);t.clear(),n.clear()}}}export{Ue as _,W as a,U as c,$e as d,z as f,qe as g,Je as h,Dt as i,V as l,Ge as m,rn as n,G as o,We as p,Tt as r,H as s,_n as t,st as u};