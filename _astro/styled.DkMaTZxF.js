import{I as e,L as t,N as n,R as r}from"./theme.wle-rPd7.js";import{d as i}from"./content.C7ewb-hw.js";import{l as a}from"./lit.WKJhnEqa.js";import{n as o}from"./tokens.CDKKe3zN.js";var s=4.6,c=/#[0-9a-f]+|rgba?\([^()]*\)/g,l=/^[\d.]/,u=new Set([`width`,`max-width`,`inline-size`,`max-inline-size`]),d=e=>e===`background-color`||e===`box-shadow`?`--astl-author-ground`:`--astl-author-ink`,f=e=>t(e),p=f(o.themes.dark[`surface-raised`]),m=f(o.themes.dark.ink);function h([e,t,n]){let[r,i,a]=[e/255,t/255,n/255],o=Math.max(r,i,a),s=Math.min(r,i,a),c=(o+s)/2,l=o-s;return l===0?[0,0,c]:[o===r?((i-a)/l+6)%6:o===i?(a-r)/l+2:(r-i)/l+4,l/(1-Math.abs(2*c-1)),c]}function g([e,t,n],r){let i=t*Math.min(n,1-n),a=t=>{let r=(t+e*2)%12;return Math.round((n-i*Math.max(-1,Math.min(r-3,9-r,1)))*255)};return[a(0),a(8),a(4),r]}function _(e){let[t,n,r]=h(e);return g([t,n,1-r],e[3])}var v=(t,n)=>r(e(t,n),n);function y(e,t){if(v(e,t)>=s)return e;let[n,r,i]=h(e),a=t=>g([n,r,t],e[3]),o=+(v(a(1),t)>=v(a(0),t)),c=i;for(let e=0;e<8;e++){let e=(o+c)/2;v(a(e),t)>=s?o=e:c=e}return a(o)}var b=([e,t,n,r])=>{let i=[e,t,n].map(Math.round).join(`, `);return r===1?`rgb(${i})`:`rgba(${i}, ${r})`},x=(e,n)=>{let r=e.find(([e])=>e===n)?.[1];return r===void 0?null:t(r)};function S(t,n){let r=n.inked||x(t,`color`)!==null,i=x(t,`background-color`);if(i===null)return{ground:n.ground,inked:r};let a=e(_(i),n.ground);return{ground:r?a:y(a,m),inked:r}}function C(e,t,n){return e===`font-family`?t:e===`font-size`?l.test(t)?`clamp(0.625rem, ${t}, 6rem)`:t:u.has(e)?l.test(t)&&!t.endsWith(`%`)?`min(${t}, 100%)`:t:t.replace(c,t=>{let r=f(t),i=e===`color`?y(_(r),n.ground):e===`background-color`?n.ground:_(r);return`var(${d(e)}, light-dark(${t}, ${b(i)}))`})}function w(e){let t=new Map,r=new Map,a={ground:p,inked:!1};for(let o of Array.from(e.querySelectorAll(`[${i}]`))){let{declarations:e}=n(o.getAttribute(`data-astl-style`)??``);o.removeAttribute(i);let s=a;for(let e=o.parentElement;e!==null;e=e.parentElement){let t=r.get(e);if(t!==void 0){s=t;break}}let c=S(e,s);r.set(o,c),t.set(o,e.map(([e,t])=>[e,C(e,t,c)]))}return t}function T(e,t,n){let r=n.querySelectorAll(`*`);t.querySelectorAll(`*`).forEach((t,n)=>{for(let[i,a]of e.get(t)??[])r[n]?.style.setProperty(i,a)})}var E=a`
  .canvas {
    container-type: inline-size;
  }
  .canvas astl-doc,
  .canvas astl-page:not([hidden]) {
    display: flow-root;
  }
  .canvas astl-page {
    overflow-x: clip;
    overflow-clip-margin: var(--astl-space-5);
  }
  .canvas [style][hidden] {
    display: none !important;
  }
  .canvas [style] {
    box-sizing: border-box;
    max-inline-size: 100%;
  }
  .canvas astl-columns {
    display: flex;
    flex-wrap: wrap;
    clear: both;
    gap: var(--astl-space-4);
    margin-block-end: var(--astl-space-4);
  }
  .canvas astl-columns > astl-column {
    flex: 1 1 0;
    min-inline-size: min(10rem, 100%);
  }
  .canvas astl-columns > astl-column > :first-child {
    margin-block-start: 0;
  }
  .canvas astl-columns > astl-column > :last-child {
    margin-block-end: 0;
  }
  :host([data-theme='hc']) {
    --astl-author-ink: currentcolor;
    --astl-author-ground: transparent;
  }
  @container (max-inline-size: 30rem) {
    .canvas [style*='float'] {
      float: none !important;
      inline-size: auto !important;
    }
    .canvas [style*='margin']:not([style*='auto']) {
      margin-inline: 0 !important;
    }
    .canvas [style*='padding'] {
      padding-inline: min(var(--astl-space-3), 5%) !important;
    }
    .canvas img[style*='float'] {
      display: block;
    }
  }
`.styleSheet;function D(e){E!==void 0&&e instanceof ShadowRoot&&!e.adoptedStyleSheets.includes(E)&&(e.adoptedStyleSheets=[...e.adoptedStyleSheets,E])}export{D as adoptStyledSheet,T as applyStyles,w as takeStyles};