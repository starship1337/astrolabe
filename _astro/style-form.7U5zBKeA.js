import{A as e,F as t,N as n,j as r,s as i,z as a}from"./theme.wle-rPd7.js";import{c as o,g as s,l as c}from"./textarea.DdcOvKsC.js";import{a as l,l as u,n as d}from"./lit.WKJhnEqa.js";import{n as f,o as p,r as m,t as h}from"./style-placing.DnHsBVyK.js";import{t as g}from"./style-messages.DhMQzgV_.js";import{n as _,t as v}from"./color-control.C8OI9DmO.js";var y={kind:`font`,property:`font-family`},b={kind:`number`,property:`width`,unit:`%`,min:1,max:100},x={kind:`position`,property:`position`},S=[y,{kind:`number`,property:`font-size`,unit:`px`,min:10,max:96},{kind:`select`,property:`font-weight`,options:[`normal`,`bold`]},{kind:`select`,property:`font-style`,options:[`normal`,`italic`]},{kind:`color`,property:`color`},{kind:`select`,property:`text-align`,options:[`start`,`center`,`end`,`justify`]},{kind:`number`,property:`line-height`,unit:``,min:.8,max:4,step:.05}],C=[{kind:`color`,property:`background-color`},{kind:`number`,property:`border-width`,unit:`px`,min:0,max:16},{kind:`select`,property:`border-style`,options:[`none`,`solid`,`dashed`,`dotted`,`double`]},{kind:`color`,property:`border-color`},{kind:`number`,property:`border-radius`,unit:`px`,min:0,max:128}],w=[{kind:`number`,property:`padding`,unit:`px`,min:0,max:64},{kind:`number`,property:`margin-block-start`,unit:`px`,min:0,max:128},{kind:`number`,property:`margin-block-end`,unit:`px`,min:0,max:128}],T=(e,t)=>{let n=[`text`,S],r=[`box`,C],i=[`spacing`,w],a=[`size`,[x,b]];switch(e){case`picture`:return t?[r]:[a,r];case`figure`:return[a,r,i,n];case`layout`:return[[`size`,[{kind:`number`,property:`gap`,unit:`px`,min:0,max:64},{kind:`select`,property:`align-items`,options:[`stretch`,`start`,`center`,`end`]}]],r,i,n];case`column`:return[[`size`,[{kind:`number`,property:`flex-grow`,unit:``,min:0,max:12}]],r,i,n];case`component`:return[n,r,i,a];case`named`:case`block`:return[n,r,i,[`size`,[b]]];default:return[n,r,i]}};function E(e,t){return e.length>2e3?[{name:`style`,reason:`length`}]:t.map(e=>({name:e,reason:r.includes(e)?`value`:/^-{0,2}[a-z][a-z-]*$/.test(e)?`property`:`text`}))}var D=(e,t)=>{let n=/^(\d*\.?\d+)([a-z%]*)$/.exec(e??``);if(n===null)return null;let[,r,i]=n;return i===t||r===`0`||t===``&&i===``?r:null},O=class extends c{static properties={...c.properties,target:{},rule:{attribute:!1}};static styles=[o,_,u`
      .form {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      details {
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      summary {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        padding-block: calc((var(--astl-target-min) - 1lh) / 2);
        padding-inline: var(--astl-space-3);
        font-weight: 600;
        cursor: pointer;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr));
        gap: var(--astl-space-3);
        padding: var(--astl-space-3);
        padding-block-start: var(--astl-space-1);
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .field.wide,
      .fields > fieldset {
        grid-column: 1 / -1;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: 0;
        min-inline-size: 0;
      }
      legend,
      label {
        padding: 0;
        font-weight: 600;
      }
      legend {
        margin-block-end: var(--astl-space-1);
      }
      .unit {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .unit span {
        flex: none;
        color: var(--astl-ink-muted);
      }
      textarea {
        font-family: var(--astl-font-mono, monospace);
        font-size: var(--astl-size-small);
      }
      .refused {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .refused ul {
        gap: var(--astl-space-1);
      }
      .save {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: var(--astl-space-2);
        align-items: end;
      }
      .save label {
        grid-column: 1 / -1;
      }
      .layout {
        flex-direction: row;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
      .layout [role='alert'] {
        flex-basis: 100%;
      }
    `];#e=[];#t=!1;#n=new Set;#r=null;#i=``;#a=``;#o=!1;constructor(){super(),this.target=null,this.rule=null}cursorChanged(){this.requestUpdate()}willUpdate(e){super.willUpdate(e),e.has(`authoring`)&&this.authoring?.addMessages(g);let t=this.rule===null?this.#c()?.kind??``:`rule ${this.rule.name??this.rule.for}`;t!==this.#a&&(this.#o=!1,this.#e=[],this.#r=null,this.#n.clear()),this.#a=t}updated(e){if(super.updated(e),!this.#t)return;this.#t=!1;let t=this.renderRoot.querySelector(`#own-refused`);t?.closest(`details`)?.setAttribute(`open`,``),t?.scrollIntoView({block:`nearest`})}#s(){return this.adapter?.style??null}#c(){let e=this.#s()?.state().targets??[];return(this.target===null?e[0]:e.find(e=>e.kind===this.target))??null}#l(){let e=this.rule;return e===null?null:this.#s()?.rules().find(t=>e.name===void 0?t.for===e.for:t.name===e.name)??{...e.name===void 0?{}:{name:e.name},...e.for===void 0?{}:{for:e.for},style:``}}#u(e){let r=this.#s();if(r===null)return;let i=this.#l();if(i!==null){let o=new Set(Object.keys(e)),s=n(Object.entries(e).flatMap(([e,t])=>t===null?[]:[`${e}: ${t}`]).join(`; `)).declarations,c=a(t(n(i.style).declarations.filter(([e])=>!o.has(e)),s));r.setRule({...i,style:c})}else{let t=this.#c();t!==null&&r.setTarget(t.kind,e)}this.#e=[],this.#r=null,this.requestUpdate()}#d(e,t){if(t!==null){let{removed:r}=n(`${e}: ${t}`);if(r.length>0){this.#e=E(``,r),this.#t=!0,this.requestUpdate();return}}this.#u({[e]:t})}#f(e){let t=this.#s();if(t===null)return;let r=n(e),i=this.#l();if(i!==null)t.setRule({...i,style:r.style});else{let e=this.#c();e!==null&&t.replaceTarget(e.kind,r.style)}this.#e=E(e,r.removed),this.#t=this.#e.length>0,this.#r=null,this.requestUpdate()}#p(e){return this.t(`style.field.${e.property}`)}#m(e,t,r,a){let o=`${a}-${e.property}`,s=this.#p(e),c=t.get(e.property);switch(e.kind){case`number`:{let t=D(c,e.unit);return l`<div class="field" part="field">
          <label for=${o} part="label">${s}</label>
          <div class="unit">
            <input
              id=${o}
              type="number"
              inputmode="decimal"
              data-property=${e.property}
              min=${e.min}
              max=${e.max}
              step=${e.step??1}
              placeholder=${t===null?c??``:``}
              .value=${i(t??``)}
              @change=${t=>{let i=t.target.value.trim();e.property===`width`&&i!==``&&n(`width: ${i}%`).removed.length===0?this.#u(p(r,Number(i))):this.#d(e.property,i===``?null:`${i}${e.unit}`)}}
            />
            ${e.unit===``?d:l`<span aria-hidden="true">${e.unit}</span>`}
          </div>
        </div>`}case`select`:return l`<div class="field" part="field">
          <label for=${o} part="label">${s}</label>
          <select
            id=${o}
            data-property=${e.property}
            .value=${i(c??``)}
            @change=${t=>{let n=t.target.value;this.#d(e.property,n===``?null:n)}}
          >
            <option value="">${this.t(`toolbar.default`)}</option>
            ${e.options.map(e=>l`<option value=${e} ?selected=${e===c}>${this.t(`style.value.${e}`)}</option>`)}
          </select>
        </div>`;case`font`:{let t=this.authoring?.fonts??[],n=c!==void 0&&!t.some(e=>e.stack===c);return l`<div class="field wide" part="field">
          <label for=${o} part="label">${s}</label>
          <select
            id=${o}
            data-property=${e.property}
            .value=${i(c??``)}
            @change=${t=>{let n=t.target.value;this.#d(e.property,n===``?null:n)}}
          >
            <option value="">${this.t(`toolbar.default`)}</option>
            ${t.map(e=>l`<option value=${e.stack} ?selected=${e.stack===c}>${e.name}</option>`)}
            ${n?l`<option value=${c} selected>${c}</option>`:d}
          </select>
        </div>`}case`position`:{let e=m(r);return l`<div class="field wide" part="field">
          <label for=${o} part="label">${s}</label>
          <select
            id=${o}
            data-property="position"
            .value=${i(e)}
            @change=${e=>{let t=e.target.value;this.#u(f(t,r,this.#c()?.kind===`figure`))}}
          >
            ${h.map(t=>l`<option value=${t} ?selected=${t===e}>${this.t(`style.position.${t}`)}</option>`)}
          </select>
        </div>`}case`color`:return l`<fieldset part="field" data-property=${e.property}>
          <legend part="label">${s}</legend>
          ${v({id:o,value:c??null,t:(e,t)=>this.t(e,t),invalid:this.#n.has(e.property),ground:e.property===`background-color`,pick:t=>{this.#n.delete(e.property),this.#d(e.property,t)},refuse:()=>{this.#n.add(e.property),this.requestUpdate()}})}
        </fieldset>`}}#h(){return this.#e.length===0?d:l`<div class="refused" id="own-refused">
      <ul>
        ${this.#e.map(({name:t,reason:n})=>l`<li data-refused=${t}>${this.t(`style.refused.${n}`,{name:t,max:e})}</li>`)}
      </ul>
    </div>`}#g(e){let t=(this.#s()?.rules()??[]).filter(e=>e.name!==void 0),n=new Set(t.map(e=>e.name)),r=(this.authoring?.styles??[]).filter(e=>!n.has(e.name));return l`<details part="section" data-section="named">
      <summary>${this.t(`style.section.named`)}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="named" part="label">${this.t(`style.field.named`)}</label>
          <select
            id="named"
            .value=${i(e.className??``)}
            @change=${t=>{let n=t.target.value,i=r.find(e=>e.name===n);i===void 0?this.#s()?.setClass(e.kind,n===``?null:n):this.#s()?.setClass(e.kind,n,{name:n,label:i.label,style:i.style}),this.requestUpdate()}}
          >
            <option value="">${this.t(`style.named.none`)}</option>
            ${t.map(t=>l`<option value=${t.name??``} ?selected=${t.name===e.className}>${t.label??t.name}</option>`)}
            ${r.length===0?d:l`<optgroup label=${this.t(`toolbar.readyStyles`)}>
                  ${r.map(t=>l`<option value=${t.name} ?selected=${t.name===e.className}>${t.label}</option>`)}
                </optgroup>`}
          </select>
        </div>
        <div class="save field wide">
          <label for="save-label" part="label">${this.t(`style.save.label`)}</label>
          <input
            id="save-label"
            type="text"
            autocomplete="off"
            .value=${this.#i}
            @input=${e=>{this.#i=e.target.value}}
            @keydown=${t=>{t.key===`Enter`&&(t.preventDefault(),this.#_(e))}}
          />
          <button type="button" data-save @click=${()=>this.#_(e)}>${this.t(`style.save`)}</button>
        </div>
      </div>
    </details>`}#_(e){let t=this.#i.trim();t===``?this.renderRoot.querySelector(`#save-label`)?.focus():(this.#s()?.saveRule(e.kind,t)!==null&&(this.#i=``),this.requestUpdate())}#v(e){this.#o=!1,this.#s()?.editLayout?.(e),this.requestUpdate()}#y(){let e=this.#s(),t=e?.layout?.()??null;if(e?.editLayout===void 0||t===null)return d;let n=this.#o;return l`<details open part="section" data-section="layout">
      <summary>${this.t(`layout.section`)}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="layout-shape" part="label">${this.t(`layout.change`)}</label>
          <select
            id="layout-shape"
            @change=${e=>{let t=e.target.value;t!==``&&this.#v(t)}}
          >
            ${t.shape===null?l`<option value="" selected>${this.t(`layout.other`)}</option>`:d}
            ${s.map(e=>l`<option value=${e} ?selected=${e===t.shape}>
                  ${this.t(`insert.layout.${e}`)}
                </option>`)}
          </select>
        </div>
        <div class="layout wide field" role="group" aria-label=${this.t(`layout.section`)}>
          ${n?l`<span role="alert">${this.t(`layout.confirm`)}</span>
                  <button type="button" @click=${()=>this.#v(`delete`)}>
                    ${this.t(`layout.confirmDelete`)}
                  </button>
                  <button
                    type="button"
                    data-cancel
                    @click=${()=>{this.#o=!1,this.requestUpdate()}}
                  >
                    ${this.t(`layout.cancel`)}
                  </button>`:l`<button type="button" @click=${()=>this.#v(`unwrap`)}>
                    ${this.t(`layout.unwrap`)}
                  </button>
                  <button
                    type="button"
                    @click=${()=>{t.empty?this.#v(`delete`):(this.#o=!0,this.requestUpdate(),this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-cancel]`)?.focus()))}}
                  >
                    ${this.t(`layout.delete`)}
                  </button>`}
        </div>
      </div>
    </details>`}render(){let e=this.#s();if(this.authoring===null)return d;let{lang:t,dir:r}=this.ui,a=this.#l(),o=a===null?this.#c():null;if(e===null||a===null&&o===null)return l`<p class="note" lang=${t} dir=${r}>${this.t(`style.form.none`)}</p>`;let s=a?.style??o?.style??``,c=new Map(n(s).declarations),u=o?.kind===`picture`&&e.state().targets.some(e=>e.kind===`figure`),f=a===null?o?.kind:a.name===void 0?a.for===`img`?`picture`:`tag`:`named`,p=T(f,u),m=this.#r??s,h=o?.kind===`layout`;return l`<div class="form" part="root" lang=${t} dir=${r} data-kind=${f}>
      ${h?this.#y():d}
      ${p.map(([e,t],n)=>l`<details ?open=${n===0&&!h} part="section" data-section=${e}>
          <summary>${this.t(`style.section.${e}`)}</summary>
          <div class="fields">${t.map(t=>this.#m(t,c,s,e))}</div>
        </details>`)}
      ${o===null?d:this.#g(o)}
      <details ?open=${!h} part="section" data-section="own">
        <summary>${this.t(`style.section.own`)}</summary>
        <div class="fields">
          <div class="field wide" part="field">
            <label for="own" part="label">${this.t(`style.field.own`)}</label>
            <textarea
              id="own"
              rows="3"
              spellcheck="false"
              placeholder="background-color: #fff3cd; padding: 12px"
              aria-describedby=${this.#e.length>0?`own-refused`:d}
              .value=${i(m)}
              @change=${e=>this.#f(e.target.value)}
            ></textarea>
            <div role="alert">${this.#h()}</div>
          </div>
        </div>
      </details>
    </div>`}};export{O as AstlStyleForm};