import{D as e,H as t,O as n,U as r}from"./theme.wle-rPd7.js";import{a as i,i as a}from"./content.C7ewb-hw.js";import{a as o,s,t as c}from"./format.CScn_lQl.js";import{i as l,r as u}from"./textarea.DdcOvKsC.js";import{a as d,l as f}from"./lit.WKJhnEqa.js";var p=new Set([c,o,a,i,`ul`,`ol`,`blockquote`]),m=`  `,h=/^[\t\n\f\r ]*$/;function g(t){let r;try{r=e(t)}catch{return t}return r.some(_)?n(r):v(r,0)??n(r)}var _=e=>r(e)&&(e.tag===`plaintext`||e.children.some(_));function v(e,t){return e.some(e=>e.type===`text`&&!h.test(e.value))?null:e.filter(e=>r(e)).map(e=>m.repeat(t)+y(e,t)).join(`
`)}function y(e,i){let a=p.has(e.tag)&&e.children.some(e=>r(e))?v(e.children,i+1):null;if(a===null)return n([e]);let o=n([t(e.tag,e.attrs)]),s=`</${e.tag}>`;return`${o.slice(0,-s.length)}\n${a}\n${m.repeat(i)}${s}`}var b=f`
  .source {
    display: grid;
    gap: var(--astl-space-2);
  }
  .source textarea {
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: 24rem;
    field-sizing: content;
    padding: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: var(--astl-size-small) / 1.5 var(--astl-font-mono);
  }
  .source textarea:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
`;function x(e){let t=e.getRootNode(),n=[u.styleSheet,b.styleSheet];if(t.adoptedStyleSheets===void 0||n.includes(void 0))return;let r=n.filter(e=>e!==void 0&&!t.adoptedStyleSheets?.includes(e));r.length>0&&(t.adoptedStyleSheets=[...t.adoptedStyleSheets,...r])}function S(e,t,n,r,i){x(e);let a=t.locale;return d`<div class="source" part="source" lang=${a} dir=${s(a)}>
    <label for="source">${t.t(`astl.editor`,`view.sourceLabel`)}</label>
    <textarea id="source" dir="ltr" spellcheck="false" .value=${n} aria-invalid=${r.length>0}
      @input=${e=>i(e.target.value)}></textarea>
    ${l(r,t,null,n)}
  </div>`}export{g as formatHtml,S as renderSource};