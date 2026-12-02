import{l as e}from"./lit.WKJhnEqa.js";var t=56,n=240,r=1.5,i=e`
  .root[data-spread] > * {
    max-inline-size: 1240px;
  }
  .root[data-spread] astl-doc {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--astl-space-5);
  }
  .root[data-spread] astl-doc > astl-page:not([hidden]) + astl-page:not([hidden]) {
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    padding-inline-start: var(--astl-space-5);
  }
`.styleSheet;function a(e){i!==void 0&&e instanceof ShadowRoot&&!e.adoptedStyleSheets.includes(i)&&(e.adoptedStyleSheets=[...e.adoptedStyleSheets,i])}function o(e,n){let r=e=>{n(e>=t*(Number.parseFloat(getComputedStyle(document.documentElement).fontSize)||16))},i=new ResizeObserver(([e])=>{e!==void 0&&r(e.contentRect.width)});return i.observe(e),r(e.clientWidth),i}function s(e,t,i){if(matchMedia(`(prefers-reduced-motion: reduce), (forced-colors: active)`).matches)return;let a=`translateX(${(i?-t:t)*r}rem)`;for(let t of e)t.animate([{opacity:0,transform:a},{opacity:1,transform:`none`}],{duration:n,easing:`ease-out`})}export{a as adoptBookSheet,s as turn,o as watchSpread};