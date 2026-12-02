import{D as e,U as t,W as n,s as r}from"./theme.wle-rPd7.js";import{a as i,n as a,o,r as s,t as c}from"./help.ClQj7piB.js";import{i as l,l as u,n as d,o as f,r as p,t as m}from"./scan.DyQFrl5m.js";import{c as h,l as g}from"./textarea.DdcOvKsC.js";import{t as _}from"./messages.9xiYDvRT.js";import{a as v,l as y,n as b}from"./lit.WKJhnEqa.js";var x=(e,t)=>t.endTag===null&&t.startTag.selfClosing?``:e.slice(t.startTag.end,t.endTag?.start??t.end),S=e=>e.children.filter(e=>i.has(e.name)),C=e=>s.includes(e);function w(e){let t=p(e)[0],n=[],r=null,i={};for(let a of t===void 0?[]:S(t)){let t=x(e,a);if(a.name===`astl-hint`)n.push({html:t,cost:d(a.startTag,`cost`)});else if(a.name===`astl-explanation`)r??=t;else{let e=d(a.startTag,`when`);C(e)&&(i[e]??=t)}}return{hints:n,explanation:r,feedback:i}}function T(e){let t=e=>e===null?``:` cost="${l(e)}"`;return[...e.hints.map(e=>`<${o}${t(e.cost)}>${e.html}</${o}>`),...e.explanation===null?[]:[`<${c}>${e.explanation}</${c}>`],...s.flatMap(t=>{let n=e.feedback[t];return n===void 0?[]:[`<${a} when="${t}">${n}</${a}>`]})]}function E(e,t){let n=p(e)[0];if(n===void 0)return e;let r=m(e,S(n).map(t=>({start:u(e,t.start),end:t.end,text:``}))),i=T(t),a=p(r)[0];if(a===void 0||i.length===0)return r;let o=a.children.at(-1);if(o===void 0){let e=a.endTag?.start??a.end;return a.endTag===null&&a.startTag.selfClosing?`${r.slice(0,a.start)}${r.slice(a.start,u(r,a.startTag.end-2))}>${i.join(``)}</${a.name}>${r.slice(a.end)}`:m(r,[{start:e,end:e,text:i.join(``)}])}let s=r.slice(u(r,o.start),o.start),c=/^\s*$/.test(s)?s:``;return m(r,[{start:o.end,end:o.end,text:i.map(e=>c+e).join(``)}])}var D=e=>t(e)?e.tag===`br`?`
`:e.children.map(D).join(``):n(e);function O(r){return(e=>e.flatMap(e=>t(e)?e.tag===`p`||e.tag===`li`?[`\n\n${D(e).trim()}\n\n`]:[D(e)]:[n(e)]))(e(r)).join(``).replace(/[ \t]+/g,` `).split(/\n{2,}/).map(e=>e.trim()).filter(Boolean).join(`

`)}function k(n,r){let i=(e,t)=>!r&&Object.keys(e.attrs).length===0&&(t===0?e.tag===`p`:t===1&&e.tag===`br`),a=(e,n)=>e.some(e=>t(e)&&(!i(e,n)||a(e.children,n+1)));return a(e(n),0)}function A(e,t){return t?f(e.replace(/\s+/g,` `).trim()):e.split(/\n\s*\n/).map(e=>e.trim()).filter(Boolean).map(e=>`<p>${f(e).replace(/\n/g,`<br>`)}</p>`).join(``)}var j=[{namespace:_,locale:`en`,messages:{"help.title":`Help for students`,"help.hints":`Hints`,"help.hintsNote":`Students ask for them one at a time, in this order. A cost is the share of the question's points a student loses for using that hint.`,"help.hintN":`Hint {n}`,"help.cost":`Cost (% of the points)`,"help.costN":`Hint {n}: cost (% of the points)`,"help.addHint":`Add a hint`,"help.up":`Up`,"help.down":`Down`,"help.upN":`Move hint {n} up`,"help.downN":`Move hint {n} down`,"help.removeN":`Remove hint {n}`,"help.drag":`Drag to reorder`,"help.explanationNote":`Students open it under "Why?" once their answer is checked. Leave it empty for none.`,"help.feedbackNote":`Shown after a check, by the verdict. Leave a text empty for none.`,"help.formatted":`This text has formatting. A change in this field keeps only the text.`}},{namespace:_,locale:`pl`,messages:{"help.title":`Pomoc dla ucznia`,"help.hints":`Podpowiedzi`,"help.hintsNote":`Uczeń prosi o nie po kolei, w tej kolejności. Koszt to część punktów za to pytanie, którą uczeń traci, gdy użyje podpowiedzi.`,"help.hintN":`Podpowiedź {n}`,"help.cost":`Koszt (% punktów)`,"help.costN":`Podpowiedź {n}: koszt (% punktów)`,"help.addHint":`Dodaj podpowiedź`,"help.up":`W górę`,"help.down":`W dół`,"help.upN":`Przenieś podpowiedź {n} w górę`,"help.downN":`Przenieś podpowiedź {n} w dół`,"help.removeN":`Usuń podpowiedź {n}`,"help.drag":`Przeciągnij, aby zmienić kolejność`,"help.explanationNote":`Uczeń otwiera je pod „Dlaczego?”, gdy jego odpowiedź zostanie sprawdzona. Zostaw puste, jeśli nie ma.`,"help.feedbackNote":`Widać ją po sprawdzeniu, zależnie od wyniku. Zostaw tekst pusty, jeśli nie ma.`,"help.formatted":`Ten tekst ma formatowanie. Zmiana w tym polu zostawi sam tekst.`}}],M=null,N=(e,t)=>e.descriptor(t)?.manifest.graded===!0;function P(e,t,n){let r=t.getSelection(),i=r===null?null:t.getElement(r.id);if(r===null||i===null||!N(e,r.tag)){let e=n===`feedback`?`<astl-feedback when="correct"><p></p></astl-feedback>`:`<astl-${n}><p></p></astl-${n}>`;return t.insert(e),e}let a=w(i),o,s;if(n===`hint`)o={...a,hints:[...a.hints,{html:``,cost:null}]},s=`hint-${a.hints.length}`;else if(n===`explanation`)o={...a,explanation:a.explanation??``},s=`explanation`;else{let e=F.find(e=>a.feedback[e]===void 0)??`correct`;o={...a,feedback:{...a.feedback,[e]:a.feedback[e]??``}},s=`feedback-${e}`}return M={element:r.id,field:s},t.replaceElement(r.id,E(i,o)),null}var F=[`correct`,`incorrect`,`omitted`,`partial`],I=e=>{if(e===null)return`0`;let t=Number(e);return Number.isFinite(t)&&t>=0&&t<=1?String(Math.round(t*100)):``},L=e=>e.target.value,R=class extends g{static properties={...g.properties,element:{},inline:{type:Boolean}};static styles=[h,y`
      :host {
        display: block;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
      }
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      fieldset,
      .field {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend,
      label {
        padding: 0;
        font-weight: 600;
      }
      ol {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        padding: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-s);
      }
      li[data-over] {
        border-color: var(--astl-accent);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
      .handle {
        cursor: grab;
        user-select: none;
      }
      .cost {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        font-weight: 400;
      }
      .cost input {
        inline-size: 6em;
      }
      textarea {
        field-sizing: content;
        min-block-size: 3lh;
        resize: vertical;
      }
      .delete {
        color: var(--astl-danger);
      }
    `];#e=new Map;#t=null;constructor(){super(),this.element=null,this.inline=!1}willUpdate(e){super.willUpdate(e),e.has(`authoring`)&&this.authoring?.addMessages(j),e.has(`element`)&&this.#e.clear()}updated(){if(M===null||M.element!==this.element)return;let e=this.renderRoot.querySelector(`[data-help="${M.field}"]`);e!==null&&(M=null,e.focus())}#n(){let e=this.element===null?null:this.adapter?.getElement(this.element)??null;return e===null?null:{html:e,help:w(e)}}#r(e){let t=this.#n();if(t===null||this.element===null||this.adapter===null)return;let n=E(t.html,e(t.help));n!==t.html&&this.adapter.replaceElement(this.element,n)}#i(e,t){return this.#e.get(e)??O(t)}#a(e,t){return k(t,this.inline)?v`<p class="note" id=${`${e}-formatted`}>${this.t(`help.formatted`)}</p>`:null}#o(e,t){let n=L(t);return this.#e.set(e,n),A(n,this.inline)}#s(e){this.#e.delete(e),this.requestUpdate()}#c(e,t){this.#r(n=>{if(t<0||t>=n.hints.length||e===t)return n;let r=[...n.hints],[i]=r.splice(e,1);return i!==void 0&&r.splice(t,0,i),{...n,hints:r}}),this.#e.clear()}#l(e,t){let n=e.hints[t],i=t+1,a=`hint-${t}`,o=t===e.hints.length-1,s=this.#a(a,n.html),c=(e,t)=>{this.#t!==null&&(e.preventDefault(),e.currentTarget.toggleAttribute(`data-over`,t))};return v`<li
      @dragover=${e=>c(e,!0)}
      @dragleave=${e=>c(e,!1)}
      @drop=${e=>{c(e,!1),this.#t!==null&&this.#c(this.#t,t),this.#t=null}}
    >
      <div class="row">
        <span
          class="handle"
          draggable="true"
          aria-hidden="true"
          title=${this.t(`help.drag`)}
          @dragstart=${e=>{this.#t=t,e.dataTransfer?.setData(`text/plain`,String(i))}}
          @dragend=${()=>{this.#t=null}}
          >⠿</span
        >
        <label for=${a}>${this.t(`help.hintN`,{n:i})}</label>
      </div>
      <textarea
        id=${a}
        data-help=${a}
        dir="auto"
        aria-describedby=${s===null?b:`${a}-formatted`}
        .value=${r(this.#i(a,n.html))}
        @input=${e=>{let n=this.#o(a,e);this.#r(e=>({...e,hints:e.hints.map((e,r)=>r===t?{...e,html:n}:e)}))}}
        @change=${()=>this.#s(a)}
      ></textarea>
      ${s??b}
      <div class="row">
        <label class="cost">
          ${this.t(`help.cost`)}
          <input
            type="number"
            aria-label=${this.t(`help.costN`,{n:i})}
            min="0"
            max="100"
            step="5"
            inputmode="numeric"
            data-help=${`cost-${t}`}
            .value=${r(I(n.cost))}
            @change=${e=>{let n=Number(L(e));if(!Number.isFinite(n)||n<0||n>100)return;let r=n===0?null:String(Math.round(n)/100);this.#r(e=>({...e,hints:e.hints.map((e,n)=>n===t?{...e,cost:r}:e)}))}}
          />
        </label>
        <button type="button" aria-label=${this.t(`help.upN`,{n:i})} aria-disabled=${String(t===0)}
          @click=${()=>this.#c(t,t-1)}>${this.t(`help.up`)}</button>
        <button type="button" aria-label=${this.t(`help.downN`,{n:i})} aria-disabled=${String(o)}
          @click=${()=>this.#c(t,t+1)}>${this.t(`help.down`)}</button>
        <button type="button" class="delete" aria-label=${this.t(`help.removeN`,{n:i})}
          @click=${()=>{this.#e.clear(),this.#r(e=>({...e,hints:e.hints.filter((e,n)=>n!==t)})),M={element:this.element??``,field:e.hints.length>1?`hint-${Math.max(0,t-1)}`:`add-hint`}}}>${this.t(`inspector.remove`)}</button>
      </div>
    </li>`}#u(e,t,n,i){let a=this.#a(e,n??``);return v`<div class="field">
      <label for=${e}>${t}</label>
      <textarea
        id=${e}
        data-help=${e}
        dir="auto"
        aria-describedby=${a===null?b:`${e}-formatted`}
        .value=${r(this.#i(e,n??``))}
        @input=${t=>{let n=this.#o(e,t);i(n===``?null:n)}}
        @change=${()=>this.#s(e)}
      ></textarea>
      ${a??b}
    </div>`}render(){let e=this.#n();if(e===null||this.authoring===null)return b;let{help:t}=e,{lang:n,dir:r}=this.ui;return v`<section class="kit" part="help" lang=${n} dir=${r} aria-labelledby="help-title">
      <h3 id="help-title">${this.t(`help.title`)}</h3>
      <fieldset aria-describedby="hints-note">
        <legend>${this.t(`help.hints`)}</legend>
        <p class="note" id="hints-note">${this.t(`help.hintsNote`)}</p>
        ${t.hints.length===0?b:v`<ol>${t.hints.map((e,n)=>this.#l(t,n))}</ol>`}
        <div class="row">
          <button type="button" data-help="add-hint"
            @click=${()=>{M={element:this.element??``,field:`hint-${t.hints.length}`},this.#r(e=>({...e,hints:[...e.hints,{html:``,cost:null}]}))}}>${this.t(`help.addHint`)}</button>
        </div>
      </fieldset>
      ${this.#u(`explanation`,this.t(`insert.explanation`),t.explanation,e=>this.#r(t=>({...t,explanation:e})))}
      <p class="note">${this.t(`help.explanationNote`)}</p>
      <fieldset aria-describedby="feedback-note">
        <legend>${this.t(`insert.feedback`)}</legend>
        <p class="note" id="feedback-note">${this.t(`help.feedbackNote`)}</p>
        ${s.map(e=>this.#u(`feedback-${e}`,this.t(`help.when.${e}`),t.feedback[e],t=>this.#r(n=>{let r={...n.feedback};return t===null?delete r[e]:r[e]=t,{...n,feedback:r}})))}
      </fieldset>
    </section>`}};export{R as AstlHelpForm,P as addHelp};