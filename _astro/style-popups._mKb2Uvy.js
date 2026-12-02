import{_ as e}from"./textarea.DdcOvKsC.js";import{a as t,l as n,n as r}from"./lit.WKJhnEqa.js";import{n as i,t as a}from"./color-control.C8OI9DmO.js";var o=[10,11,12,14,16,18,20,24,28,32,36,48,72],s=[`start`,`center`,`end`,`justify`],c=[`1`,`1.15`,`1.5`,`2`],l=[[`0px`,`none`],[`8px`,`small`],[`16px`,`medium`],[`24px`,`large`]],u=n`
  ${i}
  .colors {
    inline-size: min(16rem, calc(100vw - 2 * var(--astl-space-4)));
  }
  .panel {
    inline-size: min(26rem, calc(100vw - 2 * var(--astl-space-4)));
    max-block-size: min(40rem, calc(100vh - 2 * var(--astl-space-4)));
  }
  .panel astl-style-rules::part(root) {
    padding: 0;
    border: 0;
  }
  .panel astl-style-rules::part(title) {
    display: none;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--astl-space-2);
    margin-block-end: var(--astl-space-2);
    font-weight: 600;
  }
`;function d(e,n,i,a,o){return t`<div
    id=${n}
    class="menu"
    popover="manual"
    role="menu"
    aria-label=${o}
    part="style-menu"
    @keydown=${e.menuKeydown}
  >
    ${i.map((e,n)=>t`<div class="menu-section" role="group" aria-label=${e.title??r}>
        ${e.title===void 0?r:t`<div class="menu-group" aria-hidden="true">${e.title}</div>`}
        ${e.choices.map(i=>t`<button
            type="button"
            role="menuitemradio"
            tabindex="-1"
            data-value=${i.value??``}
            aria-checked=${String(i.value===e.now)}
            data-font=${i.font??r}
            @click=${()=>a(i,n)}
          >
            ${i.label}
          </button>`)}
      </div>`)}
  </div>`}function f(e,n){let r=n===`color`?`color`:`background-color`;return t`<div
    id=${n}
    class="colors"
    popover="manual"
    role="dialog"
    aria-label=${e.t(`toolbar.${n}`)}
    part="style-colors"
    @keydown=${t=>{t.key===`Escape`&&(t.preventDefault(),e.close(!0))}}
    @focusout=${t=>{let n=t.relatedTarget;n!==null&&!t.currentTarget.contains(n)&&e.close(!1)}}
  >
    ${a({id:n,value:e.styles.text[r]??null,t:e.t,invalid:e.colorError,ground:n===`highlight`,pick:t=>e.setText({[r]:t}),refuse:e.refuseColor})}
  </div>`}function p(e,n){let{t:r,authoring:i,adapter:a}=e,o=r(n===`rules`?`style.rules.title`:`style.target.${n}`);return t`<div
    id="panel"
    class="panel"
    popover="manual"
    role="dialog"
    tabindex="-1"
    aria-label=${o}
    part="style-panel"
  >
    <div class="panel-head">
      <span>${o}</span>
      <button type="button" data-close @click=${()=>e.close(!0)}>${r(`style.close`)}</button>
    </div>
    ${n===`rules`?t`<astl-style-rules .authoring=${i} .adapter=${a}></astl-style-rules>`:t`<astl-style-form .authoring=${i} .adapter=${a} .target=${n}></astl-style-form>`}
  </div>`}function m(t){let{popup:n,styles:r,t:i,fonts:a,setText:u,setBlock:m}=t;if(typeof n==`object`)return p(t,n.panel);if(n===`color`||n===`highlight`)return f(t,n);let{text:h}=r,g={value:null,label:i(`toolbar.default`)},_=e(r.targets.find(e=>e.kind===`block`)?.style??``),v=e=>e===void 0?null:String(Number.parseFloat(e));if(n===`font`)return d(t,`font`,[{choices:[g,...a.map(e=>({value:e.stack,label:e.name,font:e.stack}))],now:h[`font-family`]??null}],e=>u({"font-family":e.value}),i(`toolbar.font.name`));if(n===`size`)return d(t,`size`,[{choices:[g,...o.map(e=>({value:`${e}px`,label:String(e)}))],now:h[`font-size`]??null}],e=>u({"font-size":e.value}),i(`toolbar.size.name`));if(n===`align`){let e=_.get(`text-align`);return d(t,`align`,[{choices:s.map(e=>({value:e,label:i(`toolbar.align.${e}`)})),now:e===`left`?`start`:e===`right`?`end`:e??`start`}],e=>m({"text-align":e.value===`start`?null:e.value}),i(`toolbar.align`))}return d(t,`spacing`,[{title:i(`toolbar.spacing.line`),choices:[g,...c.map(e=>({value:e,label:e}))],now:v(_.get(`line-height`))},{title:i(`toolbar.spacing.after`),choices:[g,...l.map(([e,t])=>({value:e,label:i(`toolbar.spacing.${t}`)}))],now:_.has(`margin-block-end`)?`${v(_.get(`margin-block-end`))}px`:null}],(e,t)=>m({[t===0?`line-height`:`margin-block-end`]:e.value}),i(`toolbar.spacing`))}export{m as stylePopup,u as stylePopupStyles};