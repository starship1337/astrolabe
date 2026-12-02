const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/source-view.CKuY3gkl.js","_astro/theme.wle-rPd7.js","_astro/policy.jRUPSThB.js","_astro/content.C7ewb-hw.js","_astro/format.CScn_lQl.js","_astro/help.ClQj7piB.js","_astro/lit.WKJhnEqa.js","_astro/preload-helper.DHhhL8Zf.js","_astro/tokens.CDKKe3zN.js","_astro/textarea.DdcOvKsC.js","_astro/scan.DyQFrl5m.js","_astro/messages.9xiYDvRT.js","_astro/surface.B0OJkhYD.js","_astro/style-placing.DnHsBVyK.js"])))=>i.map(i=>d[i]);
import{T as e,a as t,c as n,h as r,i,l as a,m as o,r as s,t as c,u as l}from"./theme.wle-rPd7.js";import{f as u,t as d}from"./policy.jRUPSThB.js";import{s as f}from"./format.CScn_lQl.js";import{m as p,n as m,p as h,t as g,u as _}from"./textarea.DdcOvKsC.js";import{n as v,t as y}from"./messages.9xiYDvRT.js";import{a as b,l as x,n as S,t as C,u as w}from"./lit.WKJhnEqa.js";import{t as T}from"./preload-helper.DHhhL8Zf.js";import{n as E}from"./tokens.CDKKe3zN.js";var D=a(class extends l{constructor(){super(...arguments),this.key=S}render(e,t){return this.key=e,t}update(e,[t,r]){return t!==this.key&&(n(e),this.key=t),r}});function O(e){let t=[`color-scheme: inherit;`,...[E.scale,E.themes.light,E.themeScale.light].flatMap(Object.keys).map(e=>`--astl-${e}: inherit;`)];return w(`${e} {\n${t.join(`
`)}\n}`)}var ee=[w(o(`:host`)),O(`astl-toolbar, astl-inspector, astl-issues, astl-preview, astl-picture-dialog`),x`
    :host {
      display: block;
      container-type: inline-size;
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    :host([hidden]) {
      display: none;
    }
  `,x`
    .layout {
      display: flex;
      flex-direction: column;
      gap: var(--astl-editor-layout-gap, var(--astl-space-4));
    }
    .work {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: var(--astl-space-4);
    }
    .surface,
    .side,
    .start,
    .end {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      min-inline-size: 0;
    }
    .surface {
      position: relative;
    }
    ::slotted(*) {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 100%;
    }
    .status {
      margin: 0;
      padding: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink-muted);
    }
  `,x`
    .side[hidden],
    .start[hidden],
    .end[hidden] {
      display: none;
    }
    .status.idle {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      padding: 0;
      border: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,x`
    .status-line {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 var(--astl-space-3);
      margin: 0;
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .counts {
      font-family: var(--astl-font-mono);
    }
    .counts span + span::before {
      content: '\\00b7' / '';
      margin-inline: var(--astl-space-1);
    }
    .ready {
      color: var(--astl-success);
      font-weight: 600;
    }
    .error {
      color: var(--astl-danger);
    }
  `,x`
    @container (min-inline-size: 48rem) {
      .work {
        display: flex;
      }
      .surface {
        flex: 3 1 0;
      }
      .side {
        flex: 2 1 0;
        min-inline-size: 18rem;
      }
      .start,
      .end {
        flex: none;
      }
      .side,
      .start,
      .end {
        position: sticky;
        inset-block-start: var(--astl-editor-sticky-top, var(--astl-space-4));
        max-block-size: calc(100dvh - var(--astl-editor-sticky-top, var(--astl-space-4)) - var(--astl-space-4));
        overflow-y: auto;
        padding: var(--astl-focus-width);
        margin: calc(-1 * var(--astl-focus-width));
      }
    }
  `],te=e=>`load`in e?e.tag:e.manifest.tag,k=null;function A(){return k??=Array.from(crypto.getRandomValues(new Uint8Array(16)),e=>e.toString(16).padStart(2,`0`)).join(``),k}function j(t,n){return e({components:n,secret:A(),slotKinds:[...t.slotKinds.values()],profile:t.profile,catalogs:t.catalogs,styleTemplates:[...t.styleTemplates.values()],...t.urlPolicy===null?{}:{urlPolicy:t.urlPolicy},...t.groundColors===null?{}:{groundColors:t.groundColors}})}var M={components:new Map,editors:new Map,elements:new Map,styleTemplates:new Map,slotKinds:new Map,catalogs:[],profile:{},urlPolicy:null,groundColors:null,uploadAsset:null,pickPicture:null,fonts:h,styles:p,featured:[],views:[],menuMessages:null},N=null;function P(){return N??={...M,engine:j(M,[]),version:0},N}var F=new Set;function I(e,t,n,r){let i=new Map(e);for(let e of t??[]){let t=n(e),a=i.get(t);if(a!==void 0&&a!==e)throw Error(`${r} ${t} is already registered`);i.set(t,e)}return i}function L(e){let t=N??{...M,version:0},n=e=>e.manifest.tag,r={components:I(t.components,e.components,n,`Component`),editors:I(t.editors,e.editors,n,`Editor descriptor`),elements:I(t.elements,e.elements,te,`Preview element`),styleTemplates:I(t.styleTemplates,e.styleTemplates,e=>e.name,`Style template`),slotKinds:I(t.slotKinds,e.slotKinds,e=>e.kind,`Slot kind`),catalogs:[...new Set([...t.catalogs,...e.catalogs??[]])],profile:{...t.profile,...e.profile},urlPolicy:e.urlPolicy??t.urlPolicy,groundColors:e.groundColors??t.groundColors,uploadAsset:e.uploadAsset??t.uploadAsset,pickPicture:e.pickPicture??t.pickPicture,fonts:e.fonts??t.fonts,styles:e.styles??t.styles,featured:e.featured??t.featured,views:e.views??t.views,menuMessages:e.menuMessages??t.menuMessages},i=[`components`,`editors`,`elements`,`styleTemplates`,`slotKinds`],a=e=>JSON.stringify(Object.entries(e).sort());if(N!==null&&i.every(e=>r[e].size===t[e].size)&&r.catalogs.length===t.catalogs.length&&r.urlPolicy===t.urlPolicy&&JSON.stringify(r.groundColors)===JSON.stringify(t.groundColors)&&r.uploadAsset===t.uploadAsset&&r.pickPicture===t.pickPicture&&r.menuMessages===t.menuMessages&&JSON.stringify(r.fonts)===JSON.stringify(t.fonts)&&JSON.stringify(r.styles)===JSON.stringify(t.styles)&&r.featured.join(` `)===t.featured.join(` `)&&JSON.stringify(r.views)===JSON.stringify(t.views)&&a(r.profile)===a(t.profile))return;let o=j(r,[...r.components.values()]);_({engine:o,descriptors:[...r.editors.values()],locale:`en`,fonts:r.fonts,styles:r.styles}),N={...r,engine:o,version:t.version+1};for(let e of F)e.requestUpdate()}function R(e,t,n){let r=e=>[...e.entries()].filter(([e])=>n===null||n.includes(e)).map(([,e])=>e);return _({engine:n===null?e.engine:j(e,r(e.components)),descriptors:r(e.editors),elements:r(e.elements),locale:t,catalogs:e.catalogs,styleTemplates:[...e.styleTemplates.values()],fonts:e.fonts,styles:e.styles,...e.urlPolicy===null?{}:{urlPolicy:e.urlPolicy},...e.uploadAsset===null?{}:{uploadAsset:e.uploadAsset},...e.pickPicture===null?{}:{pickPicture:e.pickPicture},...e.menuMessages===null?{}:{menuMessages:e.menuMessages}})}var z=[`light`,`dark`,`hc`,`auto`],B=`astl-editor-change`,V=`astl-editor-ready`,H=`astl-editor-view`,U=[`visual`,`source`],W=300,G=[`issues`,`inspector`],K={fromAttribute:e=>e===null?null:e.split(/\s+/).filter(e=>e!==``)},q={fromAttribute:e=>{try{return e===null?null:JSON.parse(e)}catch{return null}}},J=[`chevron`,`bold`,`italic`,`underline`,`link`,`bulleted`,`numbered`,`undo`,`redo`,`wrap`,`text`,`image`,`files`,`add`,`templates`],Y=`header: inspector-header, id: inspector-id, actions: inspector-actions, issue: inspector-issue, field: inspector-field, label: inspector-label, style: inspector-style`,X=null,Z=null,Q=class extends C{static properties={locale:{},components:{converter:K},featured:{converter:K},panels:{converter:K},view:{},views:{converter:q},theme:{},previewPolicy:{attribute:!1},adapter:{attribute:!1}};static styles=ee;#e=null;#t=null;#n=null;#r=!1;#i=!1;#a=null;#o=null;#s=0;#c=null;#l=()=>{};#u=new Promise(e=>{this.#l=e});#d={ask:e=>this.renderRoot.querySelector(`astl-picture-dialog`)?.ask(e)??Promise.resolve(null),refuse:()=>{this.#a={key:`picture.pasteRefused`},this.requestUpdate()},style:e=>{this.renderRoot.querySelector(`astl-toolbar`)?.openStyle(e)}};#f=e=>{this.#o=e};#p={start:!1,end:!1};#m=e=>{let t=e.target,n=t.name===`end`?`end`:`start`,r=t.assignedElements().length>0;this.#p[n]!==r&&(this.#p[n]=r,this.requestUpdate())};#h=null;#g=null;#_=[];#v=null;#y;#b=null;#x=null;constructor(){if(super(),this.locale=null,this.components=null,this.featured=null,this.panels=null,this.view=`visual`,this.views=null,this.theme=`auto`,this.previewPolicy=null,this.adapter=null,Object.hasOwn(this,`value`)){let e=this.value;delete this.value,typeof e==`string`&&(this.value=e)}}get value(){return this.adapter?.getSource()??this.#e??`<astl-doc lang="${this.authoring.locale}"></astl-doc>`}set value(e){this.adapter===null?this.#e=e:this.adapter.setSource(e)}get ready(){return this.#u}async preview(){await this.updateComplete,await this.renderRoot.querySelector(`astl-preview`)?.refresh()}get authoring(){let e=P(),t=this.#k(e),n=this.components,r=typeof n==`string`?n.split(/\s+/).filter(e=>e!==``):n,i=`${e.version}\n${t}\n${r===null?`*`:r.join(` `)}`;return this.#b?.key!==i&&(this.#b={key:i,authoring:R(e,t,r)}),this.#b.authoring}connectedCallback(){super.connectedCallback(),F.add(this),this.#t===!0&&this.#D(),this.#O()}disconnectedCallback(){super.disconnectedCallback(),F.delete(this),clearTimeout(this.#y),this.#c=null,this.#O();let e=this.#n;e!==null&&(this.#e=e.adapter.getSource(),e.destroy(),this.#n=null,this.adapter=null)}#S(){let e=this.views??P().views;return Array.isArray(e)?e:[]}#C(){return[...U,...this.#S().map(e=>e.name)].includes(this.view)?this.view:`visual`}#w(){let e=this.#g??this.#h??this.value,t=this.authoring.validate(e).issues.filter(e=>e.severity===`error`);return this.#_=t,t.length>0?(this.#a={key:`view.sourceErrors`,params:{n:t.length}},this.#s++,!1):(this.#g!==null&&Z?.formatHtml(this.#g)!==this.#h&&(this.value=this.#g),this.#g=null,!0)}#T(e){clearTimeout(this.#y),this.#y=setTimeout(()=>{let e=this.adapter;this.#v=e===null?null:this.authoring.outline(e.getSource()),this.requestUpdate()},e)}willUpdate(e){if(e.has(`theme`)&&(this.dataset.theme=this.#A()),e.has(`view`)){let t=e.get(`view`);t===`source`&&this.view!==`source`&&!this.#w()?this.view=`source`:this.view===`source`&&t!==`source`&&(this.#h=this.#g=null,this.#_=[],Z===null&&T(()=>import(`./source-view.CKuY3gkl.js`).then(e=>{Z=e,this.requestUpdate()},e=>console.error(e)),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11])))}let t=this.#n;if(t!==null&&this.adapter!==t.adapter&&(this.adapter===null&&(this.#e=t.adapter.getSource()),t.destroy(),this.#n=null),this.adapter!==null&&this.#n===null)this.#t=!1,this.#e!==null&&this.adapter.setSource(this.#e),this.#e=null;else if(this.adapter===null&&this.#n===null)this.isConnected&&(this.#t===null||e.has(`adapter`))&&this.#E();else if(this.#n!==null&&X!==null&&this.#n.authoring!==this.authoring){let e=this.#n.adapter.getSource();this.#n.destroy(),this.#n=X.createSurface(this,this.authoring,P().engine.manifests,e,this.#d,this.#f),this.adapter=this.#n.adapter}this.#O()}updated(e){e.has(`theme`)&&this.renderRoot.querySelector(`astl-preview`)?.requestUpdate();let t=this.adapter;t!==null&&t!==this.#c&&this.isConnected&&(this.#c=t,this.#T(0),this.#l(),this.dispatchEvent(new Event(V,{bubbles:!0,composed:!0})));let n=e.get(`view`);e.has(`view`)&&n!==void 0&&n!==this.view&&this.dispatchEvent(new CustomEvent(H,{detail:{view:this.view},bubbles:!0,composed:!0}))}#E(){document.readyState===`loading`?document.addEventListener(`DOMContentLoaded`,()=>this.requestUpdate(`adapter`),{once:!0}):(this.#t=this.querySelector(`:scope > [slot="surface"]`)===null,this.#t&&this.#D())}async#D(){if(!(this.#r||this.#n!==null)){this.#r=!0,this.#i=!1;try{if(X??=await T(()=>import(`./surface.B0OJkhYD.js`),__vite__mapDeps([12,1,2,3,4,5,6,7,8,10,9,11,13])),!this.isConnected||!this.#t||this.adapter!==null||this.#n!==null)return;this.#n=X.createSurface(this,this.authoring,P().engine.manifests,this.value,this.#d,this.#f),this.#e=null,this.adapter=this.#n.adapter}catch(e){this.#i=!0,console.error(e)}finally{this.#r=!1,this.requestUpdate()}}}#O(){let e=this.isConnected?this.adapter:null;(this.#x?.adapter??null)!==e&&(this.#x?.off(),this.#x=e===null?null:{adapter:e,off:e.onChange(()=>{let e=this.#o;this.#o=null,(this.#a!==null||e!==null)&&(this.#a=e,e!==null&&this.#s++,this.requestUpdate()),this.#T(W),this.dispatchEvent(new Event(B,{bubbles:!0,composed:!0}))})})}#k(e){let t=this.locale?[this.locale]:this.lang?[this.lang]:[...navigator.languages??[],navigator.language].filter(e=>!!e),n=[...v,...e.catalogs].filter(e=>e.namespace===y).map(e=>e.locale);return u(t,[...new Set(n)],`en`)}#A(){let e=this.theme;return e!==null&&z.includes(e)?e:`auto`}render(){let{authoring:e,adapter:t}=this,n=this.#A(),r=this.#i?{key:`surface.failed`}:this.#t&&t===null?{key:`surface.loading`}:this.#a,i=e.locale,a=e=>typeof e==`string`?e.split(/\s+/).filter(e=>e!==``):e,o=a(this.featured)??P().featured,s=(a(this.panels)??G).filter(e=>G.includes(e)),c=new Set([...J,...e.descriptors.flatMap(e=>[e.icon,...(e.templates??[]).map(t=>t.icon??e.icon)])]),l=[`toolbar: toolbar-bar`,`button: toolbar-button`,`icon-button: toolbar-icon-button`,`views: toolbar-views`,`view: toolbar-view`,`separator: toolbar-separator`,`icon: toolbar-icon`,`insert`,`menu: insert-menu`,`style-menu`,`style-colors`,`style-panel`].concat([...c].map(e=>`icon-${e}`)).join(`, `),u=r=>r===`issues`?b`<astl-issues part="issues" data-theme=${n} .authoring=${e} .adapter=${t}></astl-issues>`:b`<astl-inspector part="inspector" exportparts=${Y} data-theme=${n} .authoring=${e} .adapter=${t}></astl-inspector>`,p=(t,n)=>e.t(y,t,n),m=this.#C(),h=[...U.map(e=>({name:e,label:p(`view.${e}`)})),...this.#S()],g=m!==`visual`;return b`<div class=${s.length===0||g?`layout solo`:`layout`}>
      <astl-toolbar part="toolbar" exportparts=${l} data-theme=${n} .authoring=${e}
        .adapter=${t} .featured=${o} .views=${h} .view=${m}
        @astl-toolbar-view=${e=>{this.view=e.detail.view}}></astl-toolbar>
      ${this.#j()}
      <div class="work" part="work">
        <div class="start" part="start" ?hidden=${g||!this.#p.start}>
          <slot name="start" @slotchange=${this.#m}></slot>
        </div>
        <div class="surface" part="surface">
          ${g?S:b`<slot name="surface"></slot>`}
          ${m===`source`?this.#M():g?b`<slot name="view-${m}"></slot>`:S}
          <p class=${r===null?`status idle`:`status`} role="status" lang=${i} dir=${f(i)}
          >${D(this.#s,r===null?``:e.t(y,r.key,r.params))}</p>
          <astl-picture-dialog data-theme=${n} .authoring=${e}></astl-picture-dialog>
        </div>
        ${s.length===0?S:b`<div class="side" part="side" ?hidden=${g}>${s.map(u)}</div>`}
        <div class="end" part="end" ?hidden=${g||!this.#p.end}>
          <slot name="end" @slotchange=${this.#m}></slot>
        </div>
      </div>
      <astl-preview part="preview" data-theme=${n} .authoring=${e} .adapter=${t}
        .policy=${this.previewPolicy??d}></astl-preview>
    </div>`}#j(){let e=this.#v;if(e===null)return S;let{authoring:t}=this,n=(e,n)=>t.t(y,e,n),r=e.pages.reduce((e,t)=>e+t.components.length,0),i=e.errors===0,a=t.locale;return b`<p class="status-line" part="status-line" lang=${a} dir=${f(a)}>
      <span class="counts"><span>${n(`status.elements`,{n:r})}</span>${e.points===null?S:b`<span>${n(`surface.points`,{points:e.points})}</span>`}</span>
      <span class=${i?`ready`:`counts error`}>${i?n(`status.ready`):b`<span>${n(`status.errors`,{n:e.errors})}</span><span>${n(`status.warnings`,{n:e.warnings})}</span>`}</span>
    </p>`}#M(){let e=Z;return e===null?S:(this.#h??=e.formatHtml(this.value),e.renderSource(this.renderRoot,this.authoring,this.#g??this.#h,this.#_,e=>{this.#g=e}))}},$=`astl-editor`;function ne(e){let t=e.registry??customElements,n=t.get($);if(n!==void 0&&n!==Q)throw Error(`<${$}> is already defined by another class`);m(t),L(e),n===void 0&&t.define($,Q)}ne({components:s,editors:i,elements:t,styleTemplates:r});for(let e of document.querySelectorAll(`[data-docs-kit]`)){let t=e.querySelector(`astl-editor`),n=t?.querySelector(`textarea`);if(!t||!n)continue;let r=Number(n.dataset.caret??0);n.setSelectionRange(r,r),t.adapter=g(n),c(e=>{t.theme=e})}