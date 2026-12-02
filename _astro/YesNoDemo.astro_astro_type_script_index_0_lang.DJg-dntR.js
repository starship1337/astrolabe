import{C as e,a as t,b as n,d as r,r as i,w as a,y as o}from"./theme.wle-rPd7.js";import{a as s,l as c,n as l}from"./lit.WKJhnEqa.js";import{t as u}from"./live.DQb9NgJN.js";var d={tag:`acme-yes-no`,version:1,display:`block`,graded:!0,attributes:[{name:`answer`,type:`enum`,values:[`yes`,`no`],visibility:`private`,required:!0}],children:[{tag:`acme-statement`,visibility:`public`,content:`inline`,min:1,max:1,attributes:[]}],scoring:{default:`all`,modes:{all:`all-correct`}},variants:null,slotKinds:[`choice`],issues:[],messages:`acme.yes-no`,a11y:{pattern:`radiogroup`,keys:[`Tab`,`ArrowUp`,`ArrowDown`]},cssParts:[`statement`,`option`]},f={"editor.label":`Yes or no`,"editor.description":`The student answers a statement with yes or no.`,"editor.answer":`Correct answer`,"editor.value.answer.yes":`Yes`,"editor.value.answer.no":`No`,"template.statement":`Type the statement`},p={"ui.yes":`Yes`,"ui.no":`No`,"ui.solution":`Correct answer: {answer}`},m={manifest:d,messages:[{namespace:`acme.yes-no`,locale:`en`,messages:{...p,...f}}],validate(){},slots(t,n){let r=e(t,`answer`,[`yes`,`no`],`yes`);return[{id:n.opaque(),kind:`choice`,key:{correct:r}}]},toView(e,t){return a(e,d,t)}},h=[{namespace:`acme.yes-no`,locale:`en`,messages:p}],g={manifest:d,element:class extends r{static manifest=d;static messages=h;static styles=[n,c`
      fieldset {
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      label {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
      }
    `];render(){let e=this.verdict,t=this.solutionValue;return s`<fieldset part="statement">
      <legend><slot></slot></legend>
      ${[`yes`,`no`].map(e=>s`<label part="option">
            <input
              type="radio"
              name="answer"
              .checked=${this.value===e}
              ?disabled=${this.disabled}
              @change=${()=>this.updateValue(e)}
            />
            ${this.t(`ui.${e}`)}
          </label>`)}
      ${e===null?l:o(e,(e,t)=>this.t(e,t))}
      ${t===null?l:s`<p>${this.t(`ui.solution`,{answer:this.t(`ui.${t}`)})}</p>`}
    </fieldset>`}},messages:h};u([...i,m],[...t,g]);