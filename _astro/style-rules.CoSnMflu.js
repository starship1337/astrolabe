import{c as e,l as t,s as n}from"./textarea.DdcOvKsC.js";import{a as r,l as i,n as a}from"./lit.WKJhnEqa.js";import{a as o}from"./style-placing.DnHsBVyK.js";import{t as s}from"./style-messages.DhMQzgV_.js";var c=[[`paragraph`,`p`],[`heading`,`h3`],[`subheading`,`h4`],[`quote`,`blockquote`],[`list`,`li`],[`caption`,`figcaption`],[`picture`,`img`]],l=class extends t{static styles=[e,n(`astl-style-form`),i`
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      li.row {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .line > .name {
        flex: 1 1 8rem;
        justify-content: flex-start;
      }
      .line > .name::after {
        content: '';
        margin-inline-start: auto;
        border-block: 0.3em solid transparent;
        border-inline-start: 0.45em solid currentColor;
      }
      .line > .name[aria-expanded='true']::after {
        rotate: 90deg;
      }
      .line > input {
        flex: 1 1 8rem;
        inline-size: auto;
      }
      form {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: var(--astl-space-2);
        align-items: end;
      }
      form label {
        grid-column: 1 / -1;
        font-weight: 600;
      }
      .undo {
        align-self: flex-start;
      }
      .summary {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
    `];#e=null;#t=null;#n=``;willUpdate(e){super.willUpdate(e),e.has(`authoring`)&&this.authoring?.addMessages(s)}#r(){return this.adapter?.style??null}#i(e){this.#e=this.#e===e?null:e,this.requestUpdate()}#a(e){return r`<astl-style-form
      .authoring=${this.authoring}
      .adapter=${this.adapter}
      .rule=${e}
    ></astl-style-form>`}#o(){let e=this.#r(),t=this.#n.trim();if(e===null||t===``){this.renderRoot.querySelector(`#new-style`)?.focus();return}let n=new Set(e.rules().flatMap(e=>e.name??[])),r=o(t,n);e.setRule({name:r,label:t,style:``})&&(this.#n=``,this.#e=`name:${r}`),this.requestUpdate()}#s(e,t){if(this.#t!==e.name)return;let n=t.trim();n!==``&&this.#r()?.setRule({...e,label:n}),this.#t=null,this.requestUpdate()}#c(e){this.#r()?.removeRule({...e.name===void 0?{}:{name:e.name}}),this.#e===`name:${e.name}`&&(this.#e=null),this.requestUpdate(),this.updateComplete.then(()=>this.renderRoot.querySelector(`#new-style`)?.focus())}#l(e){let t=`name:${e.name}`,n=e.label??e.name??``,i=this.#e===t;return r`<li class="row" data-style=${e.name??``}>
      <div class="line">
        ${this.#t===e.name?r`<input
                type="text"
                aria-label=${this.t(`style.rules.renameField`,{label:n})}
                .value=${n}
                @change=${t=>this.#s(e,t.target.value)}
                @keydown=${t=>{t.key===`Enter`?(t.preventDefault(),this.#s(e,t.target.value)):t.key===`Escape`&&(t.preventDefault(),this.#t=null,this.requestUpdate())}}
              />`:r`<button
                type="button"
                class="name"
                data-edit
                aria-expanded=${String(i)}
                aria-label=${this.t(`style.rules.edit`,{label:n})}
                @click=${()=>this.#i(t)}
              >
                ${n}
              </button>`}
        <button
          type="button"
          data-rename
          aria-label=${this.t(`style.rules.rename`,{label:n})}
          @click=${()=>{this.#t=e.name??null,this.requestUpdate(),this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-style="${e.name}"] input`)?.select())}}
        >
          ${this.t(`style.rules.renameShort`)}
        </button>
        <button
          type="button"
          data-delete
          aria-label=${this.t(`style.rules.delete`,{label:n})}
          @click=${()=>this.#c(e)}
        >
          ${this.t(`style.rules.deleteShort`)}
        </button>
      </div>
      ${i?this.#a({...e.name===void 0?{}:{name:e.name}}):a}
    </li>`}render(){if(this.authoring===null)return a;let{lang:e,dir:t}=this.ui,n=this.#r();if(n===null)return r`<p class="note" lang=${e} dir=${t}>${this.t(`style.form.none`)}</p>`;let i=n.rules(),o=i.filter(e=>e.name!==void 0),s=i.length>=100;return r`<section class="kit" part="root" lang=${e} dir=${t} aria-labelledby="rules-title">
      <h2 class="title" id="rules-title" part="title">${this.t(`style.rules.title`)}</h2>
      <h3 id="tags-title">${this.t(`style.rules.tags`)}</h3>
      <ul role="list" aria-labelledby="tags-title">
        ${c.map(([e,t])=>{let n=`for:${t}`,o=this.#e===n,s=this.t(`style.tag.${e}`),c=i.find(e=>e.for===t)?.style;return r`<li class="row" data-for=${t}>
            <div class="line">
              <button
                type="button"
                class="name"
                data-edit
                aria-expanded=${String(o)}
                aria-label=${this.t(`style.rules.edit`,{label:s})}
                @click=${()=>this.#i(n)}
              >
                ${s}
              </button>
            </div>
            ${c===void 0?a:r`<span class="summary">${c}</span>`}
            ${o?this.#a({for:t}):a}
          </li>`})}
      </ul>
      <h3 id="named-title">${this.t(`toolbar.myStyles`)}</h3>
      ${o.length===0?r`<p class="note">${this.t(`style.rules.empty`)}</p>`:r`<ul role="list" aria-labelledby="named-title">${o.map(e=>this.#l(e))}</ul>`}
      <form
        @submit=${e=>{e.preventDefault(),this.#o()}}
      >
        <label for="new-style">${this.t(`style.rules.newLabel`)}</label>
        <input
          id="new-style"
          type="text"
          autocomplete="off"
          .value=${this.#n}
          @input=${e=>{this.#n=e.target.value}}
        />
        <button type="submit" data-add ?disabled=${s}>${this.t(`style.rules.add`)}</button>
      </form>
      ${this.adapter?.undo===void 0?a:r`<button
              type="button"
              class="undo"
              data-undo
              @click=${e=>{let t=e.currentTarget;this.adapter?.undo?.(),requestAnimationFrame(()=>t.focus()),this.requestUpdate()}}
            >
              ${this.t(`toolbar.undo`)}
            </button>`}
    </section>`}};export{l as AstlStyleRules};