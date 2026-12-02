import{_ as e,g as t,p as n,v as r,y as i}from"./theme.wle-rPd7.js";import{d as a,p as o,r as s}from"./policy.jRUPSThB.js";import{v as c}from"./content.C7ewb-hw.js";import{r as l}from"./help.ClQj7piB.js";import{a as u,l as d,n as f,r as p}from"./lit.WKJhnEqa.js";var m=[{namespace:e,locale:`en`,messages:{"help.label":`Help with this question`,"help.labelField":`Help with field {n}`,"help.labelPage":`Help with this page`,"help.hint":`Hint ({n}/{total})`,"help.hintCost":`Costs {percent}% of the points`,"help.hintItem":`Hint {n}`,"help.hintAnnounce":`Hint {n}: {text}`,"help.check":`this question`,"help.checkField":`field {n}`,"help.why":`Why?`,"error.hints_not_allowed":`Hints are not available in this exercise.`,"error.hints_exhausted":`There are no more hints.`}},{namespace:e,locale:`pl`,messages:{"help.label":`Pomoc do tego pytania`,"help.labelField":`Pomoc do pola {n}`,"help.labelPage":`Pomoc do tej strony`,"help.hint":`Podpowiedź ({n}/{total})`,"help.hintCost":`Kosztuje {percent}% punktów`,"help.hintItem":`Podpowiedź {n}`,"help.hintAnnounce":`Podpowiedź {n}: {text}`,"help.check":`to pytanie`,"help.checkField":`pole {n}`,"help.why":`Dlaczego?`,"error.hints_not_allowed":`W tym zadaniu nie ma podpowiedzi.`,"error.hints_exhausted":`Nie ma już więcej podpowiedzi.`}}],h=/^(?:0|1|0?\.\d{1,6}|1\.0{1,6})$/;function g(e){let t=t=>(e.getAttribute(t)??``).split(` `).filter(Boolean),n=t(`hints`).flatMap(e=>h.test(e)?[Number(e)]:[]),r=new Set(t(`feedback`)),i=l.filter(e=>r.has(e)),a=e.hasAttribute(`explanation`);return n.length===0&&i.length===0&&!a?null:{hints:n,explanation:a,feedback:i}}function _(e,t){let r=document.createElement(`template`);r.innerHTML=c(e);let i=r.content.ownerDocument.createElement(`div`);i.append(r.content),n(i,{manifests:new Map,urlPolicy:t},!1,!1);for(let e of Array.from(i.querySelectorAll(`*`)))e.localName.includes(`-`)&&e.remove();let a=document.importNode(i,!0);return a.className=`help-content`,a}var v=e=>typeof e==`object`&&!!e&&typeof e.html==`string`&&l.includes(e.variant),y=(e,t)=>typeof e==`object`&&e&&Object.hasOwn(e,t)?e[t]:void 0;function b(e){return e.length===0?null:e.every(e=>e===`empty`)?`empty`:e.every(e=>e===`correct`)?`correct`:e.some(e=>e===`correct`||e===`partial`)?`partial`:`incorrect`}var x=e=>Number.isInteger(e)&&e>=0;function S(e){let t=e;for(;t.parentElement!==null&&!/^astl-(page|column|doc)$/.test(t.parentElement.localName);)t=t.parentElement;return t}var C=[`float`,`width`,`inline-size`,`max-width`,`max-inline-size`,`margin`,`margin-inline`,`margin-inline-start`,`margin-inline-end`];function w(e,t){if(!(t instanceof HTMLElement))return;for(let n of C){let r=t.style.getPropertyValue(n);r!==``&&e.style.setProperty(n,r)}let n=t.style.getPropertyValue(`float`);n!==``&&n!==`none`&&e.style.setProperty(`clear`,n)}function T(n){let{controller:c,locale:l}=n,d=c.policy,h=s(d),C=d.mode===`practice`,T=a({catalogs:[...r,...m,...t.catalogs]}).translator(l,e);D(n.root);let E=[],O=new Map,k=(e,t,n)=>{let r=document.createElement(`div`);r.className=`astl-help`,r.setAttribute(`part`,`help`),r.setAttribute(`role`,`group`),r.setAttribute(`aria-label`,n.label),r.lang=l;let i={id:e.id,offer:t,box:r,...n,lang:e.closest(`[lang]`)?.getAttribute(`lang`)??``,dir:e.closest(`[dir]`)?.getAttribute(`dir`)??``,hints:[],used:0,total:t.hints.length,pending:!1,problem:null,verdict:null,feedback:null,explanation:null};return E.push(i),i},A=0;for(let{element:e,manifest:t}of n.mounted){let n=t.display===`inline`;n&&A++;let r=t.graded?g(e):null;if(r===null)continue;let i=A,a=k(e,r,{label:n?T(`help.labelField`,{n:i}):T(`help.label`),check:C&&h.checkScope===`interaction`?n?T(`help.checkField`,{n:i}):T(`help.check`):null,ownVerdict:!n,groups:e.groupIds??[e.id],slots:new Set(e.slotIds)}),o=S(e);(O.get(o)??o).after(a.box),O.set(o,a.box),w(a.box,o)}n.pages.forEach((e,t)=>{let n=e.localName===`astl-page`?g(e):null;if(n===null)return;let r=k(e,n,{label:T(`help.labelPage`),check:null,ownVerdict:!1,groups:[],slots:new Set(c.pages[t]?.slotIds??[])});r.box.dataset.page=``,e.append(r.box)});let j=(e,t)=>{if(typeof e!=`string`)return null;let r=_(e,n.urlPolicy);return t.lang&&(r.lang=t.lang),t.dir&&(r.dir=t.dir),r},M=(e,t)=>{let n=e.result;if(n!==null)for(let r of E){if(t!==null&&r.id!==t)continue;let i=n.groups.filter(e=>r.groups.includes(e.id)).map(e=>e.verdict);if(!(r.groups.length===0?Object.hasOwn(n.pages,r.id):i.length>0))continue;let a=y(e.feedback,r.id);r.verdict=v(a)?a.variant===`omitted`?`empty`:a.variant:b(i),r.feedback=v(a)?j(a.html,r):null,r.explanation=j(y(e.explanations,r.id),r)??r.explanation}},N=()=>{for(let e of E)p(I(e),e.box)},P=async e=>{let t=n.checker();if(!e.pending){e.pending=!0,e.problem=null,N();try{if(t?.hint===void 0)throw t===null?`no_checker`:`hints_not_allowed`;let r=await t.hint({element:e.id}),i=x(r.index)?r.index:e.used,a=j(r.html,e);e.hints=[...e.hints,{n:i+1,content:a}],e.used=i+1,e.total=x(r.left)?e.used+r.left:Math.max(e.total,e.used),n.announce(T(`help.hintAnnounce`,{n:i+1,text:a.textContent?.trim()??``}))}catch(t){let r=t instanceof o?t.problem.code:typeof t==`string`?t:`internal_error`;r===`hints_exhausted`&&(e.total=e.used),e.problem=r,n.announce(F(r))}finally{e.pending=!1;let t=n.root instanceof ShadowRoot?n.root.activeElement:document.activeElement,r=e.box.contains(t);N(),r&&e.used>=e.total&&e.box.querySelector(`.help-hints li:last-child`)?.focus()}}},F=e=>{let t=T(`error.${e}`);return t===`error.${e}`?T(`error.internal_error`):t},I=e=>{let t=!c.readOnly,r=e.used<e.total&&h.hints&&C&&t?e.used:null,a=r===null?0:e.offer.hints[r]??0,o=`astl-help-cost-${E.indexOf(e)}`,s=e.check!==null&&t,d=r!==null||s||e.hints.length>0||e.feedback!==null||e.explanation!==null;return e.box.hidden=!d&&e.problem===null,e.box.hidden?f:u`${r===null&&!s?f:u`<div class="help-actions">
            ${r===null?f:u`<span class="help-hint"
                    ><button
                      type="button"
                      class="button"
                      aria-describedby=${a>0?o:f}
                      aria-disabled=${e.pending?`true`:f}
                      @click=${()=>void P(e)}
                    >
                      ${T(`help.hint`,{n:r+1,total:e.total})}
                    </button>
                    ${a>0?u`<span class="help-cost" id=${o}
                            >${T(`help.hintCost`,{percent:Math.round(a*100)})}</span
                          >`:f}</span
                  >`}
            ${s?u`<button
                    type="button"
                    class="button"
                    aria-disabled=${c.canCheck()?f:`true`}
                    @click=${()=>{c.canCheck()&&n.check(e.id)}}
                  >
                    ${T(`action.check`)}<span class="astl-vh"> ${e.check}</span>
                  </button>`:f}
          </div>`}
    ${e.hints.length===0?f:u`<ol class="help-hints">
            ${e.hints.map(e=>u`<li tabindex="-1">
                  <span class="help-label">${T(`help.hintItem`,{n:e.n})}</span>${e.content}
                </li>`)}
          </ol>`}
    ${e.feedback===null||e.verdict===null?f:u`<div class="help-feedback" data-verdict=${e.verdict} ?data-own=${e.ownVerdict}>
            ${i(e.verdict,T,{lang:l,hiddenWord:e.ownVerdict})}${e.feedback}
          </div>`}
    ${e.explanation===null?f:u`<details class="help-why">
            <summary>${T(`help.why`)}</summary>
            ${e.explanation}
          </details>`}
    ${e.problem===null?f:u`<p class="help-problem" role="alert">${F(e.problem)}</p>`}`},L=c.subscribe(e=>{if(e.type===`result`)M(e.response,null);else if(e.type===`element`){M(e.response,e.id);let t=E.find(t=>t.id===e.id);t?.verdict!=null&&n.announce([T(`verdict.${t.verdict}`),t.feedback?.textContent?.trim()].filter(Boolean).join(`. `))}else if(e.type===`answers`){let t=Object.keys(e.answers);for(let e of E)t.some(t=>e.slots.has(t))&&(e.verdict=null,e.feedback=null)}else if(e.type===`reset`)for(let e of E)e.verdict=null,e.feedback=null,e.explanation=null;N()});return N(),{destroy(){L();for(let e of E)e.box.remove()}}}var E=d`
  .canvas .astl-help {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-4);
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .canvas .astl-help[hidden] {
    display: none;
  }
  .canvas .astl-help[data-page] {
    clear: both;
    padding-block-start: var(--astl-space-3);
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .help-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2) var(--astl-space-5);
  }
  .help-hint {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-2);
  }
  .help-cost {
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
  }
  .help-hints {
    display: grid;
    gap: var(--astl-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .help-hints li,
  .help-feedback,
  .help-why {
    box-sizing: border-box;
    max-inline-size: 100%;
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
  }
  .help-label {
    display: block;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .help-feedback {
    border-style: var(--astl-verdict-border);
    border-color: var(--astl-verdict-color);
    background: var(--astl-verdict-soft);
  }
  .help-feedback[data-own] {
    display: flex;
    align-items: flex-start;
    gap: var(--astl-space-2);
  }
  .help-feedback[data-own] > .astl-verdict {
    block-size: 1lh;
  }
  .help-feedback[data-own] > .help-content {
    flex: 1;
    min-inline-size: 0;
  }
  .help-content > :first-child {
    margin-block-start: 0;
  }
  .help-content > :last-child {
    margin-block-end: 0;
  }
  .help-why {
    padding-block: 0;
  }
  .help-why summary {
    display: flex;
    align-items: center;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    cursor: pointer;
    font-weight: 600;
  }
  .help-why[open] {
    padding-block-end: var(--astl-space-2);
  }
  .help-problem {
    margin: 0;
    color: var(--astl-ink);
  }
`.styleSheet;function D(e){E!==void 0&&e instanceof ShadowRoot&&!e.adoptedStyleSheets.includes(E)&&(e.adoptedStyleSheets=[...e.adoptedStyleSheets,E])}export{m as helpMessages,T as mountHelp,_ as readContent,g as readHelp};