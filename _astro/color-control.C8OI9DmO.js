import{L as e}from"./theme.wle-rPd7.js";import{a as t,l as n,n as r,u as i}from"./lit.WKJhnEqa.js";var a=Array.from({length:8},(e,t)=>t+1),o=n`
  .swatches {
    display: grid;
    grid-template-columns: repeat(4, minmax(var(--astl-target-min), 1fr));
    gap: var(--astl-space-1);
    max-inline-size: 16rem;
  }
  button.swatch {
    position: relative;
    justify-content: center;
    padding: 0;
    border-color: var(--astl-outline);
    forced-color-adjust: none;
  }
  button.swatch[aria-pressed='true'] {
    outline: var(--astl-focus-width) solid var(--astl-ink);
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  button.swatch[aria-pressed='true']::after {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: 50%;
    border: var(--astl-outline-width) solid var(--astl-ink);
    background: var(--astl-surface);
  }
  .custom {
    display: grid;
    grid-template-columns: var(--astl-target-min) minmax(0, 1fr);
    gap: var(--astl-space-2);
    align-items: end;
    margin-block-start: var(--astl-space-2);
  }
  .custom label {
    display: block;
    grid-column: 1 / -1;
    font-weight: 600;
  }
  .custom input[type='color'] {
    padding: var(--astl-outline-width);
  }
  .color-none {
    margin-block-start: var(--astl-space-2);
  }
  .color-error {
    margin: var(--astl-space-2) 0 0;
    padding: var(--astl-space-2);
    border-inline-start: var(--astl-space-1) solid var(--astl-danger);
    background: var(--astl-danger-soft);
  }
  ${i(a.flatMap(e=>[`button.swatch[data-n='${e}'] { background: var(--astl-palette-${e}); }`,`button.swatch[data-n='${e}'][data-soft] { background: var(--astl-palette-${e}-soft); }`]).join(`
`))}
`;function s(t){let n=t==null?null:e(t);if(n===null)return null;let r=e=>Math.round(e).toString(16).padStart(2,`0`);return`#${r(n[0])}${r(n[1])}${r(n[2])}`}var c=e=>{let t=/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(e.trim());return t===null?null:`#${t[1].toLowerCase()}`};function l(e){let{id:n,value:i,t:o,invalid:l,ground:u=!1}=e,d=s(i),f=e=>`var(--astl-palette-${e}${u?`-soft`:``})`;return t`<div class="swatches" role="group" aria-label=${o(`style.color.theme`)}>
      ${a.map(n=>t`<button
          type="button"
          class="swatch"
          data-n=${n}
          ?data-soft=${u}
          data-color=${f(n)}
          title=${o(`style.color.swatch`,{n})}
          aria-label=${o(`style.color.swatch`,{n})}
          aria-pressed=${String(i===f(n))}
          @click=${()=>e.pick(f(n))}
        ></button>`)}
    </div>
    <div class="custom">
      <label for="${n}-hex">${o(`style.color.custom`)}</label>
      <input
        type="color"
        aria-label=${o(`style.color.picker`)}
        .value=${d??`#000000`}
        @change=${t=>e.pick(t.target.value)}
      />
      <input
        id="${n}-hex"
        type="text"
        spellcheck="false"
        autocomplete="off"
        placeholder="#rrggbb"
        .value=${d??``}
        aria-invalid=${l?`true`:r}
        aria-describedby=${l?`${n}-error`:r}
        @change=${t=>{let n=t.target.value,r=c(n);r===null?n.trim()===``?e.pick(null):e.refuse():e.pick(r)}}
        @keydown=${e=>{e.key===`Enter`&&(e.preventDefault(),e.target.dispatchEvent(new Event(`change`,{bubbles:!0})))}}
      />
    </div>
    <div role="alert">${l?t`<p class="color-error" id="${n}-error">${o(`style.color.invalid`)}</p>`:r}</div>
    <button type="button" class="color-none" aria-disabled=${i===null?`true`:r} @click=${()=>{i!==null&&e.pick(null)}}>
      ${o(`style.color.none`)}
    </button>`}export{o as n,l as t};