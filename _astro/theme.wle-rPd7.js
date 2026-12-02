const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/styled.DkMaTZxF.js","_astro/content.C7ewb-hw.js","_astro/lit.WKJhnEqa.js","_astro/tokens.CDKKe3zN.js","_astro/help.Cw2t5D5t.js","_astro/policy.jRUPSThB.js","_astro/help.ClQj7piB.js","_astro/book.CY3Ijfan.js"])))=>i.map(i=>d[i]);
import{c as e,d as t,f as n,i as r,l as i,o as a,p as o,r as s,s as c,t as l,u}from"./policy.jRUPSThB.js";import{_ as d,a as f,b as p,c as m,d as h,f as g,g as _,h as v,i as ee,l as y,m as te,n as ne,o as b,p as re,r as ie,t as ae,u as oe,v as se,y as ce}from"./content.C7ewb-hw.js";import{a as le,c as ue,i as de,l as fe,n as pe,o as me,r as he,s as ge,t as _e}from"./format.CScn_lQl.js";import{a as ve,i as ye,r as be}from"./help.ClQj7piB.js";import{a as x,c as xe,i as Se,l as S,n as C,o as Ce,r as we,s as w,t as T,u as Te}from"./lit.WKJhnEqa.js";import{t as Ee}from"./preload-helper.DHhhL8Zf.js";import{n as De,t as Oe}from"./tokens.CDKKe3zN.js";var ke=Object.defineProperty,E=(e,t)=>{let n={};for(var r in e)ke(n,r,{get:e[r],enumerable:!0});return t||ke(n,Symbol.toStringTag,{value:`Module`}),n},Ae=`open`,je=2e3,Me=`true`;function Ne(e){return e===`open`?je:500}function Pe(e,t){let n=Ne(t);if(e.length<=n)return!0;if(e.length>2*n)return!1;let r=0;for(let t of e)if(++r>n)return!1;return!0}function Fe(e){if(typeof e!=`object`||!e||Array.isArray(e))return!1;let t=Object.entries(e);return t.length>2e3?!1:t.every(([e,t])=>e.length>0&&e.length<=200&&typeof t==`string`)}function D(e,t={},n=[]){return{type:`element`,tag:e,attrs:t,children:n}}function Ie(e){return{type:`text`,value:e}}function O(e,t){return e!==void 0&&e.type===`element`&&(t===void 0||e.tag===t)}function Le(e){if(e.type===`text`)return e.value;let t=``;for(let n of e.children)t+=Le(n);return t}function Re(e,t){return e.children.filter(e=>O(e,t))}function ze(e){if(typeof e!=`object`||!e)return!1;let t=e;return t.format===1&&typeof t.lang==`string`&&typeof t.viewHash==`string`&&typeof t.slots==`object`&&t.slots!==null&&Array.isArray(t.groups)&&Array.isArray(t.pages)&&(t.help===void 0||typeof t.help==`object`&&t.help!==null)}var Be=`astl.engine`,k={SOURCE_TOO_LARGE:`SOURCE_TOO_LARGE`,SOURCE_TOO_DEEP:`SOURCE_TOO_DEEP`,SOURCE_TOO_COMPLEX:`SOURCE_TOO_COMPLEX`,DOC_ROOT_INVALID:`DOC_ROOT_INVALID`,DOC_FORMAT_UNSUPPORTED:`DOC_FORMAT_UNSUPPORTED`,DOC_LANG_MISSING:`DOC_LANG_MISSING`,DOC_LANG_INVALID:`DOC_LANG_INVALID`,DOC_EMPTY:`DOC_EMPTY`,DOC_MIXED_PAGES:`DOC_MIXED_PAGES`,NO_COMPONENTS:`NO_COMPONENTS`,PAGE_EMPTY:`PAGE_EMPTY`,PAGE_NESTED:`PAGE_NESTED`,ID_MISSING:`ID_MISSING`,ID_INVALID:`ID_INVALID`,ID_DUPLICATE:`ID_DUPLICATE`,ELEMENT_UNKNOWN:`ELEMENT_UNKNOWN`,ELEMENT_REMOVED:`ELEMENT_REMOVED`,ATTRIBUTE_REMOVED:`ATTRIBUTE_REMOVED`,ATTRIBUTE_INVALID:`ATTRIBUTE_INVALID`,ATTRIBUTE_REQUIRED:`ATTRIBUTE_REQUIRED`,CHILD_UNEXPECTED:`CHILD_UNEXPECTED`,CHILD_OUTSIDE:`CHILD_OUTSIDE`,CHILD_COUNT:`CHILD_COUNT`,PLACEMENT_INVALID:`PLACEMENT_INVALID`,COMPONENT_NESTED:`COMPONENT_NESTED`,URL_BLOCKED:`URL_BLOCKED`,IMG_ALT_MISSING:`IMG_ALT_MISSING`,FIGURE_INVALID:`FIGURE_INVALID`,SCORING_MODE_INVALID:`SCORING_MODE_INVALID`,POINTS_INVALID:`POINTS_INVALID`,VERSION_UNSUPPORTED:`VERSION_UNSUPPORTED`,STYLE_TEMPLATE_UNKNOWN:`STYLE_TEMPLATE_UNKNOWN`,STYLE_REMOVED:`STYLE_REMOVED`,STYLE_TOO_LONG:`STYLE_TOO_LONG`,STYLE_UNKNOWN:`STYLE_UNKNOWN`,STYLE_NAME_INVALID:`STYLE_NAME_INVALID`,STYLE_RULES_TOO_MANY:`STYLE_RULES_TOO_MANY`,STYLE_TOO_LARGE:`STYLE_TOO_LARGE`,STYLE_LOW_CONTRAST:`STYLE_LOW_CONTRAST`,HELP_UNGRADED:`HELP_UNGRADED`,HELP_EMPTY:`HELP_EMPTY`,HINT_COST_INVALID:`HINT_COST_INVALID`,FEEDBACK_WHEN_INVALID:`FEEDBACK_WHEN_INVALID`,FEEDBACK_DUPLICATE:`FEEDBACK_DUPLICATE`,EXPLANATION_DUPLICATE:`EXPLANATION_DUPLICATE`,COLUMNS_INVALID:`COLUMNS_INVALID`},Ve={change:`astl-change`,ready:`astl-ready`,page:`astl-page`,state:`astl-state`,result:`astl-result`,snapshot:`astl-snapshot`,error:`astl-error`},He=`application/json`,Ue=`application/problem+json`,We={check:`check`,submit:`submit`,hint:`hint`},A={invalidRequest:`invalid_request`,unauthorized:`unauthorized`,checkNotAllowed:`check_not_allowed`,checksExhausted:`checks_exhausted`,hintsNotAllowed:`hints_not_allowed`,hintsExhausted:`hints_exhausted`,notFound:`not_found`,methodNotAllowed:`method_not_allowed`,attemptClosed:`attempt_closed`,payloadTooLarge:`payload_too_large`,internal:`internal_error`};function Ge(e){if(typeof e!=`object`||!e)return!1;let t=e;return typeof t.title==`string`&&typeof t.status==`number`&&typeof t.code==`string`}function Ke(e){return Math.round(e*100)/100}var qe=[`all-correct`,`per-slot`,`proportional`];function Je(e,t,n){return e===`per-slot`?t*n:t}var Ye={form:`NFC`,space:`collapse`,case:`insensitive`,marks:`strict`,punctuation:`ignore-edge`,quotes:`fold`};function Xe(e){if(typeof e!=`object`||!e)return!1;let t=e;return t.format===1&&(t.viewHash===null||typeof t.viewHash==`string`)&&Fe(t.answers)&&Number.isInteger(t.page)&&(t.page??-1)>=0&&Number.isInteger(t.checks)&&typeof t.submitted==`boolean`&&typeof t.ui==`object`&&t.ui!==null&&typeof t.savedAt==`string`}var Ze=2e3,Qe=1e6,$e=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/,et=/^(?:astl-|tiptap|prosemirror)/i;function tt(e){return $e.test(e)&&!et.test(e)}function nt(e){return[...new Set(e.split(/\s+/).filter(tt))].join(` `)}function rt(e,t){let n=[],r=0,i=``,a=0;for(let o=0;o<e.length;o++){let s=e.charAt(o);i===``?s===`"`||s===`'`?i=s:s===`(`?r++:s===`)`?r--:r===0&&(s===t||t===` `&&/\s/.test(s))&&(n.push(e.slice(a,o)),a=o+1):s===i&&(i=``)}return n.push(e.slice(a)),n.map(e=>e.trim()).filter(e=>e!==``)}var j=(...e)=>t=>e.includes(t)?t:null,it=(...e)=>t=>{for(let n of e){let e=n(t);if(e!==null)return e}return null},at=(e,t)=>n=>{let r=rt(n,` `);if(r.length===0||r.length>e)return null;let i=r.map(t);return i.includes(null)?null:i.join(` `)},ot=(...e)=>t=>{let n=[...e],r=rt(t,` `);if(r.length===0)return null;let i=[];for(let e of r){let t=n.findIndex(t=>t(e)!==null);if(t<0)return null;i.push(n[t](e)),n.splice(t,1)}return i.join(` `)},st=/^\d{1,6}(?:\.\d{1,6})?$|^\.\d{1,6}$/,ct=/^(\d{1,6}(?:\.\d{1,6})?|\.\d{1,6})(px|pt|em|rem|%)?$/,lt={px:1,pt:4/3,em:16,rem:16},ut=(e,t)=>e>=t[0]&&e<=t[1],M=e=>t=>{let n=ct.exec(t);if(n===null)return null;let r=Number(n[1]),i=n[2];return i===void 0?e.number===void 0?r===0&&e.px!==void 0&&e.px[0]===0?`0`:null:ut(r,e.number)?t:null:i===`%`?e.percent!==void 0&&ut(r,e.percent)?t:null:e.px!==void 0&&ut(r*lt[i],e.px)?t:null},dt=/^var\(--astl-palette-[1-8](?:-soft)?\)$/,ft=/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/,pt=/^rgba?\(([^()]*)\)$/;function mt(e){let t=e.trim().toLowerCase();if(ft.test(t)){let e=t.slice(1),n=e.length<6,r=t=>Number.parseInt(n?`${e.charAt(t)}${e.charAt(t)}`:e.slice(t*2,t*2+2),16);return[r(0),r(1),r(2),e.length%4==0?r(3)/255:1]}let n=pt.exec(t)?.[1];if(n===void 0)return null;let r=n.split(/[\s,/]+/).filter(e=>e!==``);if(r.length<3||r.length>4)return null;let[i,a,o]=r.slice(0,3).map(e=>st.test(e)?Number(e):NaN),s=r[3]??`1`,c=s.endsWith(`%`),l=c?s.slice(0,-1):s,u=st.test(l)?Number(l)/(c?100:1):NaN;return i===void 0||a===void 0||o===void 0||!(i<=255&&a<=255&&o<=255&&u<=1)?null:[Math.round(i),Math.round(a),Math.round(o),Math.round(u*1e3)/1e3]}var ht=e=>{if(e===`transparent`||e===`currentcolor`||dt.test(e)||ft.test(e))return e;let t=mt(e);if(t===null)return null;let[n,r,i,a]=t;return a===1?`rgb(${n}, ${r}, ${i})`:`rgba(${n}, ${r}, ${i}, ${a})`},gt=e=>{if(e===`transparent`)return null;let t=mt(e);return t!==null&&t[3]<.4?null:ht(e)},_t=/^[\p{L}\p{N} _-]{1,64}$/u,vt=/^[\p{L}_][\p{L}\p{N} _-]{0,63}$/u,yt=e=>{let t=rt(e,`,`);if(t.length===0||t.length>8)return null;let n=t.map(e=>{let t=e.charAt(0);if(t!==`"`&&t!==`'`)return vt.test(e)?e:null;let n=e.slice(1,-1);return e.length>2&&e.endsWith(t)&&_t.test(n)?`"${n}"`:null});return n.includes(null)?null:n.join(`, `)},bt=it(j(`xx-small`,`x-small`,`small`,`medium`,`large`,`x-large`,`xx-large`),M({px:[10,96],percent:[62.5,600]})),xt=it(j(`auto`),M({px:[0,128],percent:[0,50]})),St=M({px:[0,64],percent:[0,25]}),Ct=M({px:[8,1200],percent:[1,100]}),wt=it(j(`thin`,`medium`,`thick`),M({px:[0,16]})),Tt=j(`none`,`hidden`,`solid`,`dashed`,`dotted`,`double`,`groove`,`ridge`,`inset`,`outset`),Et=M({px:[0,128],percent:[0,50]}),Dt=it(j(`normal`),M({px:[0,64],percent:[0,10]})),Ot=j(`none`,`underline`,`overline`,`line-through`),kt=j(`solid`,`double`,`dotted`,`dashed`,`wavy`),At=j(`none`,`disc`,`circle`,`square`,`decimal`,`decimal-leading-zero`,`lower-alpha`,`upper-alpha`,`lower-latin`,`upper-latin`,`lower-roman`,`upper-roman`,`lower-greek`),jt=j(`inside`,`outside`),Mt=e=>{if(e===`none`)return e;let t=rt(e,`,`);if(t.length===0||t.length>3)return null;let n=[M({px:[0,32]}),M({px:[0,32]}),M({px:[0,64]}),M({px:[0,16]})],r=t.map(e=>{let t=0,r=rt(e,` `).map(e=>{if(e===`inset`)return e;let r=n[t]?.(e)??null;return r!==null&&t++,r??ht(e)});return t<2||r.includes(null)?null:r.join(` `)});return r.includes(null)?null:r.join(`, `)},Nt=[`top`,`right`,`bottom`,`left`,`inline`,`block`,`inline-start`,`inline-end`,`block-start`,`block-end`],Pt=[`top-left`,`top-right`,`bottom-left`,`bottom-right`,`start-start`,`start-end`,`end-start`,`end-end`],Ft=ot(wt,Tt,ht),It=(e,t)=>at(e===`inline`||e===`block`?2:1,t),Lt=new Map([[`color`,gt],[`background-color`,ht],[`font-family`,yt],[`font-size`,bt],[`font-weight`,it(j(`normal`,`bold`,`bolder`,`lighter`),M({number:[100,900]}))],[`font-style`,j(`normal`,`italic`,`oblique`)],[`text-decoration`,ot(Ot,Ot,Ot,kt,ht)],[`text-decoration-line`,at(3,Ot)],[`text-decoration-style`,kt],[`text-decoration-color`,ht],[`text-align`,j(`left`,`right`,`center`,`justify`,`start`,`end`)],[`text-indent`,M({px:[0,64],percent:[0,25]})],[`text-transform`,j(`none`,`uppercase`,`lowercase`,`capitalize`)],[`line-height`,it(j(`normal`),M({number:[.8,4],px:[8,160],percent:[80,400]}))],[`letter-spacing`,it(j(`normal`),M({px:[0,16]}))],[`margin`,at(4,xt)],...Nt.map(e=>[`margin-${e}`,It(e,xt)]),[`padding`,at(4,St)],...Nt.map(e=>[`padding-${e}`,It(e,St)]),[`border`,Ft],[`border-width`,at(4,wt)],[`border-style`,at(4,Tt)],[`border-color`,at(4,ht)],...Nt.flatMap(e=>[[`border-${e}`,Ft],[`border-${e}-width`,It(e,wt)],[`border-${e}-style`,It(e,Tt)],[`border-${e}-color`,It(e,ht)]]),[`border-image`,j(`none`,`initial`)],[`border-radius`,at(4,Et)],...Pt.map(e=>[`border-${e}-radius`,at(2,Et)]),[`box-shadow`,Mt],[`width`,it(j(`auto`),Ct)],[`max-width`,it(j(`none`),Ct)],[`inline-size`,it(j(`auto`),Ct)],[`max-inline-size`,it(j(`none`),Ct)],[`float`,j(`none`,`left`,`right`,`inline-start`,`inline-end`)],[`clear`,j(`none`,`left`,`right`,`both`,`inline-start`,`inline-end`)],[`display`,j(`block`,`inline`,`inline-block`)],[`vertical-align`,j(`baseline`,`top`,`middle`,`bottom`,`sub`,`super`,`text-top`,`text-bottom`)],[`list-style`,ot(At,jt,j(`none`))],[`list-style-type`,At],[`list-style-position`,jt],[`gap`,at(2,Dt)],[`column-gap`,Dt],[`row-gap`,Dt],[`align-items`,j(`normal`,`stretch`,`start`,`end`,`center`,`baseline`,`flex-start`,`flex-end`)],[`flex-grow`,M({number:[0,12]})]]),Rt=[...Lt.keys()];function zt(...e){let t=new Map;for(let n of e)for(let[e,r]of n)t.delete(e),t.set(e,r);return[...t]}function Bt(e){return e.map(([e,t])=>`${e}: ${t}`).join(`; `)}var Vt=e=>e.trim().slice(0,40);function Ht(e){if(e.length>2e3)return{style:``,declarations:[],removed:[`style`]};let t=[],n=[];for(let r of rt(e,`;`)){let e=r.indexOf(`:`);if(e<0){n.push(Vt(r));continue}let i=r.slice(0,e).trim().toLowerCase(),a=r.slice(e+1).trim(),o=i===`background`?`background-color`:i,s=Lt.get(o)?.(o===`font-family`?a:a.toLowerCase())??null;s===null?n.push(Vt(i)):t.push([o,s])}let r=zt(t);return{style:Bt(r),declarations:r,removed:n}}var Ut=e=>{let t=e/255;return t<=.03928?t/12.92:((t+.055)/1.055)**2.4};function Wt(e){return .2126*Ut(e[0])+.7152*Ut(e[1])+.0722*Ut(e[2])}function Gt(e,t){let n=e[3],r=r=>e[r]*n+t[r]*(1-n);return[r(0),r(1),r(2),1]}function Kt(e,t){let[n,r]=[Wt(e),Wt(t)].sort((e,t)=>t-e);return(n+.05)/(r+.05)}function qt(e,t){let n=s(e),r=n=>t===`check`?n===`check`:n!==`never`&&e.reveal===`answers`;return{feedback:r(n.feedback),explanations:r(n.explanations)}}function Jt(e){let t={};return e.hints.length>0&&(t.hints=e.hints.map(String).join(` `)),e.explanation&&(t.explanation=``),e.feedback.length>0&&(t.feedback=e.feedback.join(` `)),t}var Yt=e=>e===`empty`?`omitted`:e,Xt=(e,t)=>e.help!==void 0&&Object.hasOwn(e.help,t)?e.help[t]:void 0;function Zt(e){let t=new Map;for(let n of e.groups){let r=n.slots[0],i=r!==void 0&&Object.hasOwn(e.slots,r)?e.slots[r]?.group:void 0;i!==void 0&&t.set(n.id,i)}return t}function Qt(e,t){return[...Zt(e).values()].includes(t)}function $t(e){return e.every(e=>e===`empty`)?`empty`:e.every(e=>e===`correct`)?`correct`:e.some(e=>e===`correct`||e===`partial`)?`partial`:`incorrect`}function en(e,t){let n=Yt(t),r=e.feedback[n]??(n===`partial`?e.feedback.incorrect:void 0);return typeof r==`string`?{variant:n,html:r}:null}function tn(e,t,n,r){if(e.help===void 0||!n.feedback&&!n.explanations)return{};let i=Zt(e),a=new Map(e.groups.map(e=>[e.id,e.page])),o=new Map,s=new Map;for(let e of t.groups){let t=(t,n)=>{n!==void 0&&t.set(n,[...t.get(n)??[],e.verdict])};t(o,i.get(e.id)),t(s,a.get(e.id))}let c={},l={},u=(t,r)=>{let i=Xt(e,t);if(i===void 0)return;let a=n.feedback?en(i,$t(r)):null;a!==null&&(c[t]=a),n.explanations&&typeof i.explanation==`string`&&(l[t]=i.explanation)};for(let[e,t]of o)u(e,t);if(r===void 0)for(let e of Object.keys(t.pages)){let t=s.get(e);t!==void 0&&u(e,t)}return{...Object.keys(c).length===0?{}:{feedback:c},...Object.keys(l).length===0?{}:{explanations:l}}}function nn(e,t){let n=Xt(e,t)?.hints;return Array.isArray(n)?n.length:0}function rn(e,t,n){let r=Xt(e,t)?.hints??[],i=Number.isInteger(n)&&n>=0?r[n]:void 0;return i===void 0?null:{html:i.html,index:n,left:r.length-n-1,cost:i.cost}}function an(e){return Math.round(e*1e6)/1e6}var on={invalid_request:{status:400,title:`A check names a page or an element, not both`},check_not_allowed:{status:403,title:`Checking is not allowed in this attempt`},checks_exhausted:{status:403,title:`No checks are left in this attempt`},hints_not_allowed:{status:403,title:`Hints are not offered in this attempt`},hints_exhausted:{status:403,title:`Every hint of it is used`},not_found:{status:404,title:`Unknown page or element`},attempt_closed:{status:409,title:`The attempt is already submitted`}};function sn(e){let{status:t,title:n}=on[e];return new o({type:`urn:astrolabe:problem:${e}`,title:n,status:t,code:e})}function cn(e,t){return e.max===0||an(e.score/e.max)>=t}function ln(e,t,n=l){if(!ze(t))throw TypeError(`localChecker: invalid answer key`);if(!r(n))throw TypeError(`localChecker: invalid attempt policy`);let i=0,a=!1,o={},c=()=>n.mode===`practice`?n.maxChecks===null?null:Math.max(0,n.maxChecks-i):0;return{get checksLeft(){return c()},get hintsUsed(){return{...o}},async check(r){let{page:l,element:u}=r;if(n.mode!==`practice`)throw sn(A.checkNotAllowed);if(a)throw sn(A.attemptClosed);if(l!==void 0&&u!==void 0)throw sn(A.invalidRequest);if(u!==void 0&&s(n).checkScope!==`interaction`)throw sn(A.checkNotAllowed);if(l!==void 0&&!t.pages.includes(l)||u!==void 0&&!Qt(t,u))throw sn(A.notFound);if(c()===0)throw sn(A.checksExhausted);i++;let d=l===void 0?u===void 0?{}:{element:u}:{page:l},f=e.grade(t,r.answers,{...d,hintsUsed:{...o}}),p=tn(t,f,qt(n,`check`),u);return{result:f,checksLeft:c(),...p}},async hint(e){if(!s(n).hints)throw sn(A.hintsNotAllowed);if(a)throw sn(A.attemptClosed);let r=e.element;if(nn(t,r)===0)throw sn(A.notFound);let i=rn(t,r,o[r]??0);if(i===null)throw sn(A.hintsExhausted);return o[r]=i.index+1,i},async submit(r){if(a||n.mode===`review`)throw sn(A.attemptClosed);a=!0;let i=e.grade(t,r.answers,{hintsUsed:{...o}}),s=n.reveal!==`nothing`;return{result:s?i:null,solution:n.reveal===`answers`?e.solution(t):null,passed:s&&n.passMark!==null?cn(i,n.passMark):null,submittedAt:new Date().toISOString(),...s?tn(t,i,qt(n,`submit`)):{}}}}}var un=new Set([65534,65535,131070,131071,196606,196607,262142,262143,327678,327679,393214,393215,458750,458751,524286,524287,589822,589823,655358,655359,720894,720895,786430,786431,851966,851967,917502,917503,983038,983039,1048574,1048575,1114110,1114111]),N;(function(e){e[e.EOF=-1]=`EOF`,e[e.NULL=0]=`NULL`,e[e.TABULATION=9]=`TABULATION`,e[e.CARRIAGE_RETURN=13]=`CARRIAGE_RETURN`,e[e.LINE_FEED=10]=`LINE_FEED`,e[e.FORM_FEED=12]=`FORM_FEED`,e[e.SPACE=32]=`SPACE`,e[e.EXCLAMATION_MARK=33]=`EXCLAMATION_MARK`,e[e.QUOTATION_MARK=34]=`QUOTATION_MARK`,e[e.AMPERSAND=38]=`AMPERSAND`,e[e.APOSTROPHE=39]=`APOSTROPHE`,e[e.HYPHEN_MINUS=45]=`HYPHEN_MINUS`,e[e.SOLIDUS=47]=`SOLIDUS`,e[e.DIGIT_0=48]=`DIGIT_0`,e[e.DIGIT_9=57]=`DIGIT_9`,e[e.SEMICOLON=59]=`SEMICOLON`,e[e.LESS_THAN_SIGN=60]=`LESS_THAN_SIGN`,e[e.EQUALS_SIGN=61]=`EQUALS_SIGN`,e[e.GREATER_THAN_SIGN=62]=`GREATER_THAN_SIGN`,e[e.QUESTION_MARK=63]=`QUESTION_MARK`,e[e.LATIN_CAPITAL_A=65]=`LATIN_CAPITAL_A`,e[e.LATIN_CAPITAL_Z=90]=`LATIN_CAPITAL_Z`,e[e.RIGHT_SQUARE_BRACKET=93]=`RIGHT_SQUARE_BRACKET`,e[e.GRAVE_ACCENT=96]=`GRAVE_ACCENT`,e[e.LATIN_SMALL_A=97]=`LATIN_SMALL_A`,e[e.LATIN_SMALL_Z=122]=`LATIN_SMALL_Z`})(N||={});var dn={DASH_DASH:`--`,CDATA_START:`[CDATA[`,DOCTYPE:`doctype`,SCRIPT:`script`,PUBLIC:`public`,SYSTEM:`system`};function fn(e){return e>=55296&&e<=57343}function pn(e){return e>=56320&&e<=57343}function mn(e,t){return(e-55296)*1024+9216+t}function hn(e){return e!==32&&e!==10&&e!==13&&e!==9&&e!==12&&e>=1&&e<=31||e>=127&&e<=159}function gn(e){return e>=64976&&e<=65007||un.has(e)}var P;(function(e){e.controlCharacterInInputStream=`control-character-in-input-stream`,e.noncharacterInInputStream=`noncharacter-in-input-stream`,e.surrogateInInputStream=`surrogate-in-input-stream`,e.nonVoidHtmlElementStartTagWithTrailingSolidus=`non-void-html-element-start-tag-with-trailing-solidus`,e.endTagWithAttributes=`end-tag-with-attributes`,e.endTagWithTrailingSolidus=`end-tag-with-trailing-solidus`,e.unexpectedSolidusInTag=`unexpected-solidus-in-tag`,e.unexpectedNullCharacter=`unexpected-null-character`,e.unexpectedQuestionMarkInsteadOfTagName=`unexpected-question-mark-instead-of-tag-name`,e.invalidFirstCharacterOfTagName=`invalid-first-character-of-tag-name`,e.unexpectedEqualsSignBeforeAttributeName=`unexpected-equals-sign-before-attribute-name`,e.missingEndTagName=`missing-end-tag-name`,e.unexpectedCharacterInAttributeName=`unexpected-character-in-attribute-name`,e.unknownNamedCharacterReference=`unknown-named-character-reference`,e.missingSemicolonAfterCharacterReference=`missing-semicolon-after-character-reference`,e.unexpectedCharacterAfterDoctypeSystemIdentifier=`unexpected-character-after-doctype-system-identifier`,e.unexpectedCharacterInUnquotedAttributeValue=`unexpected-character-in-unquoted-attribute-value`,e.eofBeforeTagName=`eof-before-tag-name`,e.eofInTag=`eof-in-tag`,e.missingAttributeValue=`missing-attribute-value`,e.missingWhitespaceBetweenAttributes=`missing-whitespace-between-attributes`,e.missingWhitespaceAfterDoctypePublicKeyword=`missing-whitespace-after-doctype-public-keyword`,e.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers=`missing-whitespace-between-doctype-public-and-system-identifiers`,e.missingWhitespaceAfterDoctypeSystemKeyword=`missing-whitespace-after-doctype-system-keyword`,e.missingQuoteBeforeDoctypePublicIdentifier=`missing-quote-before-doctype-public-identifier`,e.missingQuoteBeforeDoctypeSystemIdentifier=`missing-quote-before-doctype-system-identifier`,e.missingDoctypePublicIdentifier=`missing-doctype-public-identifier`,e.missingDoctypeSystemIdentifier=`missing-doctype-system-identifier`,e.abruptDoctypePublicIdentifier=`abrupt-doctype-public-identifier`,e.abruptDoctypeSystemIdentifier=`abrupt-doctype-system-identifier`,e.cdataInHtmlContent=`cdata-in-html-content`,e.incorrectlyOpenedComment=`incorrectly-opened-comment`,e.eofInScriptHtmlCommentLikeText=`eof-in-script-html-comment-like-text`,e.eofInDoctype=`eof-in-doctype`,e.nestedComment=`nested-comment`,e.abruptClosingOfEmptyComment=`abrupt-closing-of-empty-comment`,e.eofInComment=`eof-in-comment`,e.incorrectlyClosedComment=`incorrectly-closed-comment`,e.eofInCdata=`eof-in-cdata`,e.absenceOfDigitsInNumericCharacterReference=`absence-of-digits-in-numeric-character-reference`,e.nullCharacterReference=`null-character-reference`,e.surrogateCharacterReference=`surrogate-character-reference`,e.characterReferenceOutsideUnicodeRange=`character-reference-outside-unicode-range`,e.controlCharacterReference=`control-character-reference`,e.noncharacterCharacterReference=`noncharacter-character-reference`,e.missingWhitespaceBeforeDoctypeName=`missing-whitespace-before-doctype-name`,e.missingDoctypeName=`missing-doctype-name`,e.invalidCharacterSequenceAfterDoctypeName=`invalid-character-sequence-after-doctype-name`,e.duplicateAttribute=`duplicate-attribute`,e.nonConformingDoctype=`non-conforming-doctype`,e.missingDoctype=`missing-doctype`,e.misplacedDoctype=`misplaced-doctype`,e.endTagWithoutMatchingOpenElement=`end-tag-without-matching-open-element`,e.closingOfElementWithOpenChildElements=`closing-of-element-with-open-child-elements`,e.disallowedContentInNoscriptInHead=`disallowed-content-in-noscript-in-head`,e.openElementsLeftAfterEof=`open-elements-left-after-eof`,e.abandonedHeadElementChild=`abandoned-head-element-child`,e.misplacedStartTagForHeadElement=`misplaced-start-tag-for-head-element`,e.nestedNoscriptInHead=`nested-noscript-in-head`,e.eofInElementThatCanContainOnlyText=`eof-in-element-that-can-contain-only-text`})(P||={});var _n=65536,vn=class{constructor(e){this.handler=e,this.html=``,this.pos=-1,this.lastGapPos=-2,this.gapStack=[],this.skipNextNewLine=!1,this.lastChunkWritten=!1,this.endOfChunkHit=!1,this.bufferWaterline=_n,this.isEol=!1,this.lineStartPos=0,this.droppedBufferSize=0,this.line=1,this.lastErrOffset=-1}get col(){return this.pos-this.lineStartPos+Number(this.lastGapPos!==this.pos)}get offset(){return this.droppedBufferSize+this.pos}getError(e,t){let{line:n,col:r,offset:i}=this,a=r+t,o=i+t;return{code:e,startLine:n,endLine:n,startCol:a,endCol:a,startOffset:o,endOffset:o}}_err(e){this.handler.onParseError&&this.lastErrOffset!==this.offset&&(this.lastErrOffset=this.offset,this.handler.onParseError(this.getError(e,0)))}_addGap(){this.gapStack.push(this.lastGapPos),this.lastGapPos=this.pos}_processSurrogate(e){if(this.pos!==this.html.length-1){let t=this.html.charCodeAt(this.pos+1);if(pn(t))return this.pos++,this._addGap(),mn(e,t)}else if(!this.lastChunkWritten)return this.endOfChunkHit=!0,N.EOF;return this._err(P.surrogateInInputStream),e}willDropParsedChunk(){return this.pos>this.bufferWaterline}dropParsedChunk(){this.willDropParsedChunk()&&(this.html=this.html.substring(this.pos),this.lineStartPos-=this.pos,this.droppedBufferSize+=this.pos,this.pos=0,this.lastGapPos=-2,this.gapStack.length=0)}write(e,t){this.html.length>0?this.html+=e:this.html=e,this.endOfChunkHit=!1,this.lastChunkWritten=t}insertHtmlAtCurrentPos(e){this.html=this.html.substring(0,this.pos+1)+e+this.html.substring(this.pos+1),this.endOfChunkHit=!1}startsWith(e,t){if(this.pos+e.length>this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,!1;if(t)return this.html.startsWith(e,this.pos);for(let t=0;t<e.length;t++)if((this.html.charCodeAt(this.pos+t)|32)!==e.charCodeAt(t))return!1;return!0}peek(e){let t=this.pos+e;if(t>=this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,N.EOF;let n=this.html.charCodeAt(t);return n===N.CARRIAGE_RETURN?N.LINE_FEED:n}advance(){if(this.pos++,this.isEol&&(this.isEol=!1,this.line++,this.lineStartPos=this.pos),this.pos>=this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,N.EOF;let e=this.html.charCodeAt(this.pos);return e===N.CARRIAGE_RETURN?(this.isEol=!0,this.skipNextNewLine=!0,N.LINE_FEED):e===N.LINE_FEED&&(this.isEol=!0,this.skipNextNewLine)?(this.line--,this.skipNextNewLine=!1,this._addGap(),this.advance()):(this.skipNextNewLine=!1,fn(e)&&(e=this._processSurrogate(e)),this.handler.onParseError===null||e>31&&e<127||e===N.LINE_FEED||e===N.CARRIAGE_RETURN||e>159&&e<64976||this._checkForProblematicCharacters(e),e)}_checkForProblematicCharacters(e){hn(e)?this._err(P.controlCharacterInInputStream):gn(e)&&this._err(P.noncharacterInInputStream)}retreat(e){for(this.pos-=e;this.pos<this.lastGapPos;)this.lastGapPos=this.gapStack.pop(),this.pos--;this.isEol=!1}},F;(function(e){e[e.CHARACTER=0]=`CHARACTER`,e[e.NULL_CHARACTER=1]=`NULL_CHARACTER`,e[e.WHITESPACE_CHARACTER=2]=`WHITESPACE_CHARACTER`,e[e.START_TAG=3]=`START_TAG`,e[e.END_TAG=4]=`END_TAG`,e[e.COMMENT=5]=`COMMENT`,e[e.DOCTYPE=6]=`DOCTYPE`,e[e.EOF=7]=`EOF`,e[e.HIBERNATION=8]=`HIBERNATION`})(F||={});function yn(e,t){for(let n=e.attrs.length-1;n>=0;n--)if(e.attrs[n].name===t)return e.attrs[n].value;return null}var bn=[8364,0,8218,402,8222,8230,8224,8225,710,8240,352,8249,338,0,381,0,0,8216,8217,8220,8221,8226,8211,8212,732,8482,353,8250,339,0,382,376];function xn(e){return e===0||e>=55296&&e<=57343||e>1114111}function Sn(e){return xn(e)?65533:e>=128&&e<=159&&bn[e-128]||e}function Cn(e){return xn(e)?65533:e}var wn=(()=>{let e=new Uint8Array(127),t=0;for(let n=33;n<=126;n++)n!==34&&n!==36&&n!==92&&(e[n]=t++);return e})();function Tn(e,t,n,r,i,a){let o=e.length,s=a*90,c=0,l=()=>{let t=wn[e.charCodeAt(c++)];return t<a?t:t*91-s+wn[e.charCodeAt(c++)]},u=n-r,d=n+i,f=new Int32Array(d);f.fill(-1,r,a),f.fill(-1,a+u,d);let p=new Int32Array(d),m=new Int32Array(d);function h(t,n){let r=0,i=n,a=n+t;for(;i<a;){let t=wn[e.charCodeAt(c++)];if(t<89)r+=t,f[i++]=r;else if(t===89){let t=wn[e.charCodeAt(c++)]+2;for(;t--;)f[i++]=++r}else{let t=wn[e.charCodeAt(c++)];r+=89+(t<90?t*91+wn[e.charCodeAt(c++)]:wn[e.charCodeAt(c++)]*8281+wn[e.charCodeAt(c++)]*91+wn[e.charCodeAt(c++)]),f[i++]=r}}}h(r,0),h(u,a);let g=new Int32Array(i*2),_=0,v=0;function ee(e,t){for(let n=0;n<e;n++){let e=t+n,r=l(),i=l();g[v*2]=r,g[v*2+1]=i,v+=1,p[e]=_;let a=(f[r]<0?m[r]:1)+(f[i]<0?m[i]:1);m[e]=a,_+=a}}ee(i-a+r,a+u),ee(a-r,r);let y=new Uint16Array(_),te=0;for(let e=0;e<v;e++)for(let t=0;t<2;t++){let n=g[e*2+t],r=f[n];if(r<0){let e=p[n],t=e+m[n];for(;e<t;)y[te++]=y[e++]}else y[te++]=r}let ne=new Uint16Array(t),b=0;for(;c<o;){let t=wn[e.charCodeAt(c++)];t>=a&&(t=t*91-s+wn[e.charCodeAt(c++)]);let n=f[t];if(n<0){let e=p[t],n=e+m[t];for(;e<n;)ne[b++]=y[e++]}else ne[b++]=n}return ne}var En=Tn("!}.&u%}'&}*'~!6*)%&,~!J~!J~%L~y<~!R,~~%Lu~~#GD~~#|)1#%}^%}2%+#.##%##%}&%##%'#%##&%#%#'%#&#%#&#'#%%#&#%##%#)%''%&%#%#'%#%%#%%}%%%#%#&(23#%%#&-%0%('1#(##%#'##+%'*.:1}#%#6-+(%'%%#%%%}#L'2351&('%}&/N'(0(/*-%(%%}#'+&T%7.2}#&%&#%#36/5##%&%%#&#%%#))2%%##%&&'0~!#*+&'%1~!%).'3q?&%'1~!.##%6(~!+%%%(Gw'rT~!E#<nA%#jZ~!H%(~!42##~!*31&~!G%U~#)5~#`3~!J~!Z~%]~%Y~%C~!q~!u~#kz~%#~!6'~!D~!U~!?~#T~!c%~!G#'~%7|~!G~!J~!G&~#pb~(Df}#%}*&}#%##%##%##&#-}&'#'&%#.++}%mI,#,@&(}*%}*'%&##&#%##%}&0}#.},U},%}+%}&%}#%##&}B%(}(%}+%)})%##%#&}&%##%&}<%}>%#%&}*%}(%}9%}/%})%}*%}*%}?&}&%}3%}&*#%})%#%#)}#&#-#+*%E%%'%'#%}#*V##&##I}#&&##%&%#&&Qf%%))w/0+&%#(#.%-''''++++7}>%4'',##1,#%#&%##&#'##&#*#9)%&%}#*}%,#+P(%A&%#'&##wSD',9E00#y#@}(+}&%&>~!#~!X}#*}(&&}(&}(,%}%&#+&}#&}I%#%}%)#(},'%#*}4%%#%}(''}#/##(##),%-##%%)#&}(.}&%#&}%%}*&#%},&&}&%}#%*'#%})%}D&}&%}-&}6&#&}-,%}#%})-(~+`~,=?~I9'9%~!,#%})%})%}@%}?%}(~!?~#<~#pP~#BG~#=1#%K+~#?#~%;)~#A~#mF1~#A'~'X%'~#lR~#N~'N~#r~#m#-~#i'?%#'%~#B%##%,%#~#_%#0%~#]732~,w~2+#:&#%&'0%&>%}#>##F+)#%&&#(+_}4&}-%}(&}@&}O7Fdf0@+/v4}&WU##&/0#&'('B#%}.%}'+#%}#%%&#&%#%##+#&#)#6#'#.},%}c%},%#%##%&#&%#&~#>'*-.%##%##%}#%%}%'~#)D1}#%*&~#_%%'(~#S2%'.}#~#=##*'*-%}&'%'##&&~'E%.#&~#M4}%%##&'%#~#O1##%&#'+~#<B%##%%'%+~#;#@%}#&%#&&%#(~#H1}'%'##&&~#?A}&'~#D#%32}'&&&&~#[}'(#%}'~#;C})&}%%#%~#=&%,3}%'(#%%~#^'#&&)#%'~#Y%-~#d-%'~#^%%&#&&&}#~#b~2t*&'~&(~&@~0%~e~3}%*''0})&}+~!9##-}#%-hD*)1fC#%/&/fB#40~!+#)*4~!+~!K'&:~!/*7~!.#~!H~!L':~%x&~!H#~!*~%1~!I#~!+A~#p'~!F~~#-#~,,(~.Z~!V~%;'B'mq-W~!N~%I%#&&#&}#%},%%}'%}+X#%}#&}(%}'%}<%}#%}%%'}'%}:~![)9@~%>~#UA%-%##&~!C%~!-.9:~!1~!-^2/:a~!y,D*J#-5)/4~%23,~#G~!L1~!0X3`~!2+~!!0-~&E~!W~!o,>Y&]~%cZx_&~#O*9#A#'#+I'%#)~!0B*-5A+-((F&*M#)(-7-5+'-3a5Vi~!Y~!?+[)%3),ERHm~!+:D,VG.+)?fB%%*(%)'(#&80%1'8`K8?`+'Z#&O&'H5#*9)A%%5&3))0%39+.*7#()&&*=4@**L)<'_&*+..;(#*+)./&0#3)%')-8(4ixD(&.}%,('aI:,)%,k2231T)I'#/-W7,/'Q#.'Y24+h')37</31&83##&0#),H(?'&?/1##%#&&#%''-%&&&#(&''&#.-'%#%%(,')*'&#&#'##%(%(#%('#&##%%%%('%#%#%%#%#&%##h>w+v<ayvyvcg.uuhKr}g/v|g>u9i[~>g5uI~=RvdwEg;v/g;uk!!TTSx]@RT!U!#!@VBRUU!'UTe-d0c`e&gSdicedFcrdTaqb.kYcAohdYd@a3e+d}dMdtd.aJ#bqcK`dle/e.e'dwdPdodddjbEb}ogd^ofdpduc6j?l%d{drdqc)d7bacOdQ%T#Y)X.sR[yH>6Vyv3[xwLu>vo'!*.[yBacahoj>6Rew3[xqdZa#!a&#^(X-[yG>6Vyu3[xvg3sEr|g.u/Ri9db0T#^(Xa)!-[y;>6Vylg4wKs{JwNZt3@3r=c4Z([xlg;wKt!cpq's@v7A'*a(a+!-a#[y<3Dt?3Dt'>6Vym3[xmg9rxsNJwLZt4~?r?db1T#`-!(Xa,!0[yS>6Vz%NuQs.g4wKtnJwNZtS@3r>c4Z([y%g;wKtrdga8!a(!#&T*Y-Xa#!a0<or[yc3Dtq>6Vz43[y3JwNZtf@3s!Ju}!%Dti:pm3c_%X#tjB5pkd6q!r]u?voC'*-a.a2!0a&a+[yI3DtI3Ds~3DtH>6Vyw3[xx;:s#~<5pKJwNZtE@3r~d`a)!a2T#a.(!+U.X1[yT3Dt`3Dtv>6Vz&3[y&g9rxwzcxstPu.<rAJwLZtT~?r@dZa%!a.&^*Za(/Reu[ya>6Vz23[y1g3sEr}wkg{NuQRg{ci(U#5@b`~,cg#U(2WnH5wugcRh7dX#T(Y,a'Ta!!a,[yZ<]mj>6Vz,3[y+Pv#5ReZKu+=,%!H}7ABwkaS?Rh:BcW(X#<]mrj:ubv/ARekdg%!(!a.*Ta(Y.X1!#sP>Rl*Dt6[y>>6Vyo3Wf*jOvuumvuRgRJuq*!:9<B@bX~3jVv&v@s@5Re[d/rQt{uAvo&a&a*)a2!,0Wf!3Dt0=Bs'>6Re}3[xy~<5s%JwJZt1~Gs)c;&!#2sJkNuXvzq7rxu,Re8dka4!a8(aEZ+a@Y.X1Xa)[yd=Bs(3DtP>6Vz53[y4cX#X&Re:avRe9~<5s&JwJZtQ~Gs*i^rzvdRg+Jv{%!2sbB@bX}kdga,!Za?&^*T1/!a'Dt+[y6>6Vyf3Wf%g/u;s4hGu6?Rh-JvZ,!c%#&RoX54Rivj7uyvf8RgTKvZB%*!2sGh<vu5Rgq<=C::9bb~#dZ#T&Ta6Y.X*Dt>[y93Wf)coZ(T,6VyifluvRgC@95@B@bX~/hFu34cC#T,k/unq8w8Q5RkUklwQuzunq8w8Q5Rk8d/rJu?v8w9)-&!a0a;a&aIWejg3sEr/h1s<DtDJvyZqY5aws3Jvy!&Wei~Hr1:au5@Bag>23E~5c:Z&bX};kKv?w&unuVu5Rjc;>bs)#~@:Rh.=ay<a]C;b`}Vd6s/t{uAvoaxa()!a,a7%-a#a2Dt,[yF2Wo[>6Vyt3[xuNuPRi&NuPwpi#RoWh?vf8Ri%Jv]!%Ri:KvxD!.'2WeAjZu`q9rxu,Re7woeAg-unLq(qA_/*2Wg_g3u5q^9:4E}/jTrxrzv=Wkkd~0UX#^^Xa-a1a5T&a=U1a'*aEa]!a*aPaA-adok[y54Rn>;:p3~Dp5g9rpsFNvZqjg3uJp4~<5p0Pw;5qlJwNZt*@3p1Pw:5p/Ou!5p2JvG'!6Vye=<qnJvh_[xhg3v,Rh3kOwOw-sDuev/Re^dha[a%!%!a+#Ta7)-5TaCaO!aka!a)sf[yb2>Rl!9ARiq5E}Qg=ucRkBE|oJrJ_@Wk~@Wk{JrJ_@Wk|@WkyJrJ_@Wk}@WkzJvO_[y2g-vMRmiKuYC!)&>Ri;>Ri<@3RkNc](X#@9Rk=g5vuRmhKvDB!+'=]meg3u4Rmgd)#Y'Vz3CARmfd`a+!%T'!+#Ta1Ta6TaM-sTDt9[yA9sYd'%Y#s[[xpj:ueunaXRgEjRq,v-vuqdd2'`#6Rev<32@5>:2<E}5xIo9a*X#Y(;5RePJvD_g>vyRgNj8w)v8<wggs:RgXiZt|vjx,hSq3ah!-(~@:Ro/Ou!5RhWj^v(pyw8unRhUdx-UY#^Ua.a3a70!)%UX1TaDa)'omRiRRhE[y:3Dsz=Br,>6Vyj3[xkg6ruwjcqsrPw;5r*Ku]D'Zt-@3r(~?r.i[vwv]dU1a--U#`a4(g/vsRhPOu!5RhLj:rmu9Wo!~@:wdh@g/vsRiTjXuvvNr}:RhBj^v(pyw8unRn]dz1UYa'a+^Y(!aETZalaRY.Ta?a4[yDJw1!#qLsW>6Vyrfzq-pLflpwRe|Js>%!Dt@3Dt&Jvy_[xs~HrnjMuwpsw'RecKu+D#'!t<~Grl~?rjg5u-x,gwp{ah!-(~@:Rg~Ou!5Rh'jXuvvNr}:Rh#cW#X/c;&!#2sLi[v7u7RgpJv)(!iLrxu,Re6j7v@s@5Se[e7d`aW!Za(a`T.a#!a3!&aDa-!9)Dt_=6s+3[x~~DR|h~DS6avhGun5RkZj3w)v-]mkKunB!&*]kb97R|i<ARk<c:Z(6Vy}Juh'!wziMRoS:F|vkLuauJv5vtvQRh1d='T+Y#VyO~DR|jcF#T'7R|g97R|kJv3'!ay<Rj,Jvh&!:ReXcsa6*a+#a#_aIRf9aLRf?c,Z&Rf5Rf7c.Z&Rf;Rf>cQ#%T'p-Rf8Rf=ct#%'(*!,p,Rf4p+Rf6Rf:Rf<d~'Ua%U*^UYa(!a,-!#a4YaTalaEX0a8a<Weo3Dt/3Dsx=Br93Wen~Dr;~<5p<JwNZt2@3p=Pw:5p;Ou!5r3c7&!#:p>3Ds}KvGB)_6Vyk2sM=<r7x'eovA(!hFu1ARf}cV#X&@r5j6rvwQa^Rf3c=Za'wkghJv__g;unRggA53B9=b^}%j6uduo5Jq;!(hIv%2Re`Ou4ARe_e%a#^^^Xa&!a*a2!&a6YaP!*ad!#a:aE/5Rn?[y@>6Vyp;:pE~DrY~<5pBJwNZt8@3pCh=rt3rWPw:5pAJup_[xoNuPpF9c!#'45pD5ARn)d8#X'X*3@rU72s]h>v<<sSjJpqvewOJq/(!hNw'5ReBk0s2u3w/w'5ReE5@Jq.!a+JQ!&WeU23d(#Y&RjG5]jBk!u7w&u0udARjEe#+^^^Ub#!a2/a`Z(agT1!a-a;|@TaG!aS[yV=Re~fow'RguNuPRe?bz#'>RoUWeL>:Cbb|?JwPZtVg6ruRmzJvD'!6Vz(g/vmRh~Jvy_[y(g9voRgyx*cy(#2>Ri2B9b]~9kIw9u7rluJu3Rg]dI#a%UY'@=p%CAx.gQZ&RhwwygtRm{x5g_Z'+ABqR9Woa=Bp&dV#^*Xa'!&@o{g4v]Rk;Jv{!%Rk[wkkiA5RkiwwfUB=x,fUuqC&*!>RfTg8v0RfV~ARfSd;rJsAuAv9wR'ae+/aO!a@aza/a#[yQ@Wg!2Wemg3sEr0JvB_g>uvReWg2v+Re=KupB_+[y!2AbY~-~Hr2AJwD!(h<~El>h<~El?Kun@+_:9b`}Kg-v/Ri3g;vtwyk_9]k_d=&T#*U.6qh@Ab`|K9:H|CJv[!&3Dtex'fDwC%!Rf[9WlMd[(^X,!a%Z06Vz!@WgBg=v~Rgvg,QRe@awd,#Y+jTv|Q~EfWj]uNr|~FRfXdy#Y&^Ua%!aO.!(a)Ua;=!a@aKap!a-,a!Ta]a[rSa]p?[y82sK=Bq~;:p:~<5p8Pw:5p7d'#Y'Wf(;RnRi[u4w&RgJJvG'!6Vyh=<r#ijuuv/sIKuYD'ZtG@3p9~Gr&d2#`(g<vtRgFj`u5w&rqpxRf2CJuY!+:wfnTOu!5Rg}jNs1ucv&RfwJvA!&3@q|BDcC#T,k/unq8w8Q5RkTklwQuzunq8w8Q5Rk9dga#!a'!a=#a0!:+Tb*b@aO.a4!aba8aFJv^}?!VyR~Dr<g;u%Rn.~<5p[x'e`wNZtR@3p]Pw:5pZhNvjBp.woe_g5u-r4JwF!%DtO3:ooc7&!#:p^3DtpLuGw(!+%)Dtk6Vz#2sd=<r8d'#Y([y#<x3gJt`w@!)%}MRiowzikRij=]ilxAf3,U(#B2Rf#g0v-Rm[ck{`U#]giKv3>)!&6Ri154s,KuGB_%@r68r:dJ|t`#X(9<E|u2@H|rx3gJu?w'!+'1Nu7Reg4=H~+9<wxgY95Rm]xLggZ-`(X}U2:Ri4h<uOawRmsJv__5@bb{jbV~3dka#a'a]!,#a+U=a>b6a3b%!/aKa/)!arwve^VyJ;:pR~DpTg3uJpS~<5pOPw;5qmPw:5pNOu!5pQJvG'!6Vyx=<qoJvA!{~Jup!%@qk7Rn/KvyD!}''[xz;>wkh'?Rh,x8gyt`w5D!&),(SgyccRgztJ@3pPB5p#d'(Y#<]mmifubw&RgoJvE&!82s^JvF&!8Rf,ADb]~;x=h'rNu]vK!,%'*0RnORh)4Rh*AqQg-vaRnNg;wHwkh'ba~4cE#Ta*x3gctyw@'!+%RnFRnD<4Rn@hFvK5RnCxWg[#`&a0Ua()`1Rm75Rg[c]%X#qi8Rg^NvdRj>BwzgZauwji7Rm6A4wgg]d1#&(*,.0a#Rm;Rm<Rm=Rm>Rm?Rm@RmARmBe%#^^^Xaea?aC/b+(,!a+a#!a/!>a&Ta<aKbD!2wphBRnk[yPw}hE|.=Br-3Dtm>6Vy~g6urRf.x,hPrNav!%'RnqRo%Ro#Nu;q[Pw;5r+JwNZtM@3r)d'#Y'Weh;xChL#`&RnmRnoKu}>%(!Rne~Bs-;2wjcussJv+'!aYSO}6@B<5?ba~8LrNvj!.%*ROwungw~ng~:9;Ri^>wtnig;wHRnixDh@|(UZ.x1h@|)!#:2<H|*xHn]#-UX'3Ro)z=iT}6ARns=Bwsn_wpnaRncw]aR(#UXa&Ua*a/=]iPd'#Y&Ro'WnXf{QRm2hNvj]nZd`'T~&1`{|`#9b]{}c:'!#Wl{>@=be}]?cl{{U#:5Abb}Jds#^YaF!a*b4a#a3aPa>&Tb!bH!*a_!Eau?/a&RjY<]gj>6Vz*;:pe~DrZg,QRj1JwNZtX@wihspcJvZ&!VyX9WmOJu|!|N2WmHJvh&!]ht~Bpbcn&T(!#RmQ<s7Nu;padH#X'`+WmJ@>RmKCARhnKup=!)&Wf+:RhqNuPpf9c!#'45pd5AwghpARn(Ls@w!%,)!RmP@Wfe<E|IJva!&WmNg8vsRmLd`*.`#Y'Xa!axRn*]hrA8Rhug5s@rXg8u!RmMd8#X'X*3@rV72smdI*#UY&RmICARho~GsgxVgd)Ta'U-Y&Xa!T#RnEWnA@Wffg1uDRi0hFvK5RnBxGnG&#`%owp)@wsf+bX}Ze-*1!a*^^^Ua|!#a.aq&Ya2!a>.a6!a:aO`aJDtL[y`@Wg#>6Vz12@wzoYRoZNuPRi!NuPRhzg=ucRi,@=b`{Yg=ucRi-ACJvB!&Sh[ebSh]ebi`wUuFRm4Jw2_[y0JvB!.<Ju(!&SoG}6Shd}6<Ju(!&SoH}6She}6Kur@._g5vHRieJvx!{L2G{Kx6gd'T#?Rh82Wi5cZ#X(g1w)Rm5dW-Y(Ta#!a)!#aYa=wnfE=su2>>bU{0j9udv:<svj8uQv-7RgHdE%#^'sq9sp=>Bb_{TJv`!&g/r|snj6v(us5d,#Y(56H}[978H}]Jw5!&g1rushJvB!+j;v{u5?zDhd}6}bj;v{u5?zDhe}6}ce*#`(^^^a[aea!=!a6a*aoXb1a.!aAbL!b>,b'aL!aV@Wf|2Wlg3[y/JwNZt^@3piPw:5pgJunZou3@rsJva&!Vy_g<v~Rm#JvG'!6Vz0=<r{Ju{%!:pj@WfsiXuJu3Rm:JvZ&!WfA~Bph@c4Z&Dtwax5rubx(#:awRk1@d,#Y&RfjRfid1#,Y(@Wfp2Wlrg5s@ryKu[@!,'=]ig9wlk?Rk>g5u-rqJvy'!@9RkQcH(T#=>Ri~@<wkj(Wj(KuZB*!&<7rw@9RkRcH(T#=>Ri}@<wkj)Wj)dg(Ta2Xa9X#`-!a*CARhg@@=I}d9x;c~#X%so=<sj>2@@=aybb}XjWv0Q~EfEj3vLv;<d,#Y(56H}`978H}_dgaPaFa'a/!#a3Y0a_a;a|!1(a7-[yE3[xt;:pJNvZrrg3uJrvJwNZt=@3pIh=rt3rxPw:5pGOu!5rpJvG'!6Vys=<rz@c4Z&Dt(ax5rtJvZ!&~BpH@wsfNg-vaRlNci*U#=<wei<F}a5@Jq.!a*JQ!%@qZ23d(#Y&RjH5]jCk!u7w&u0udARjFd/prq=tyvpaEa(a:.!a1aZ(@@=I}:9wpd%=<sX55w_h}@@=I{t=ay<aU@@=I}T=ay<2@@=I})?C9:9au@9Cb]}DP~=x-fAZ(2Wl1=ay<aU@@=I}>5@d##Y+jTv|vV~EfFj]uNpn~FRfGdgaK!Z2&!a8a-Tb({E!acTbM*!a(DtY[yYd'%Y#sl[y*hHvh>Re5x2c{Z}.j4uCvcawRiMd+#X+_x&d!},<5RkX;2Hzw@x,gavfB-!{CcF&T#Roe;RodwWbBg5urRgaKvHC*_6Vz+<4opieuew&Rmq@d]&Y)X,T#X0Rh}<BqP=4qS9:ReMg/ujReNJw0!/<Jui%!bd{kawwnemRelAxUa?a3#*.&UX(Ya+a/RhvRnQ<o}9Wmtd-#Y&RgSRmw9;Rmxay=Rmyg-vaRmuxEhSrNu,v-voC!%(aR.a(a7+1Ro1>Ro5CE{A9b]{@;5x#eO{:g;urRi+KrNA!%(Ro3>Ro79;Ri_Ku@>{;&!x%gX|{KunA_+g5QRj/g3u5Rj#g>uERj%wio/xRhS&!,!#^1U}wba{8>>@=be}qC@:D5ba{7Ku+A&!}x?ba}t>>@=be}se(aA^^^Uat!b0#{pa+awUazbGa#aLb9bgaWac'a5TbS=Br!d1#`%scp_Jvl!#rT>Re0JvX&!VyN=H{Fcm#U&:pY=ReaJv2&!]h0=]nUJvG'!6Vy|=<r%JrM_=]h2@Wlud'#)U'Wf'b]{i=]h/Jvh!&~BpWg=v]RnMx+ny#'Nu;pVwjnu=]nwxJnx,T#`&Reqwjnt=]nvieu9vrRjLLuYwP(#+!th@wih5pX~Gr'g5v/Rh4KunA'!-CARnP@wwiN:Rm_9x'cvw>!|l=<saKvAA!0&3@q}>w^e1bp#&Re2Re3BDx7gH#T|f5H|eKuZ>!%(:qNAH{]Jv6!+3B2B9=b^{X<5<B92:E{ZLvhwA(a;a%!igQuyRmad+#Y}m@3Rh5d8#X'X*:AqUAHzmaxwbh<aXRnVcF}RT#Nw&cj#U(BWnug/vsRntdka)(a3+.Zb7aYYan1!bVa@Xa}[y^@b[{G=H{+hFu73Rj&Pv#5ReQcK%T#sig1v{Rj'Ku+D#'!t]~Grm~?rkKuMB!01d5#`'Vy.ta3Dtu~Hroc8#'{^45s85AwZbP&!#Rn!wghxWn#KvEA!)&2RlA2RlBx:h|#(T,=]j09Wobz>x]z/@awRoTd+#Y(az]hFhCrm4d,#Y+jTv|Q~EfMj]uNr|~FRfOdCa!Xa9_X#@<plJvf!%b`{(9;Rgwc;.!#2x7cw#T|UDb]|T5Ju={(!=@E{&Jv)&!Ab`{'awJvf!~*>>@=be{#KuY>!+&4Ezyi[ugv&RjIdea+T)#UXa&T-T&a!Rh9auRmW=]kLg5vuRn+g3u4Rn-Ow6ARn,hHus5xNk?#UX(U~)/g8v0RkD~AwkkF?Ri.OuNBwkkA?Ri/d|a2`a*^UYa.!aBTZaTa'Xa;!(!2!-a#b2[yC>6Vyq3[xr2Wi?g1rusVh%s?DtF~<5rbJs;%!DtBfswKtCj[uvuSsEu3RgVx3o:u+wN'*Zt;@3rd~Grh~?rfg8w)Lq)qE&-a%!>bI|`jWv0vV~EfCjTv|vV~Ef@j]uNpn~FRfBcK#T']gWNu7x,k7q4ai(0!hHv8<RhmkMu9vrsBuev/RhlCJvB!,g<v{wchh~@:Rhji[vrv{wchi~@:RhkdS&a5UY#Ta!RgPwwiI5BwciI~@:Rh`x'iJvj'!5]iJPu8Bwch]~@:Rhach)U#h3rp]gLh@t|Ax,hTq3ah!-(~@:Ro0Ou!5RhXj^v(pyw8unRhVd|)`,^UYas!a?/a2Z'a^Ta{Tb7Ta(a#!a,Wf&9sZ3DtAadamov=Bqt3[xig8vsRm~>waiL2b`{QJv*_Ouv2qgj<v]v2BqfdR'X*X#Y-@3qr~Gqv~?p6hHv-]glPup5Lq+q?_%*b_{qF{n9b^{rOu4ARhpKvCD!+&~Bqp:5Dbb}nwoiKl&unuTuBv]v+ueunaXRf0=Jvh!0nKufu8v1w&w7q%w&uHrz:Rgnj5w,uxDJq/(!hNw'5ReCk0s2u3w/w'5ReFd>Za&!*UaA=<wkgsRnSJv^!%Refifw3vyRgOKu_B'!,<]gkiiu:w&Rh<=C@a^<B57@2F{[<B5@aW:=3away9A5aW=<B=C@a^<B57@2F{Ie-#`(^^^bCara.b8aza6!/bZ,!adTbnTbOb+aFaS!aAT9@Wf~2Wli3Dtl2@d,#Y&RfnRfmJwJZtN~GqyJva&!VyMg<v~Rm%iXuJu3Rm9Jv[_=]ih9wlkDRkCd1#`(@Wg>2Wls3cH#T(@<Rj*=>Ri|b~'#23s9h<~El.d'#Y&Dtxi^rzvdRl#d*#U%(o|B2s`hJwSaxRmDKv4B&!1:Rmdd5#`'Vx}to~Hq{x'f1v3(!BA5ba|bJv_&!Wfug1v]ReIdO+U/Y#&G}-8wze=Rh{g1v]ReHg/uQRf/by#)ibQwERl/cH#T(@<Rj+=>Ri{cNu+vlax-!(#a0qa9<Rii2;;bU{H;x<i=&X#Rk`<4wwi=C9H~8xAI(Y#<azRi@45wXI<B9;5bb~7dL(X#Xa(+!aL6Vy{g5QqOau:5au2@ay547EzbxOcU(UX-T#Ta#:Cbb|A?wjh/b_|SOw6ARgtihr}u7Rhy<d1#T)X1@@=I|~=ay<2@@=aybb}Sj3vLv;<d,#Y(56H}A978H}@dGpvs@uAu`vcw9*!aFa+ai%(b!aXa8.a?a[ozWey=sU2@G}Nch&U#Rf_WexKu+D#'!t:~Gr`~?r^j]uNr|~FRg*j^psurwJt|RmcKv)@&!)7Rkv~Br[@wxfO:Rl3co#U'6Rezj_q#vIuavjRltwzeyh@vr5JqD0!>aY?C9:9au@9Cb]}9cl#U*5;5<H||jbuus1ucv&Rfvg1v~d/pppzqFr^a--a~!aMat1(hFv;Wiz@@=Izoj5uuv-7Rix~Cw`fk2WlVcZ#X,k)u3vWs@u2]ktg;wEx'fBq(_2Wg/jTv|vV~EfoJv]!15x'hzqG!(P~EfU~CRl_j6v(us5x4i-#T(2WmZ?C2F|d>Kq<aj1!*jTqIsBv=Wl`~Cw`fi2WlWj`v0u*~>RlR=c>Z,k#u3vWs@u2]kr<c1Z+jTqIsBv=Wla~Cw`fm2WlXdmb3!a{(arZa`bkTa%TbQTa-a9+c'!aM!/[yL=Bqug.w'RifhFvyDRj.g>vgwyk^9]k^Jv3_@WfbAARkhJw2_[x|JvB_wkoIRoKwkoJRoLd'(Y#<]gm=<9<H|yd'%_X#skDtb3awwqkgNulRkgdB#^',9:p'hJwSaxRmEBwVb8@4=H|qLu+w50&!)@3qs~?pU>Awwn;;Rn=c:Z'ARn<=<qwKvC@!/&~BqqJv6!&]eVb^z^xRge'/a%+^`#Sge}6<4Rn3=]n0Pw2>Rn8Jw0!&>Rn:>Rn6cY#a7+!a&=<wkaNw~h3z_c5Z{=wjh#=]nLKv^D!&)Vyz=bW|swYb<WetcG#T(2wxa@qVx@gD#Y&b^|V5JwG&!5bb|pg/w&RgD@x=kHs=uAvn!a%%/'+RmSRh694Ro`g-vaRmRhHv-]mlxCcS#`&ba~.5cD#Ta)P~=d,#Y(56H{>978H{Dd_#{2^Y%_+qbbb{6g3sERhsbU{?dfa.,`a(Xa<!aiX#(55RiG54RiHcI#T'WiU3RiVNvdwtfcRlKNvdd,#Y&RlHRlExQgf.1*^T'X#Sgf}6Wn4=]hfPrk>Rn7Jw0!&>Rn5>Rn9Lunw?&a2!,5<oq@@wqfdRlJj5Q~=d,#Y(~ARfcOuN]fdDKw;ay(}i!547E}j?cI#T(@5bV}iCbV}hdv(^^Tb?a40,b##Tbo!a*bR!a<b|a/!aKai!aU[yK=]o^g:v>ReGJwPZtK<7Rh+h<~El,Pv#5ReR@awwxjCg,ulRjDJv6&!]j!z?aQeeg>w=Sh<eeJw;!&axEzOg,Qosc!#*:wkeJ]eJ>x'h-u(!%Ro.w~h.zPdNZ(X,Ya![x{;9ReY;wkgxRiF:x?ap#Y&RmUg<s2Rkod]+UY0TZ'!a&A9sw<=bczLNvuw{gqzNhJwSaxRmCKuLay!#&s_Rf-55b^{uJvZa!!c%#(55Ri654wmiu5RiuawLu,vp!+}^%b_}Y9;wkgxba}o>A9:=b^}zKuh=a''!3awRk3c*'!#aHRk6c+Z&Rk5Rk4Jv)&!awRjSawd9*`#0?C2@EzMj8u<uJ5RmbjQrquJu3x,k>uq@_+=ayb^|W~ARkEOuN]k@7dhzV^X/X&a-#zRzSb`zXcJzTT#2WkVKvDBzW!%FzY9;5bbzWjQrquJu3Jw3%!b`zU=ayb^zQd:#X(T-a!6Vyywxh}=b]{Jg=u1RiAdGp~qHtzv!w(wA+a+a;<!aJaYai'anasb(=azRmV:Cbb{MLq2vb!%')RjuRjrRjtRjqx3jnqCw3!%')Rk(Rk+Rk&Rk)Lq2vb!%')Rj{RjxRjzRjwLq2vb!%')RjsRjpRjfRjex3jcqCw3!%')Rk'Rk*RjkRjl9<CbbzfOu4ARhxLq2vb!%')RjyRjvRjhRjgx=joq*uKvb!%')+-Rk.Rk%Rj~Rk-Rk#Rj}x=jdq*uKvb!%')+-Rk,Rk!Rj|RjmRjjRjidAq&qKs@uAv8Aa.'*-a@a&0!aM@a5[y73Dsy3Ds|3Dt):wxgI2sHJwJZt.~Gqxwsf0ikrzt}Rl0Jvy_[xj~HqzKv_A|D!&WfP8axRoVcf,U#k(v]v+ueunaXRf1Ju}'!g8u#Ri=jQw!sCunLprq>!,')~<5qeGzq9F{W=c##%s5au:5aU3CBE|;d4#X(D!a&6Vygx(b;#(=]ed?C2F{N<capoq2r[a&!aPa9,'Pw;5s:@@=I|,55w_h|@@=IzcP~=x'fCqB_2Wl2>aU@@=I|1OuNBc1Z+jTqIsBv=Wlc~Cw`fl2WlZ~AcTa%!Z+jTqIsBv=Wlb~Cw`fh2WlYk+uNqJsBv=WlSg,u3dca3#UXaMYa)TaB-=cM|7T#<bI}l5@B932:aV2G{BOuNBJq:|M!5Ezt=<B=C@a^<B57@2F{v>cB{/T#=ay<bI{3Jv6!a.6BKq0ah&+!5E}HP~Ef{978BaU@@=Iza<7d#.Y#978BaU@@=IzH~AJq0!(@@=IzG978BaU@@=IzFe,aU*Y&^^^bvJb,b:bFad!a,c2Ta>aL.bo6!a#CbTa'T#Re{2Wlh2@G{yg6t~Ro_NvdRfticuRQRllJv3&!x&c|zs@Jw3!%RflwpfkRlpKuL;%(!Re<@G|C2GzdhIvuBwgjAg-u0RjAKQB%!(GzZ@G|5NuuRl7d='T+Y#Vy[g<v~Rm!==G|>JvA!)@wma=]m1ifuaw&RmnLs@vT'!|/+[y,g:v>ReTJw1!#qX=x!eC{bLu+wT&)ZtZauq_~Graci&U#F|89:r_Lupvq!.)&2RlG8RfaC=x!eF{_h?rpWlmd&'!#X|&]k::xJey#`'T|+<E|&2@H|%dE#(^,g;u.RiEg6vjRiC9xCkA{O|zY#g=ucRmXKs0@!&*@G|m@awRknJuh!,3d(}gY}eJvj!%Rm):Jw3!%Rm+Rm-Ls0w(&!a(a#@b[|6cZ#X'7RkxWgAOu4ARn'dH'U#Y*Vz-Wm'CARm}d]*#a%^a*T'aK!a<9bV{PC=p*Jw4!&SgxcbB5r]idw(wBRmF7xFkt#&`(Rm/Rm8E|!JuY_9:Rl5=wrgr2:bbxd@xXfB(a*#T+!.X0X1Ta/a'T&RlDRfL>RlyARl9b[z[>RfZ:RlL:RfRwlg/ARl;9;RlxKv,A/!%7s69<74=BA5ba{-8Bde#`a<XaKYa1,a'P~=wxfB2bZ}}?C972@@=I}r8@55B9;5bb}G978B2@@=aybb}3j3vLv;<Jw3&!>Rfk=ayb^}4~Ad1#`*@@=aybb{w2@>==<bbz]dx+UY#^UaF!a9!bB'Ya1.!ajXa#%olRhD[y=3Dt#Ov5BrHKuMB%!(Rf^Wep~HrJwkiQjKr|~FRg)Ku+D#'!t5~GrF~?rDdV)UY,Z/_7RkuG{<~BrBg,rlsO:235B@bX}|d?a1!#`(6Vyn5@d##Y+jTv|vV~EfIj]uNpn~FRfH7Lq2vb1!a9-978BaU@@=Iz9978BbU}#~AJq0!(@@=Iz8978BaU@@=Iz7~AJQ|}!978BbU}!JvkaK!AdUa21-U#`a+(g/vsRn~Ou!5RPj:rmu9WhOjXuvvNr}:RhAj^v(pyw8unRn[kPr}p|u7vwv]RiSBd;pppzq@qHQa?(b.!a.a`@.|xa(hFv;Wiyj5uuv-7Riw~Cw`fg2WlU978BbU|wOuNBJqG!(P~EfD~CRlQcZ#X,k)u3vWs@u2]ksg;wEx'f@q1_2Wg.j]uNpn~FRfqJv]!15x'h{qG!(@@=IzK~CRl^j6v(us5x4i,#T(2WmY?C2F{1>Kq<aj1!*jTqIsBv=Wld~Cw`fj2Wl[j`v0u*~>RlT=c>Z,k#u3vWs@u2]kq<c1Z+jTqIsBv=Wle~Cw`fn2Wl]dn1#c(a(b^a2!b/bAT(bj!aDa7bu,a_a{c0!2T0g:v>ReD2@G{42@G{5~DpM~<5rc=Bx6i>{RT#RnI@zCx]y]z:2Jv[!zr5Awyk]9]k]dD(Y+X#6Vz.g=wKtgwhaCwgmTWj2Lu,w%_+/[y-B;b^xeg3u3Rj-2@bX{*KrJ<!+'@Wg(g?QRlC@Jv`!%b[zIwsfII}8JQ_@w|kW|=Jv(%!AqcOuNBJvEzh!bYzjLs@wP#(0!oy@>RkdJwMZtc3Dtd@BcG#T'9bWxg2@2Fznd*#Y+;2x'c}w<zizixNgwa#Z'U+!/!a'!a+w~g~z6wcn{Rn}wcnzRn|5Rh%=]nJg5vuRmvNvdRlvcprJu}w*az*a#!%.a.'Bot9qT]kj@Wg'ay2Gzv@Jv`!%b[zEwsfHI}1;ck#Ux`<Cbbx_Lu+w!a&0*!wko*wwo,So,}6Juqxf!E}PigQuyRm`d3(`#8>Rn%:A5B;bZ~%KvhCa!a2!x>k7#Uxb@b{#xaRk7Jw0!)>wwhlShl}6>wwhmShm}6CJvB!.x'hhvj{!!5Bwkhhbaz}x'hivjz~!5Bwkhibaz|xEhTrNu,v-vpD!a%&/)a3a.,%Ro2t[CE{)@3re9b]{%wjo09:rgc:Z&Ro6=<riifuaw&RmoKrNA!%(Ro4>Ro89;Ri`dSaL'UYzxZb)7Rka3xRhT&!,!#^1U}vbaz{>>@=be}yC@:D5bazzKu+A&!}{?ba}y>>@=be}wxBh[t`u~vJvr!%a!a()a,a0a4RoC=]o;Ju(!%RoGRhdwjh`=]oAg>w#Ro?g5vuRo=NvdRl|Ku]C.!&;RoEJvB!%RoORoMBx'h[v+_?w~h`}~5?w~hd~!xKh]oiptu-utv.vp!#%&a30a@a'a+(a/aOp(o~p!RoDJu(!%RoHRhewjha=]oBNvdRl}g>w#Ro@g5vuRo>c[#X']o<CauRoRAd-#Y':RkpauRoQKu]C.!&;RoFJvB!%RoNRoPBx'h]v+_?w~ha}t5?w~he}ue!/UbhYacXaW^Tc&a;b:a-c/#b&aja1(!cL+!bKbt!bmcRc9aIc?8[yW3Dtt94Rg`Jv}!&SiRMzBhEebShEMNuPRe>x7gL#TzuwjirRipc<Z&>on;>z=h-MSh.Mwqczx'a7vj&!>Re4@=ResJt__NuPRi*NuPRi)j]uNr|~FRfzKrJ>_+@Wfy@Wf]2WocKrJ<!+'@Wg%g/QRl@@Jv`!&awRl<wsfFIzgLu(w*!.*&ShBMwvhIRhI9;RhNx1hK'!#Sn]Mx1hK~0!#:2<H~7cNu+w7D*'1ZtW>Rn1~?rOc:Z&Rn2=<rQ<7wjh&=BSnLMc]#X(6Vz)w[b=a!U#9wzgMc3#&(RgMRitRis<x,gKt`ax!&+SioM=BSilMc3#&(RgKRinRimKurB,!&SiQMzBhDebShDM6BJQ!(P~Efx978B2@@=I}WLrJw!!,a*&@G}O@9wkibRid@@x'fKwC!&SlDMSfLMjUv~Q~EfKKv3@a+!(hFv-]mpx/hYZ(C5RiWz<o/MwkhY?So/M@x,gbvfB*&!SgEM:SoeeehFu3:Rgbda(,^TZa)X/7Sg[eb:2RgI~BrMC@wgkc:wwkcRerx3h(uUvK!&*,SnOM4Sh*MArRg;wHRh(x=h;rJvPwI!a4',a'0@Wg&=BSh/Mg>w=Rh=g3w*wwgGRgGcW(X#;Sg}M2Gzk@Jv`!&awRl=wsfGIz`dKZ*T'Y-:RhR7RhQg5u-p`j6v(us5d,#Y+~Awkia?RicOuNBwkibba}Ld6p~tyu_vbAa'a+!a/'a3aEa8a!>Sh,ebJv{!&Sh@ebSaReb9;SgwebNuPRi(NvdRl)NuPRi'hHu^<Rm^Jvv_@Wl(g;u1Si/ebKu'B&!*Sh?eb@Wl'z@aPeb95Si.ebcpputyvjB)!,&a+0a%ShAMWeK@G}C@WfJ9;RhMwvhH9w{ia}ix,hJvRA1(!zAn[MRhHx1hJ~*!#hFv(BSn[MBJQ!(@@=I~'978B2@@=I}2db.Ua<'X}+T#a0XaG2G}E;wkg|wuh!Rh!x,hZu,@)!&So0MVy)C5RiXACJvB!&5RiY5RiZg8w)cG}*T#2@bU}=KsA>(!a.3wkhZba~(x,h^u(A!&(SoCMRhb5Bz=h[eb?w~hb~6x,h_u(A!&(SoDMRhc5Bz=h]eb?w~hc~6e)aA1T#T,^^^c-bMb&blcPaP(a/!0!bA=b5c@a(!bfbrc#2afwmhARnjwchORnp2Wlf3DtsNvdRl-2@wpa<]m0bx(#:awRk2@Jw3!%RfhwpfgRlnKQB%!(G{V@G|'NuuRl6d='T+Y#VyUg<v~Rl~==G|<Jv+'!aYShC}6@B<5?ba~8@Jw3'!g2QRljhLrpWlOd+#Y'g.w'rIg>w*wgj@g-u0Rj@Lu+wT&)ZtUauq]~GrGci&U#F|39:rELrNvj!.%*RhCwunfw~nf~:9;Ri]>wtnhg;wHRnhx3hDs@v~!/+'@Wfr@9RkSNu&Rlo=@<5GzoKs0@_+@Wl+@awRkmJuh!-3d(}pY#qWJvj!%Rm(:Jw3!%Rm,Rm*de&!1U-U#`)Re;@G|.@9Ri82@wjfvRlq=@<5GzpLvOvr!).&2RlF8Rf`C=x!eE{.Jw3_g2QRlkhLrpWlPde(!#U{s,UXa*Ta'[y'g:v>ReS;x0PZ&RnlRnn~HrKJw1}f!=x!eB|2w]aP(#Xa&a*Ta.Ua2a7=]iOd'#Y&Ro&WnWg;u.RiDg6vjRiBNvdRlzhNvj]nYJuW_2Wm3x)kFze{9d])!a.!,Y01!#&aC!a3RndC=ox~BrC@2b^{pg,rlse7x'ksuq!%Rm.E{xidw(wBRmGx9o+)X#wwo-So-}69:Rl4@xSf@a#XZ'X)X,Ta(/ARl8b[xc>RfY:RlI:RfQwlg.ARl:9;Rlwdn'#^XafaQa1X1TaHTa)@b[{zcZ#X'7RkwWg@Ou4ARn&x)kG#{,g7u/RkGdH'U#Y*Vz'Wm&CARm|bx#(A]gUbUzJj9Q~=d,#Y(56H}l978H{U7d,0#U*2>ABb_xZ978BbU{e~AJQ{g!978BbU{hxMh?ad{oUYZ.x1h?{l!#:2<H{mx3n[t{vl!,&a%3Ro(z=iS}6ARnr=Bwsn^wvn`Rnbd`*T}B0!#^X'BG{c9b]{a>>@=be}F?JvS!&BG{d7BG}(Bde#`a1X,Ya@!a'P~=wxf@2bZ}I56B2@@=aybb}08@55B9;5bb}<j3vLv;<Jw3&!>Rfg=ayb^}&OuNBKuLA!)a!P~=x#fD{f2@>==<bbzl?C972@@=Ix^d6rSu,v7w*C(0a)a6#B+a%!sQ[y?3Dt%3[xn~<5rLOu!5p@Ku+D#'!t7~GrP~?rNKvlaya7'!h+v-5qMg=t|cd,U#5AAaa5Abb{S@52B5@a[@52B5Gx[iXueu;d<#`a(!/549C;ag>23ExY5@Dah89b^~689Jv)!~2b[~1Lv'w(%*!a#bX|aPrmawRe]keu7uhv-q6rxu,q`xTo]/a5aU!bNaDXbi!b-!ao!b<bwA!#5@B932:aV2G|:d-)Y#hJrL>RhG<7@C5<H|_=Cau:5aj5@B932:bJ|ng>vIbs)#?C2F|9jPv0w.vISh-MKvUaz(.!9ABbb|[5;5<H|Eg>unwfh;9:4E|YjQsBt|vjx'hYq3!(?C2F|J:2<BaY?C2F|GOu!5x,g|p{ah!-(?C2F|c9:4E|OjXuvvNr}:Rh&i[w*t|cd+U#jJvsu)vsSn~Mkfrmu9p}u7vwv]So!McW#Xa!ax5@A5aY:5;5<H|>kJv~vYrquJu3x4ib#T)2@SmZM?C2F|Bj:rmu9@xPhI(a*a#U#`a3-5Abb|L~@:RhK9:4E|0@52B5G|#C::aY?C2F|-:2<BaY?C2F|.5Jvk!a)javYrquJu3x4ia#T)2@SmYM?C2F|HAxPhH(!a#U#`a*-5Abb|4~@:RhJ9:4E|R@52B5G|F:2<BaY?C2F|Sc^#Xa2j=Qq5CJvB!-g<v{z;hhM?C2F|Zi[vrv{z;hiM?C2F|XKsA>!a)-g<v{z;h[eb?C2F|]i[vrv{z;h]eb?C2F|^iZu.vix,hZq3ah!.(?C2F|QOu!5ShXM:2<BaY?C2F|P",13494,2713,49,25,61),Dn=new Uint16Array([512,26465,29036,7,0,2,4,116,24638,116,24636,8693,29807,24610,621,1,0,0,3,112,24614,111,115,24615]),I;(function(e){e[e.VALUE_LENGTH=49152]=`VALUE_LENGTH`,e[e.FLAG13=8192]=`FLAG13`,e[e.BRANCH_LENGTH=8064]=`BRANCH_LENGTH`,e[e.JUMP_TABLE=127]=`JUMP_TABLE`,e[e.VALUE_MASK=8191]=`VALUE_MASK`})(I||={});var On;(function(e){e[e.AMP=38]=`AMP`,e[e.NUM=35]=`NUM`,e[e.SEMI=59]=`SEMI`,e[e.EQUALS=61]=`EQUALS`,e[e.ZERO=48]=`ZERO`,e[e.NINE=57]=`NINE`,e[e.LOWER_A=97]=`LOWER_A`,e[e.LOWER_X=120]=`LOWER_X`})(On||={});var kn=32;function An(e){return e-On.ZERO>>>0<=9}function jn(e){return(e|kn)-On.LOWER_A>>>0<=5}function Mn(e){return(e|kn)-On.LOWER_A>>>0<=25}function Nn(e){return e===On.EQUALS||Mn(e)||An(e)}var Pn;(function(e){e[e.EntityStart=0]=`EntityStart`,e[e.NumericStart=1]=`NumericStart`,e[e.NumericDecimal=2]=`NumericDecimal`,e[e.NumericHex=3]=`NumericHex`,e[e.NamedEntity=4]=`NamedEntity`})(Pn||={});var Fn;(function(e){e[e.Legacy=0]=`Legacy`,e[e.Strict=1]=`Strict`,e[e.Attribute=2]=`Attribute`})(Fn||={});var In=class{decodeTree;emitCodePoint;errors;state=Pn.EntityStart;consumed=1;result=0;treeIndex=0;excess=1;decodeMode=Fn.Strict;runConsumed=0;constructor(e,t,n){this.decodeTree=e,this.emitCodePoint=t,this.errors=n}startEntity(e){this.decodeMode=e,this.state=Pn.EntityStart,this.result=0,this.treeIndex=0,this.excess=1,this.consumed=1,this.runConsumed=0}write(e,t){switch(this.state){case Pn.EntityStart:return e.charCodeAt(t)===On.NUM?(this.state=Pn.NumericStart,this.consumed+=1,this.stateNumericStart(e,t+1)):(this.state=Pn.NamedEntity,this.stateNamedEntity(e,t));case Pn.NumericStart:return this.stateNumericStart(e,t);case Pn.NumericDecimal:return this.stateNumericDecimal(e,t);case Pn.NumericHex:return this.stateNumericHex(e,t);default:return this.stateNamedEntity(e,t)}}stateNumericStart(e,t){return t>=e.length?-1:(e.charCodeAt(t)|kn)===On.LOWER_X?(this.state=Pn.NumericHex,this.consumed+=1,this.stateNumericHex(e,t+1)):(this.state=Pn.NumericDecimal,this.stateNumericDecimal(e,t))}stateNumericHex(e,t){let n=e.length,{result:r}=this,{consumed:i}=this;for(;t<n;){let n=e.charCodeAt(t);if(An(n)||jn(n)){let e=n<=On.NINE?n-On.ZERO:(n|kn)-On.LOWER_A+10;r=r*16+e,i+=1,t+=1}else return this.result=r,this.consumed=i,this.emitNumericEntity(n,3)}return this.result=r,this.consumed=i,-1}stateNumericDecimal(e,t){let n=e.length,{result:r}=this,{consumed:i}=this;for(;t<n;){let n=e.charCodeAt(t)-On.ZERO;if(n>>>0>9)return this.result=r,this.consumed=i,this.emitNumericEntity(n+On.ZERO,2);r=r*10+n,i+=1,t+=1}return this.result=r,this.consumed=i,-1}emitNumericEntity(e,t){if(this.consumed<=t)return this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed),0;if(e===On.SEMI)this.consumed+=1;else if(this.decodeMode===Fn.Strict)return 0;return this.emitCodePoint((this.decodeTree===Dn?Cn:Sn)(this.result),this.consumed),this.errors&&(e!==On.SEMI&&this.errors.missingSemicolonAfterCharacterReference(),this.errors.validateNumericCharacterReference(this.result)),this.consumed}flushAndEmitLegacyOrReject(e,t,n,r){return this.consumed=e,this.excess=t,this.result===0||this.decodeMode===Fn.Attribute&&(r===0||t>1||Nn(n))?0:this.emitNotTerminatedNamedEntity()}stateNamedEntity(e,t){let{decodeTree:n}=this,r=e.length,i=this.decodeMode===Fn.Strict,{treeIndex:a}=this,{excess:o}=this,{consumed:s}=this,c=n[a];for(;t<r;){for(;(c&(I.VALUE_LENGTH|I.FLAG13))===0&&(c&I.JUMP_TABLE)!==0;){let i=e.charCodeAt(t),l=c&I.JUMP_TABLE,u=(c&I.BRANCH_LENGTH)>>7;if(u===0){if(i!==l)return this.flushAndEmitLegacyOrReject(s,o,i,0);a+=1}else{let e=i-l;if(e>>>0>=u)return this.flushAndEmitLegacyOrReject(s,o,i,0);let t=n[a+1+e];if(t===0)return this.flushAndEmitLegacyOrReject(s,o,i,0);a=a+u+t&65535}if(c=n[a],t+=1,o+=1,t>=r)break}if(t>=r)break;if((c&(I.VALUE_LENGTH|I.FLAG13))===I.FLAG13){let i=(c&I.BRANCH_LENGTH)>>7,{runConsumed:l}=this;if(l===0){let n=e.charCodeAt(t);if(n!==(c&I.JUMP_TABLE))return this.flushAndEmitLegacyOrReject(s,o,n,0);t+=1,o+=1,l=1}for(;l<i;){if(t>=r)return this.treeIndex=a,this.excess=o,this.consumed=s,this.runConsumed=l,-1;let i=l-1,c=n[a+1+(i>>1)]>>((i&1)<<3)&255,u=e.charCodeAt(t);if(u!==c)return this.runConsumed=0,this.flushAndEmitLegacyOrReject(s,o,u,0);t+=1,o+=1,l+=1}this.runConsumed=0,a+=1+(i>>1),c=n[a];continue}let l=c>>>14,u=e.charCodeAt(t);if(l!==0){if(!i&&(c&I.FLAG13)===0&&(this.result=a,s+=o-1,o=1),u===On.SEMI)return this.emitNamedEntityData(a,l,s+o);if(l===1)return this.flushAndEmitLegacyOrReject(s,o,u,l)}let d=Ln(n,c,a+(l||1),u);if(d<0)return this.flushAndEmitLegacyOrReject(s,o,u,l);a=d,c=n[a],t+=1,o+=1}return!i&&c>>>14&&(c&I.FLAG13)===0&&(this.result=a,s+=o-1,o=1),this.treeIndex=a,this.excess=o,this.consumed=s,-1}emitNotTerminatedNamedEntity(){let{result:e,decodeTree:t}=this,n=t[e]>>>14;return this.emitNamedEntityData(e,n,this.consumed),this.errors?.missingSemicolonAfterCharacterReference(),this.consumed}emitNamedEntityData(e,t,n){let{decodeTree:r}=this;return this.emitCodePoint(t===1?r[e]&I.VALUE_MASK:r[e+1],n),t===3&&this.emitCodePoint(r[e+2],n),n}end(){switch(this.state){case Pn.NamedEntity:return this.result!==0&&(this.decodeMode!==Fn.Attribute||this.result===this.treeIndex)?this.emitNotTerminatedNamedEntity():0;case Pn.NumericDecimal:return this.emitNumericEntity(0,2);case Pn.NumericHex:return this.emitNumericEntity(0,3);case Pn.NumericStart:return this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed),0;default:return 0}}};function Ln(e,t,n,r){let i=(t&I.BRANCH_LENGTH)>>7,a=t&I.JUMP_TABLE;if(a){if(i===0)return r===a?n:-1;let t=r-a;if(t>>>0>=i)return-1;let o=e[n+t];return o===0?-1:n+i+o-1&65535}if(i===0)return-1;let o=i+1>>1,s=n+o+i;for(let t=0;t<i;t++){let i=e[n+(t>>1)]>>((t&1)<<3)&255;if(i===r)return s+e[n+o+t]&65535;if(i>r)return-1}return-1}var L;(function(e){e.HTML=`http://www.w3.org/1999/xhtml`,e.MATHML=`http://www.w3.org/1998/Math/MathML`,e.SVG=`http://www.w3.org/2000/svg`,e.XLINK=`http://www.w3.org/1999/xlink`,e.XML=`http://www.w3.org/XML/1998/namespace`,e.XMLNS=`http://www.w3.org/2000/xmlns/`})(L||={});var Rn;(function(e){e.TYPE=`type`,e.ACTION=`action`,e.ENCODING=`encoding`,e.PROMPT=`prompt`,e.NAME=`name`,e.COLOR=`color`,e.FACE=`face`,e.SIZE=`size`})(Rn||={});var zn;(function(e){e.NO_QUIRKS=`no-quirks`,e.QUIRKS=`quirks`,e.LIMITED_QUIRKS=`limited-quirks`})(zn||={});var R;(function(e){e.A=`a`,e.ADDRESS=`address`,e.ANNOTATION_XML=`annotation-xml`,e.APPLET=`applet`,e.AREA=`area`,e.ARTICLE=`article`,e.ASIDE=`aside`,e.B=`b`,e.BASE=`base`,e.BASEFONT=`basefont`,e.BGSOUND=`bgsound`,e.BIG=`big`,e.BLOCKQUOTE=`blockquote`,e.BODY=`body`,e.BR=`br`,e.BUTTON=`button`,e.CAPTION=`caption`,e.CENTER=`center`,e.CODE=`code`,e.COL=`col`,e.COLGROUP=`colgroup`,e.DD=`dd`,e.DESC=`desc`,e.DETAILS=`details`,e.DIALOG=`dialog`,e.DIR=`dir`,e.DIV=`div`,e.DL=`dl`,e.DT=`dt`,e.EM=`em`,e.EMBED=`embed`,e.FIELDSET=`fieldset`,e.FIGCAPTION=`figcaption`,e.FIGURE=`figure`,e.FONT=`font`,e.FOOTER=`footer`,e.FOREIGN_OBJECT=`foreignObject`,e.FORM=`form`,e.FRAME=`frame`,e.FRAMESET=`frameset`,e.H1=`h1`,e.H2=`h2`,e.H3=`h3`,e.H4=`h4`,e.H5=`h5`,e.H6=`h6`,e.HEAD=`head`,e.HEADER=`header`,e.HGROUP=`hgroup`,e.HR=`hr`,e.HTML=`html`,e.I=`i`,e.IMG=`img`,e.IMAGE=`image`,e.INPUT=`input`,e.IFRAME=`iframe`,e.KEYGEN=`keygen`,e.LABEL=`label`,e.LI=`li`,e.LINK=`link`,e.LISTING=`listing`,e.MAIN=`main`,e.MALIGNMARK=`malignmark`,e.MARQUEE=`marquee`,e.MATH=`math`,e.MENU=`menu`,e.META=`meta`,e.MGLYPH=`mglyph`,e.MI=`mi`,e.MO=`mo`,e.MN=`mn`,e.MS=`ms`,e.MTEXT=`mtext`,e.NAV=`nav`,e.NOBR=`nobr`,e.NOFRAMES=`noframes`,e.NOEMBED=`noembed`,e.NOSCRIPT=`noscript`,e.OBJECT=`object`,e.OL=`ol`,e.OPTGROUP=`optgroup`,e.OPTION=`option`,e.P=`p`,e.PARAM=`param`,e.PLAINTEXT=`plaintext`,e.PRE=`pre`,e.RB=`rb`,e.RP=`rp`,e.RT=`rt`,e.RTC=`rtc`,e.RUBY=`ruby`,e.S=`s`,e.SCRIPT=`script`,e.SEARCH=`search`,e.SECTION=`section`,e.SELECT=`select`,e.SOURCE=`source`,e.SMALL=`small`,e.SPAN=`span`,e.STRIKE=`strike`,e.STRONG=`strong`,e.STYLE=`style`,e.SUB=`sub`,e.SUMMARY=`summary`,e.SUP=`sup`,e.TABLE=`table`,e.TBODY=`tbody`,e.TEMPLATE=`template`,e.TEXTAREA=`textarea`,e.TFOOT=`tfoot`,e.TD=`td`,e.TH=`th`,e.THEAD=`thead`,e.TITLE=`title`,e.TR=`tr`,e.TRACK=`track`,e.TT=`tt`,e.U=`u`,e.UL=`ul`,e.SVG=`svg`,e.VAR=`var`,e.WBR=`wbr`,e.XMP=`xmp`})(R||={});var z;(function(e){e[e.UNKNOWN=0]=`UNKNOWN`,e[e.A=1]=`A`,e[e.ADDRESS=2]=`ADDRESS`,e[e.ANNOTATION_XML=3]=`ANNOTATION_XML`,e[e.APPLET=4]=`APPLET`,e[e.AREA=5]=`AREA`,e[e.ARTICLE=6]=`ARTICLE`,e[e.ASIDE=7]=`ASIDE`,e[e.B=8]=`B`,e[e.BASE=9]=`BASE`,e[e.BASEFONT=10]=`BASEFONT`,e[e.BGSOUND=11]=`BGSOUND`,e[e.BIG=12]=`BIG`,e[e.BLOCKQUOTE=13]=`BLOCKQUOTE`,e[e.BODY=14]=`BODY`,e[e.BR=15]=`BR`,e[e.BUTTON=16]=`BUTTON`,e[e.CAPTION=17]=`CAPTION`,e[e.CENTER=18]=`CENTER`,e[e.CODE=19]=`CODE`,e[e.COL=20]=`COL`,e[e.COLGROUP=21]=`COLGROUP`,e[e.DD=22]=`DD`,e[e.DESC=23]=`DESC`,e[e.DETAILS=24]=`DETAILS`,e[e.DIALOG=25]=`DIALOG`,e[e.DIR=26]=`DIR`,e[e.DIV=27]=`DIV`,e[e.DL=28]=`DL`,e[e.DT=29]=`DT`,e[e.EM=30]=`EM`,e[e.EMBED=31]=`EMBED`,e[e.FIELDSET=32]=`FIELDSET`,e[e.FIGCAPTION=33]=`FIGCAPTION`,e[e.FIGURE=34]=`FIGURE`,e[e.FONT=35]=`FONT`,e[e.FOOTER=36]=`FOOTER`,e[e.FOREIGN_OBJECT=37]=`FOREIGN_OBJECT`,e[e.FORM=38]=`FORM`,e[e.FRAME=39]=`FRAME`,e[e.FRAMESET=40]=`FRAMESET`,e[e.H1=41]=`H1`,e[e.H2=42]=`H2`,e[e.H3=43]=`H3`,e[e.H4=44]=`H4`,e[e.H5=45]=`H5`,e[e.H6=46]=`H6`,e[e.HEAD=47]=`HEAD`,e[e.HEADER=48]=`HEADER`,e[e.HGROUP=49]=`HGROUP`,e[e.HR=50]=`HR`,e[e.HTML=51]=`HTML`,e[e.I=52]=`I`,e[e.IMG=53]=`IMG`,e[e.IMAGE=54]=`IMAGE`,e[e.INPUT=55]=`INPUT`,e[e.IFRAME=56]=`IFRAME`,e[e.KEYGEN=57]=`KEYGEN`,e[e.LABEL=58]=`LABEL`,e[e.LI=59]=`LI`,e[e.LINK=60]=`LINK`,e[e.LISTING=61]=`LISTING`,e[e.MAIN=62]=`MAIN`,e[e.MALIGNMARK=63]=`MALIGNMARK`,e[e.MARQUEE=64]=`MARQUEE`,e[e.MATH=65]=`MATH`,e[e.MENU=66]=`MENU`,e[e.META=67]=`META`,e[e.MGLYPH=68]=`MGLYPH`,e[e.MI=69]=`MI`,e[e.MO=70]=`MO`,e[e.MN=71]=`MN`,e[e.MS=72]=`MS`,e[e.MTEXT=73]=`MTEXT`,e[e.NAV=74]=`NAV`,e[e.NOBR=75]=`NOBR`,e[e.NOFRAMES=76]=`NOFRAMES`,e[e.NOEMBED=77]=`NOEMBED`,e[e.NOSCRIPT=78]=`NOSCRIPT`,e[e.OBJECT=79]=`OBJECT`,e[e.OL=80]=`OL`,e[e.OPTGROUP=81]=`OPTGROUP`,e[e.OPTION=82]=`OPTION`,e[e.P=83]=`P`,e[e.PARAM=84]=`PARAM`,e[e.PLAINTEXT=85]=`PLAINTEXT`,e[e.PRE=86]=`PRE`,e[e.RB=87]=`RB`,e[e.RP=88]=`RP`,e[e.RT=89]=`RT`,e[e.RTC=90]=`RTC`,e[e.RUBY=91]=`RUBY`,e[e.S=92]=`S`,e[e.SCRIPT=93]=`SCRIPT`,e[e.SEARCH=94]=`SEARCH`,e[e.SECTION=95]=`SECTION`,e[e.SELECT=96]=`SELECT`,e[e.SOURCE=97]=`SOURCE`,e[e.SMALL=98]=`SMALL`,e[e.SPAN=99]=`SPAN`,e[e.STRIKE=100]=`STRIKE`,e[e.STRONG=101]=`STRONG`,e[e.STYLE=102]=`STYLE`,e[e.SUB=103]=`SUB`,e[e.SUMMARY=104]=`SUMMARY`,e[e.SUP=105]=`SUP`,e[e.TABLE=106]=`TABLE`,e[e.TBODY=107]=`TBODY`,e[e.TEMPLATE=108]=`TEMPLATE`,e[e.TEXTAREA=109]=`TEXTAREA`,e[e.TFOOT=110]=`TFOOT`,e[e.TD=111]=`TD`,e[e.TH=112]=`TH`,e[e.THEAD=113]=`THEAD`,e[e.TITLE=114]=`TITLE`,e[e.TR=115]=`TR`,e[e.TRACK=116]=`TRACK`,e[e.TT=117]=`TT`,e[e.U=118]=`U`,e[e.UL=119]=`UL`,e[e.SVG=120]=`SVG`,e[e.VAR=121]=`VAR`,e[e.WBR=122]=`WBR`,e[e.XMP=123]=`XMP`})(z||={});var Bn=new Map([[R.A,z.A],[R.ADDRESS,z.ADDRESS],[R.ANNOTATION_XML,z.ANNOTATION_XML],[R.APPLET,z.APPLET],[R.AREA,z.AREA],[R.ARTICLE,z.ARTICLE],[R.ASIDE,z.ASIDE],[R.B,z.B],[R.BASE,z.BASE],[R.BASEFONT,z.BASEFONT],[R.BGSOUND,z.BGSOUND],[R.BIG,z.BIG],[R.BLOCKQUOTE,z.BLOCKQUOTE],[R.BODY,z.BODY],[R.BR,z.BR],[R.BUTTON,z.BUTTON],[R.CAPTION,z.CAPTION],[R.CENTER,z.CENTER],[R.CODE,z.CODE],[R.COL,z.COL],[R.COLGROUP,z.COLGROUP],[R.DD,z.DD],[R.DESC,z.DESC],[R.DETAILS,z.DETAILS],[R.DIALOG,z.DIALOG],[R.DIR,z.DIR],[R.DIV,z.DIV],[R.DL,z.DL],[R.DT,z.DT],[R.EM,z.EM],[R.EMBED,z.EMBED],[R.FIELDSET,z.FIELDSET],[R.FIGCAPTION,z.FIGCAPTION],[R.FIGURE,z.FIGURE],[R.FONT,z.FONT],[R.FOOTER,z.FOOTER],[R.FOREIGN_OBJECT,z.FOREIGN_OBJECT],[R.FORM,z.FORM],[R.FRAME,z.FRAME],[R.FRAMESET,z.FRAMESET],[R.H1,z.H1],[R.H2,z.H2],[R.H3,z.H3],[R.H4,z.H4],[R.H5,z.H5],[R.H6,z.H6],[R.HEAD,z.HEAD],[R.HEADER,z.HEADER],[R.HGROUP,z.HGROUP],[R.HR,z.HR],[R.HTML,z.HTML],[R.I,z.I],[R.IMG,z.IMG],[R.IMAGE,z.IMAGE],[R.INPUT,z.INPUT],[R.IFRAME,z.IFRAME],[R.KEYGEN,z.KEYGEN],[R.LABEL,z.LABEL],[R.LI,z.LI],[R.LINK,z.LINK],[R.LISTING,z.LISTING],[R.MAIN,z.MAIN],[R.MALIGNMARK,z.MALIGNMARK],[R.MARQUEE,z.MARQUEE],[R.MATH,z.MATH],[R.MENU,z.MENU],[R.META,z.META],[R.MGLYPH,z.MGLYPH],[R.MI,z.MI],[R.MO,z.MO],[R.MN,z.MN],[R.MS,z.MS],[R.MTEXT,z.MTEXT],[R.NAV,z.NAV],[R.NOBR,z.NOBR],[R.NOFRAMES,z.NOFRAMES],[R.NOEMBED,z.NOEMBED],[R.NOSCRIPT,z.NOSCRIPT],[R.OBJECT,z.OBJECT],[R.OL,z.OL],[R.OPTGROUP,z.OPTGROUP],[R.OPTION,z.OPTION],[R.P,z.P],[R.PARAM,z.PARAM],[R.PLAINTEXT,z.PLAINTEXT],[R.PRE,z.PRE],[R.RB,z.RB],[R.RP,z.RP],[R.RT,z.RT],[R.RTC,z.RTC],[R.RUBY,z.RUBY],[R.S,z.S],[R.SCRIPT,z.SCRIPT],[R.SEARCH,z.SEARCH],[R.SECTION,z.SECTION],[R.SELECT,z.SELECT],[R.SOURCE,z.SOURCE],[R.SMALL,z.SMALL],[R.SPAN,z.SPAN],[R.STRIKE,z.STRIKE],[R.STRONG,z.STRONG],[R.STYLE,z.STYLE],[R.SUB,z.SUB],[R.SUMMARY,z.SUMMARY],[R.SUP,z.SUP],[R.TABLE,z.TABLE],[R.TBODY,z.TBODY],[R.TEMPLATE,z.TEMPLATE],[R.TEXTAREA,z.TEXTAREA],[R.TFOOT,z.TFOOT],[R.TD,z.TD],[R.TH,z.TH],[R.THEAD,z.THEAD],[R.TITLE,z.TITLE],[R.TR,z.TR],[R.TRACK,z.TRACK],[R.TT,z.TT],[R.U,z.U],[R.UL,z.UL],[R.SVG,z.SVG],[R.VAR,z.VAR],[R.WBR,z.WBR],[R.XMP,z.XMP]]);function Vn(e){return Bn.get(e)??z.UNKNOWN}var B=z,Hn={[L.HTML]:new Set([B.ADDRESS,B.APPLET,B.AREA,B.ARTICLE,B.ASIDE,B.BASE,B.BASEFONT,B.BGSOUND,B.BLOCKQUOTE,B.BODY,B.BR,B.BUTTON,B.CAPTION,B.CENTER,B.COL,B.COLGROUP,B.DD,B.DETAILS,B.DIR,B.DIV,B.DL,B.DT,B.EMBED,B.FIELDSET,B.FIGCAPTION,B.FIGURE,B.FOOTER,B.FORM,B.FRAME,B.FRAMESET,B.H1,B.H2,B.H3,B.H4,B.H5,B.H6,B.HEAD,B.HEADER,B.HGROUP,B.HR,B.HTML,B.IFRAME,B.IMG,B.INPUT,B.LI,B.LINK,B.LISTING,B.MAIN,B.MARQUEE,B.MENU,B.META,B.NAV,B.NOEMBED,B.NOFRAMES,B.NOSCRIPT,B.OBJECT,B.OL,B.P,B.PARAM,B.PLAINTEXT,B.PRE,B.SCRIPT,B.SECTION,B.SELECT,B.SOURCE,B.STYLE,B.SUMMARY,B.TABLE,B.TBODY,B.TD,B.TEMPLATE,B.TEXTAREA,B.TFOOT,B.TH,B.THEAD,B.TITLE,B.TR,B.TRACK,B.UL,B.WBR,B.XMP]),[L.MATHML]:new Set([B.MI,B.MO,B.MN,B.MS,B.MTEXT,B.ANNOTATION_XML]),[L.SVG]:new Set([B.TITLE,B.FOREIGN_OBJECT,B.DESC]),[L.XLINK]:new Set,[L.XML]:new Set,[L.XMLNS]:new Set},Un=new Set([B.H1,B.H2,B.H3,B.H4,B.H5,B.H6]);R.STYLE,R.SCRIPT,R.XMP,R.IFRAME,R.NOEMBED,R.NOFRAMES,R.PLAINTEXT;var V;(function(e){e[e.DATA=0]=`DATA`,e[e.RCDATA=1]=`RCDATA`,e[e.RAWTEXT=2]=`RAWTEXT`,e[e.SCRIPT_DATA=3]=`SCRIPT_DATA`,e[e.PLAINTEXT=4]=`PLAINTEXT`,e[e.TAG_OPEN=5]=`TAG_OPEN`,e[e.END_TAG_OPEN=6]=`END_TAG_OPEN`,e[e.TAG_NAME=7]=`TAG_NAME`,e[e.RCDATA_LESS_THAN_SIGN=8]=`RCDATA_LESS_THAN_SIGN`,e[e.RCDATA_END_TAG_OPEN=9]=`RCDATA_END_TAG_OPEN`,e[e.RCDATA_END_TAG_NAME=10]=`RCDATA_END_TAG_NAME`,e[e.RAWTEXT_LESS_THAN_SIGN=11]=`RAWTEXT_LESS_THAN_SIGN`,e[e.RAWTEXT_END_TAG_OPEN=12]=`RAWTEXT_END_TAG_OPEN`,e[e.RAWTEXT_END_TAG_NAME=13]=`RAWTEXT_END_TAG_NAME`,e[e.SCRIPT_DATA_LESS_THAN_SIGN=14]=`SCRIPT_DATA_LESS_THAN_SIGN`,e[e.SCRIPT_DATA_END_TAG_OPEN=15]=`SCRIPT_DATA_END_TAG_OPEN`,e[e.SCRIPT_DATA_END_TAG_NAME=16]=`SCRIPT_DATA_END_TAG_NAME`,e[e.SCRIPT_DATA_ESCAPE_START=17]=`SCRIPT_DATA_ESCAPE_START`,e[e.SCRIPT_DATA_ESCAPE_START_DASH=18]=`SCRIPT_DATA_ESCAPE_START_DASH`,e[e.SCRIPT_DATA_ESCAPED=19]=`SCRIPT_DATA_ESCAPED`,e[e.SCRIPT_DATA_ESCAPED_DASH=20]=`SCRIPT_DATA_ESCAPED_DASH`,e[e.SCRIPT_DATA_ESCAPED_DASH_DASH=21]=`SCRIPT_DATA_ESCAPED_DASH_DASH`,e[e.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN=22]=`SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN`,e[e.SCRIPT_DATA_ESCAPED_END_TAG_OPEN=23]=`SCRIPT_DATA_ESCAPED_END_TAG_OPEN`,e[e.SCRIPT_DATA_ESCAPED_END_TAG_NAME=24]=`SCRIPT_DATA_ESCAPED_END_TAG_NAME`,e[e.SCRIPT_DATA_DOUBLE_ESCAPE_START=25]=`SCRIPT_DATA_DOUBLE_ESCAPE_START`,e[e.SCRIPT_DATA_DOUBLE_ESCAPED=26]=`SCRIPT_DATA_DOUBLE_ESCAPED`,e[e.SCRIPT_DATA_DOUBLE_ESCAPED_DASH=27]=`SCRIPT_DATA_DOUBLE_ESCAPED_DASH`,e[e.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH=28]=`SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH`,e[e.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN=29]=`SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN`,e[e.SCRIPT_DATA_DOUBLE_ESCAPE_END=30]=`SCRIPT_DATA_DOUBLE_ESCAPE_END`,e[e.BEFORE_ATTRIBUTE_NAME=31]=`BEFORE_ATTRIBUTE_NAME`,e[e.ATTRIBUTE_NAME=32]=`ATTRIBUTE_NAME`,e[e.AFTER_ATTRIBUTE_NAME=33]=`AFTER_ATTRIBUTE_NAME`,e[e.BEFORE_ATTRIBUTE_VALUE=34]=`BEFORE_ATTRIBUTE_VALUE`,e[e.ATTRIBUTE_VALUE_DOUBLE_QUOTED=35]=`ATTRIBUTE_VALUE_DOUBLE_QUOTED`,e[e.ATTRIBUTE_VALUE_SINGLE_QUOTED=36]=`ATTRIBUTE_VALUE_SINGLE_QUOTED`,e[e.ATTRIBUTE_VALUE_UNQUOTED=37]=`ATTRIBUTE_VALUE_UNQUOTED`,e[e.AFTER_ATTRIBUTE_VALUE_QUOTED=38]=`AFTER_ATTRIBUTE_VALUE_QUOTED`,e[e.SELF_CLOSING_START_TAG=39]=`SELF_CLOSING_START_TAG`,e[e.BOGUS_COMMENT=40]=`BOGUS_COMMENT`,e[e.MARKUP_DECLARATION_OPEN=41]=`MARKUP_DECLARATION_OPEN`,e[e.COMMENT_START=42]=`COMMENT_START`,e[e.COMMENT_START_DASH=43]=`COMMENT_START_DASH`,e[e.COMMENT=44]=`COMMENT`,e[e.COMMENT_LESS_THAN_SIGN=45]=`COMMENT_LESS_THAN_SIGN`,e[e.COMMENT_LESS_THAN_SIGN_BANG=46]=`COMMENT_LESS_THAN_SIGN_BANG`,e[e.COMMENT_LESS_THAN_SIGN_BANG_DASH=47]=`COMMENT_LESS_THAN_SIGN_BANG_DASH`,e[e.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH=48]=`COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH`,e[e.COMMENT_END_DASH=49]=`COMMENT_END_DASH`,e[e.COMMENT_END=50]=`COMMENT_END`,e[e.COMMENT_END_BANG=51]=`COMMENT_END_BANG`,e[e.DOCTYPE=52]=`DOCTYPE`,e[e.BEFORE_DOCTYPE_NAME=53]=`BEFORE_DOCTYPE_NAME`,e[e.DOCTYPE_NAME=54]=`DOCTYPE_NAME`,e[e.AFTER_DOCTYPE_NAME=55]=`AFTER_DOCTYPE_NAME`,e[e.AFTER_DOCTYPE_PUBLIC_KEYWORD=56]=`AFTER_DOCTYPE_PUBLIC_KEYWORD`,e[e.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER=57]=`BEFORE_DOCTYPE_PUBLIC_IDENTIFIER`,e[e.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED=58]=`DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED`,e[e.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED=59]=`DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED`,e[e.AFTER_DOCTYPE_PUBLIC_IDENTIFIER=60]=`AFTER_DOCTYPE_PUBLIC_IDENTIFIER`,e[e.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS=61]=`BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS`,e[e.AFTER_DOCTYPE_SYSTEM_KEYWORD=62]=`AFTER_DOCTYPE_SYSTEM_KEYWORD`,e[e.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER=63]=`BEFORE_DOCTYPE_SYSTEM_IDENTIFIER`,e[e.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED=64]=`DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED`,e[e.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED=65]=`DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED`,e[e.AFTER_DOCTYPE_SYSTEM_IDENTIFIER=66]=`AFTER_DOCTYPE_SYSTEM_IDENTIFIER`,e[e.BOGUS_DOCTYPE=67]=`BOGUS_DOCTYPE`,e[e.CDATA_SECTION=68]=`CDATA_SECTION`,e[e.CDATA_SECTION_BRACKET=69]=`CDATA_SECTION_BRACKET`,e[e.CDATA_SECTION_END=70]=`CDATA_SECTION_END`,e[e.CHARACTER_REFERENCE=71]=`CHARACTER_REFERENCE`,e[e.AMBIGUOUS_AMPERSAND=72]=`AMBIGUOUS_AMPERSAND`})(V||={});var Wn={DATA:V.DATA,RCDATA:V.RCDATA,RAWTEXT:V.RAWTEXT,SCRIPT_DATA:V.SCRIPT_DATA,PLAINTEXT:V.PLAINTEXT,CDATA_SECTION:V.CDATA_SECTION};function Gn(e){return e>=N.DIGIT_0&&e<=N.DIGIT_9}function Kn(e){return e>=N.LATIN_CAPITAL_A&&e<=N.LATIN_CAPITAL_Z}function qn(e){return e>=N.LATIN_SMALL_A&&e<=N.LATIN_SMALL_Z}function Jn(e){return qn(e)||Kn(e)}function Yn(e){return Jn(e)||Gn(e)}function Xn(e){return e+32}function Zn(e){return e===N.SPACE||e===N.LINE_FEED||e===N.TABULATION||e===N.FORM_FEED}function Qn(e){return Zn(e)||e===N.SOLIDUS||e===N.GREATER_THAN_SIGN}function $n(e){return e===N.NULL?P.nullCharacterReference:e>1114111?P.characterReferenceOutsideUnicodeRange:fn(e)?P.surrogateCharacterReference:gn(e)?P.noncharacterCharacterReference:hn(e)||e===N.CARRIAGE_RETURN?P.controlCharacterReference:null}var er=class{constructor(e,t){this.options=e,this.handler=t,this.paused=!1,this.inLoop=!1,this.inForeignNode=!1,this.lastStartTagName=``,this.active=!1,this.state=V.DATA,this.returnState=V.DATA,this.entityStartPos=0,this.consumedAfterSnapshot=-1,this.currentCharacterToken=null,this.currentToken=null,this.currentAttr={name:``,value:``},this.preprocessor=new vn(t),this.currentLocation=this.getCurrentLocation(-1),this.entityDecoder=new In(En,(e,t)=>{this.preprocessor.pos=this.entityStartPos+t-1,this._flushCodePointConsumedAsCharacterReference(e)},t.onParseError?{missingSemicolonAfterCharacterReference:()=>{this._err(P.missingSemicolonAfterCharacterReference,1)},absenceOfDigitsInNumericCharacterReference:e=>{this._err(P.absenceOfDigitsInNumericCharacterReference,this.entityStartPos-this.preprocessor.pos+e)},validateNumericCharacterReference:e=>{let t=$n(e);t&&this._err(t,1)}}:void 0)}_err(e,t=0){var n,r;(r=(n=this.handler).onParseError)==null||r.call(n,this.preprocessor.getError(e,t))}getCurrentLocation(e){return this.options.sourceCodeLocationInfo?{startLine:this.preprocessor.line,startCol:this.preprocessor.col-e,startOffset:this.preprocessor.offset-e,endLine:-1,endCol:-1,endOffset:-1}:null}_runParsingLoop(){if(!this.inLoop){for(this.inLoop=!0;this.active&&!this.paused;){this.consumedAfterSnapshot=0;let e=this._consume();this._ensureHibernation()||this._callState(e)}this.inLoop=!1}}pause(){this.paused=!0}resume(e){if(!this.paused)throw Error(`Parser was already resumed`);this.paused=!1,!this.inLoop&&(this._runParsingLoop(),this.paused||e?.())}write(e,t,n){this.active=!0,this.preprocessor.write(e,t),this._runParsingLoop(),this.paused||n?.()}insertHtmlAtCurrentPos(e){this.active=!0,this.preprocessor.insertHtmlAtCurrentPos(e),this._runParsingLoop()}_ensureHibernation(){return this.preprocessor.endOfChunkHit?(this.preprocessor.retreat(this.consumedAfterSnapshot),this.consumedAfterSnapshot=0,this.active=!1,!0):!1}_consume(){return this.consumedAfterSnapshot++,this.preprocessor.advance()}_advanceBy(e){this.consumedAfterSnapshot+=e;for(let t=0;t<e;t++)this.preprocessor.advance()}_consumeSequenceIfMatch(e,t){return this.preprocessor.startsWith(e,t)?(this._advanceBy(e.length-1),!0):!1}_createStartTagToken(){this.currentToken={type:F.START_TAG,tagName:``,tagID:z.UNKNOWN,selfClosing:!1,ackSelfClosing:!1,attrs:[],location:this.getCurrentLocation(1)}}_createEndTagToken(){this.currentToken={type:F.END_TAG,tagName:``,tagID:z.UNKNOWN,selfClosing:!1,ackSelfClosing:!1,attrs:[],location:this.getCurrentLocation(2)}}_createCommentToken(e){this.currentToken={type:F.COMMENT,data:``,location:this.getCurrentLocation(e)}}_createDoctypeToken(e){this.currentToken={type:F.DOCTYPE,name:e,forceQuirks:!1,publicId:null,systemId:null,location:this.currentLocation}}_createCharacterToken(e,t){this.currentCharacterToken={type:e,chars:t,location:this.currentLocation}}_createAttr(e){this.currentAttr={name:e,value:``},this.currentLocation=this.getCurrentLocation(0)}_leaveAttrName(){var e;let t=this.currentToken;if(yn(t,this.currentAttr.name)===null){if(t.attrs.push(this.currentAttr),t.location&&this.currentLocation){let n=(e=t.location).attrs??(e.attrs=Object.create(null));n[this.currentAttr.name]=this.currentLocation,this._leaveAttrValue()}}else this._err(P.duplicateAttribute)}_leaveAttrValue(){this.currentLocation&&(this.currentLocation.endLine=this.preprocessor.line,this.currentLocation.endCol=this.preprocessor.col,this.currentLocation.endOffset=this.preprocessor.offset)}prepareToken(e){this._emitCurrentCharacterToken(e.location),this.currentToken=null,e.location&&(e.location.endLine=this.preprocessor.line,e.location.endCol=this.preprocessor.col+1,e.location.endOffset=this.preprocessor.offset+1),this.currentLocation=this.getCurrentLocation(-1)}emitCurrentTagToken(){let e=this.currentToken;this.prepareToken(e),e.tagID=Vn(e.tagName),e.type===F.START_TAG?(this.lastStartTagName=e.tagName,this.handler.onStartTag(e)):(e.attrs.length>0&&this._err(P.endTagWithAttributes),e.selfClosing&&this._err(P.endTagWithTrailingSolidus),this.handler.onEndTag(e)),this.preprocessor.dropParsedChunk()}emitCurrentComment(e){this.prepareToken(e),this.handler.onComment(e),this.preprocessor.dropParsedChunk()}emitCurrentDoctype(e){this.prepareToken(e),this.handler.onDoctype(e),this.preprocessor.dropParsedChunk()}_emitCurrentCharacterToken(e){if(this.currentCharacterToken){switch(e&&this.currentCharacterToken.location&&(this.currentCharacterToken.location.endLine=e.startLine,this.currentCharacterToken.location.endCol=e.startCol,this.currentCharacterToken.location.endOffset=e.startOffset),this.currentCharacterToken.type){case F.CHARACTER:this.handler.onCharacter(this.currentCharacterToken);break;case F.NULL_CHARACTER:this.handler.onNullCharacter(this.currentCharacterToken);break;case F.WHITESPACE_CHARACTER:this.handler.onWhitespaceCharacter(this.currentCharacterToken)}this.currentCharacterToken=null}}_emitEOFToken(){let e=this.getCurrentLocation(0);e&&(e.endLine=e.startLine,e.endCol=e.startCol,e.endOffset=e.startOffset),this._emitCurrentCharacterToken(e),this.handler.onEof({type:F.EOF,location:e}),this.active=!1}_appendCharToCurrentCharacterToken(e,t){if(this.currentCharacterToken){if(this.currentCharacterToken.type===e){this.currentCharacterToken.chars+=t;return}this.currentLocation=this.getCurrentLocation(0),this._emitCurrentCharacterToken(this.currentLocation),this.preprocessor.dropParsedChunk()}this._createCharacterToken(e,t)}_emitCodePoint(e){let t=Zn(e)?F.WHITESPACE_CHARACTER:e===N.NULL?F.NULL_CHARACTER:F.CHARACTER;this._appendCharToCurrentCharacterToken(t,e<65536?String.fromCharCode(e):String.fromCodePoint(e))}_emitChars(e){this._appendCharToCurrentCharacterToken(F.CHARACTER,e)}_startCharacterReference(){this.returnState=this.state,this.state=V.CHARACTER_REFERENCE,this.entityStartPos=this.preprocessor.pos,this.entityDecoder.startEntity(this._isCharacterReferenceInAttribute()?Fn.Attribute:Fn.Legacy)}_isCharacterReferenceInAttribute(){return this.returnState===V.ATTRIBUTE_VALUE_DOUBLE_QUOTED||this.returnState===V.ATTRIBUTE_VALUE_SINGLE_QUOTED||this.returnState===V.ATTRIBUTE_VALUE_UNQUOTED}_flushCodePointConsumedAsCharacterReference(e){this._isCharacterReferenceInAttribute()?this.currentAttr.value+=String.fromCodePoint(e):this._emitCodePoint(e)}_callState(e){switch(this.state){case V.DATA:this._stateData(e);break;case V.RCDATA:this._stateRcdata(e);break;case V.RAWTEXT:this._stateRawtext(e);break;case V.SCRIPT_DATA:this._stateScriptData(e);break;case V.PLAINTEXT:this._statePlaintext(e);break;case V.TAG_OPEN:this._stateTagOpen(e);break;case V.END_TAG_OPEN:this._stateEndTagOpen(e);break;case V.TAG_NAME:this._stateTagName(e);break;case V.RCDATA_LESS_THAN_SIGN:this._stateRcdataLessThanSign(e);break;case V.RCDATA_END_TAG_OPEN:this._stateRcdataEndTagOpen(e);break;case V.RCDATA_END_TAG_NAME:this._stateRcdataEndTagName(e);break;case V.RAWTEXT_LESS_THAN_SIGN:this._stateRawtextLessThanSign(e);break;case V.RAWTEXT_END_TAG_OPEN:this._stateRawtextEndTagOpen(e);break;case V.RAWTEXT_END_TAG_NAME:this._stateRawtextEndTagName(e);break;case V.SCRIPT_DATA_LESS_THAN_SIGN:this._stateScriptDataLessThanSign(e);break;case V.SCRIPT_DATA_END_TAG_OPEN:this._stateScriptDataEndTagOpen(e);break;case V.SCRIPT_DATA_END_TAG_NAME:this._stateScriptDataEndTagName(e);break;case V.SCRIPT_DATA_ESCAPE_START:this._stateScriptDataEscapeStart(e);break;case V.SCRIPT_DATA_ESCAPE_START_DASH:this._stateScriptDataEscapeStartDash(e);break;case V.SCRIPT_DATA_ESCAPED:this._stateScriptDataEscaped(e);break;case V.SCRIPT_DATA_ESCAPED_DASH:this._stateScriptDataEscapedDash(e);break;case V.SCRIPT_DATA_ESCAPED_DASH_DASH:this._stateScriptDataEscapedDashDash(e);break;case V.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN:this._stateScriptDataEscapedLessThanSign(e);break;case V.SCRIPT_DATA_ESCAPED_END_TAG_OPEN:this._stateScriptDataEscapedEndTagOpen(e);break;case V.SCRIPT_DATA_ESCAPED_END_TAG_NAME:this._stateScriptDataEscapedEndTagName(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPE_START:this._stateScriptDataDoubleEscapeStart(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPED:this._stateScriptDataDoubleEscaped(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPED_DASH:this._stateScriptDataDoubleEscapedDash(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH:this._stateScriptDataDoubleEscapedDashDash(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN:this._stateScriptDataDoubleEscapedLessThanSign(e);break;case V.SCRIPT_DATA_DOUBLE_ESCAPE_END:this._stateScriptDataDoubleEscapeEnd(e);break;case V.BEFORE_ATTRIBUTE_NAME:this._stateBeforeAttributeName(e);break;case V.ATTRIBUTE_NAME:this._stateAttributeName(e);break;case V.AFTER_ATTRIBUTE_NAME:this._stateAfterAttributeName(e);break;case V.BEFORE_ATTRIBUTE_VALUE:this._stateBeforeAttributeValue(e);break;case V.ATTRIBUTE_VALUE_DOUBLE_QUOTED:this._stateAttributeValueDoubleQuoted(e);break;case V.ATTRIBUTE_VALUE_SINGLE_QUOTED:this._stateAttributeValueSingleQuoted(e);break;case V.ATTRIBUTE_VALUE_UNQUOTED:this._stateAttributeValueUnquoted(e);break;case V.AFTER_ATTRIBUTE_VALUE_QUOTED:this._stateAfterAttributeValueQuoted(e);break;case V.SELF_CLOSING_START_TAG:this._stateSelfClosingStartTag(e);break;case V.BOGUS_COMMENT:this._stateBogusComment(e);break;case V.MARKUP_DECLARATION_OPEN:this._stateMarkupDeclarationOpen(e);break;case V.COMMENT_START:this._stateCommentStart(e);break;case V.COMMENT_START_DASH:this._stateCommentStartDash(e);break;case V.COMMENT:this._stateComment(e);break;case V.COMMENT_LESS_THAN_SIGN:this._stateCommentLessThanSign(e);break;case V.COMMENT_LESS_THAN_SIGN_BANG:this._stateCommentLessThanSignBang(e);break;case V.COMMENT_LESS_THAN_SIGN_BANG_DASH:this._stateCommentLessThanSignBangDash(e);break;case V.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH:this._stateCommentLessThanSignBangDashDash(e);break;case V.COMMENT_END_DASH:this._stateCommentEndDash(e);break;case V.COMMENT_END:this._stateCommentEnd(e);break;case V.COMMENT_END_BANG:this._stateCommentEndBang(e);break;case V.DOCTYPE:this._stateDoctype(e);break;case V.BEFORE_DOCTYPE_NAME:this._stateBeforeDoctypeName(e);break;case V.DOCTYPE_NAME:this._stateDoctypeName(e);break;case V.AFTER_DOCTYPE_NAME:this._stateAfterDoctypeName(e);break;case V.AFTER_DOCTYPE_PUBLIC_KEYWORD:this._stateAfterDoctypePublicKeyword(e);break;case V.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER:this._stateBeforeDoctypePublicIdentifier(e);break;case V.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED:this._stateDoctypePublicIdentifierDoubleQuoted(e);break;case V.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED:this._stateDoctypePublicIdentifierSingleQuoted(e);break;case V.AFTER_DOCTYPE_PUBLIC_IDENTIFIER:this._stateAfterDoctypePublicIdentifier(e);break;case V.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS:this._stateBetweenDoctypePublicAndSystemIdentifiers(e);break;case V.AFTER_DOCTYPE_SYSTEM_KEYWORD:this._stateAfterDoctypeSystemKeyword(e);break;case V.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER:this._stateBeforeDoctypeSystemIdentifier(e);break;case V.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED:this._stateDoctypeSystemIdentifierDoubleQuoted(e);break;case V.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED:this._stateDoctypeSystemIdentifierSingleQuoted(e);break;case V.AFTER_DOCTYPE_SYSTEM_IDENTIFIER:this._stateAfterDoctypeSystemIdentifier(e);break;case V.BOGUS_DOCTYPE:this._stateBogusDoctype(e);break;case V.CDATA_SECTION:this._stateCdataSection(e);break;case V.CDATA_SECTION_BRACKET:this._stateCdataSectionBracket(e);break;case V.CDATA_SECTION_END:this._stateCdataSectionEnd(e);break;case V.CHARACTER_REFERENCE:this._stateCharacterReference();break;case V.AMBIGUOUS_AMPERSAND:this._stateAmbiguousAmpersand(e);break;default:throw Error(`Unknown state`)}}_stateData(e){switch(e){case N.LESS_THAN_SIGN:this.state=V.TAG_OPEN;break;case N.AMPERSAND:this._startCharacterReference();break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitCodePoint(e);break;case N.EOF:this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateRcdata(e){switch(e){case N.AMPERSAND:this._startCharacterReference();break;case N.LESS_THAN_SIGN:this.state=V.RCDATA_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateRawtext(e){switch(e){case N.LESS_THAN_SIGN:this.state=V.RAWTEXT_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateScriptData(e){switch(e){case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._emitEOFToken();break;default:this._emitCodePoint(e)}}_statePlaintext(e){switch(e){case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateTagOpen(e){if(Jn(e))this._createStartTagToken(),this.state=V.TAG_NAME,this._stateTagName(e);else switch(e){case N.EXCLAMATION_MARK:this.state=V.MARKUP_DECLARATION_OPEN;break;case N.SOLIDUS:this.state=V.END_TAG_OPEN;break;case N.QUESTION_MARK:this._err(P.unexpectedQuestionMarkInsteadOfTagName),this._createCommentToken(1),this.state=V.BOGUS_COMMENT,this._stateBogusComment(e);break;case N.EOF:this._err(P.eofBeforeTagName),this._emitChars(`<`),this._emitEOFToken();break;default:this._err(P.invalidFirstCharacterOfTagName),this._emitChars(`<`),this.state=V.DATA,this._stateData(e)}}_stateEndTagOpen(e){if(Jn(e))this._createEndTagToken(),this.state=V.TAG_NAME,this._stateTagName(e);else switch(e){case N.GREATER_THAN_SIGN:this._err(P.missingEndTagName),this.state=V.DATA;break;case N.EOF:this._err(P.eofBeforeTagName),this._emitChars(`</`),this._emitEOFToken();break;default:this._err(P.invalidFirstCharacterOfTagName),this._createCommentToken(2),this.state=V.BOGUS_COMMENT,this._stateBogusComment(e)}}_stateTagName(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.BEFORE_ATTRIBUTE_NAME;break;case N.SOLIDUS:this.state=V.SELF_CLOSING_START_TAG;break;case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentTagToken();break;case N.NULL:this._err(P.unexpectedNullCharacter),t.tagName+=`�`;break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:t.tagName+=String.fromCodePoint(Kn(e)?Xn(e):e)}}_stateRcdataLessThanSign(e){e===N.SOLIDUS?this.state=V.RCDATA_END_TAG_OPEN:(this._emitChars(`<`),this.state=V.RCDATA,this._stateRcdata(e))}_stateRcdataEndTagOpen(e){Jn(e)?(this.state=V.RCDATA_END_TAG_NAME,this._stateRcdataEndTagName(e)):(this._emitChars(`</`),this.state=V.RCDATA,this._stateRcdata(e))}handleSpecialEndTag(e){if(!this.preprocessor.startsWith(this.lastStartTagName,!1))return!this._ensureHibernation();this._createEndTagToken();let t=this.currentToken;switch(t.tagName=this.lastStartTagName,this.preprocessor.peek(this.lastStartTagName.length)){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:return this._advanceBy(this.lastStartTagName.length),this.state=V.BEFORE_ATTRIBUTE_NAME,!1;case N.SOLIDUS:return this._advanceBy(this.lastStartTagName.length),this.state=V.SELF_CLOSING_START_TAG,!1;case N.GREATER_THAN_SIGN:return this._advanceBy(this.lastStartTagName.length),this.emitCurrentTagToken(),this.state=V.DATA,!1;default:return!this._ensureHibernation()}}_stateRcdataEndTagName(e){this.handleSpecialEndTag(e)&&(this._emitChars(`</`),this.state=V.RCDATA,this._stateRcdata(e))}_stateRawtextLessThanSign(e){e===N.SOLIDUS?this.state=V.RAWTEXT_END_TAG_OPEN:(this._emitChars(`<`),this.state=V.RAWTEXT,this._stateRawtext(e))}_stateRawtextEndTagOpen(e){Jn(e)?(this.state=V.RAWTEXT_END_TAG_NAME,this._stateRawtextEndTagName(e)):(this._emitChars(`</`),this.state=V.RAWTEXT,this._stateRawtext(e))}_stateRawtextEndTagName(e){this.handleSpecialEndTag(e)&&(this._emitChars(`</`),this.state=V.RAWTEXT,this._stateRawtext(e))}_stateScriptDataLessThanSign(e){switch(e){case N.SOLIDUS:this.state=V.SCRIPT_DATA_END_TAG_OPEN;break;case N.EXCLAMATION_MARK:this.state=V.SCRIPT_DATA_ESCAPE_START,this._emitChars(`<!`);break;default:this._emitChars(`<`),this.state=V.SCRIPT_DATA,this._stateScriptData(e)}}_stateScriptDataEndTagOpen(e){Jn(e)?(this.state=V.SCRIPT_DATA_END_TAG_NAME,this._stateScriptDataEndTagName(e)):(this._emitChars(`</`),this.state=V.SCRIPT_DATA,this._stateScriptData(e))}_stateScriptDataEndTagName(e){this.handleSpecialEndTag(e)&&(this._emitChars(`</`),this.state=V.SCRIPT_DATA,this._stateScriptData(e))}_stateScriptDataEscapeStart(e){e===N.HYPHEN_MINUS?(this.state=V.SCRIPT_DATA_ESCAPE_START_DASH,this._emitChars(`-`)):(this.state=V.SCRIPT_DATA,this._stateScriptData(e))}_stateScriptDataEscapeStartDash(e){e===N.HYPHEN_MINUS?(this.state=V.SCRIPT_DATA_ESCAPED_DASH_DASH,this._emitChars(`-`)):(this.state=V.SCRIPT_DATA,this._stateScriptData(e))}_stateScriptDataEscaped(e){switch(e){case N.HYPHEN_MINUS:this.state=V.SCRIPT_DATA_ESCAPED_DASH,this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateScriptDataEscapedDash(e){switch(e){case N.HYPHEN_MINUS:this.state=V.SCRIPT_DATA_ESCAPED_DASH_DASH,this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),this.state=V.SCRIPT_DATA_ESCAPED,this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this.state=V.SCRIPT_DATA_ESCAPED,this._emitCodePoint(e)}}_stateScriptDataEscapedDashDash(e){switch(e){case N.HYPHEN_MINUS:this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break;case N.GREATER_THAN_SIGN:this.state=V.SCRIPT_DATA,this._emitChars(`>`);break;case N.NULL:this._err(P.unexpectedNullCharacter),this.state=V.SCRIPT_DATA_ESCAPED,this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this.state=V.SCRIPT_DATA_ESCAPED,this._emitCodePoint(e)}}_stateScriptDataEscapedLessThanSign(e){e===N.SOLIDUS?this.state=V.SCRIPT_DATA_ESCAPED_END_TAG_OPEN:Jn(e)?(this._emitChars(`<`),this.state=V.SCRIPT_DATA_DOUBLE_ESCAPE_START,this._stateScriptDataDoubleEscapeStart(e)):(this._emitChars(`<`),this.state=V.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(e))}_stateScriptDataEscapedEndTagOpen(e){Jn(e)?(this.state=V.SCRIPT_DATA_ESCAPED_END_TAG_NAME,this._stateScriptDataEscapedEndTagName(e)):(this._emitChars(`</`),this.state=V.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(e))}_stateScriptDataEscapedEndTagName(e){this.handleSpecialEndTag(e)&&(this._emitChars(`</`),this.state=V.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(e))}_stateScriptDataDoubleEscapeStart(e){if(this.preprocessor.startsWith(dn.SCRIPT,!1)&&Qn(this.preprocessor.peek(dn.SCRIPT.length))){this._emitCodePoint(e);for(let e=0;e<dn.SCRIPT.length;e++)this._emitCodePoint(this._consume());this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED}else this._ensureHibernation()||(this.state=V.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(e))}_stateScriptDataDoubleEscaped(e){switch(e){case N.HYPHEN_MINUS:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED_DASH,this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars(`<`);break;case N.NULL:this._err(P.unexpectedNullCharacter),this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateScriptDataDoubleEscapedDash(e){switch(e){case N.HYPHEN_MINUS:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH,this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars(`<`);break;case N.NULL:this._err(P.unexpectedNullCharacter),this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitCodePoint(e)}}_stateScriptDataDoubleEscapedDashDash(e){switch(e){case N.HYPHEN_MINUS:this._emitChars(`-`);break;case N.LESS_THAN_SIGN:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars(`<`);break;case N.GREATER_THAN_SIGN:this.state=V.SCRIPT_DATA,this._emitChars(`>`);break;case N.NULL:this._err(P.unexpectedNullCharacter),this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitChars(`�`);break;case N.EOF:this._err(P.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break;default:this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitCodePoint(e)}}_stateScriptDataDoubleEscapedLessThanSign(e){e===N.SOLIDUS?(this.state=V.SCRIPT_DATA_DOUBLE_ESCAPE_END,this._emitChars(`/`)):(this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._stateScriptDataDoubleEscaped(e))}_stateScriptDataDoubleEscapeEnd(e){if(this.preprocessor.startsWith(dn.SCRIPT,!1)&&Qn(this.preprocessor.peek(dn.SCRIPT.length))){this._emitCodePoint(e);for(let e=0;e<dn.SCRIPT.length;e++)this._emitCodePoint(this._consume());this.state=V.SCRIPT_DATA_ESCAPED}else this._ensureHibernation()||(this.state=V.SCRIPT_DATA_DOUBLE_ESCAPED,this._stateScriptDataDoubleEscaped(e))}_stateBeforeAttributeName(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.SOLIDUS:case N.GREATER_THAN_SIGN:case N.EOF:this.state=V.AFTER_ATTRIBUTE_NAME,this._stateAfterAttributeName(e);break;case N.EQUALS_SIGN:this._err(P.unexpectedEqualsSignBeforeAttributeName),this._createAttr(`=`),this.state=V.ATTRIBUTE_NAME;break;default:this._createAttr(``),this.state=V.ATTRIBUTE_NAME,this._stateAttributeName(e)}}_stateAttributeName(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:case N.SOLIDUS:case N.GREATER_THAN_SIGN:case N.EOF:this._leaveAttrName(),this.state=V.AFTER_ATTRIBUTE_NAME,this._stateAfterAttributeName(e);break;case N.EQUALS_SIGN:this._leaveAttrName(),this.state=V.BEFORE_ATTRIBUTE_VALUE;break;case N.QUOTATION_MARK:case N.APOSTROPHE:case N.LESS_THAN_SIGN:this._err(P.unexpectedCharacterInAttributeName),this.currentAttr.name+=String.fromCodePoint(e);break;case N.NULL:this._err(P.unexpectedNullCharacter),this.currentAttr.name+=`�`;break;default:this.currentAttr.name+=String.fromCodePoint(Kn(e)?Xn(e):e)}}_stateAfterAttributeName(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.SOLIDUS:this.state=V.SELF_CLOSING_START_TAG;break;case N.EQUALS_SIGN:this.state=V.BEFORE_ATTRIBUTE_VALUE;break;case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentTagToken();break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this._createAttr(``),this.state=V.ATTRIBUTE_NAME,this._stateAttributeName(e)}}_stateBeforeAttributeValue(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.QUOTATION_MARK:this.state=V.ATTRIBUTE_VALUE_DOUBLE_QUOTED;break;case N.APOSTROPHE:this.state=V.ATTRIBUTE_VALUE_SINGLE_QUOTED;break;case N.GREATER_THAN_SIGN:this._err(P.missingAttributeValue),this.state=V.DATA,this.emitCurrentTagToken();break;default:this.state=V.ATTRIBUTE_VALUE_UNQUOTED,this._stateAttributeValueUnquoted(e)}}_stateAttributeValueDoubleQuoted(e){switch(e){case N.QUOTATION_MARK:this.state=V.AFTER_ATTRIBUTE_VALUE_QUOTED;break;case N.AMPERSAND:this._startCharacterReference();break;case N.NULL:this._err(P.unexpectedNullCharacter),this.currentAttr.value+=`�`;break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this.currentAttr.value+=String.fromCodePoint(e)}}_stateAttributeValueSingleQuoted(e){switch(e){case N.APOSTROPHE:this.state=V.AFTER_ATTRIBUTE_VALUE_QUOTED;break;case N.AMPERSAND:this._startCharacterReference();break;case N.NULL:this._err(P.unexpectedNullCharacter),this.currentAttr.value+=`�`;break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this.currentAttr.value+=String.fromCodePoint(e)}}_stateAttributeValueUnquoted(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this._leaveAttrValue(),this.state=V.BEFORE_ATTRIBUTE_NAME;break;case N.AMPERSAND:this._startCharacterReference();break;case N.GREATER_THAN_SIGN:this._leaveAttrValue(),this.state=V.DATA,this.emitCurrentTagToken();break;case N.NULL:this._err(P.unexpectedNullCharacter),this.currentAttr.value+=`�`;break;case N.QUOTATION_MARK:case N.APOSTROPHE:case N.LESS_THAN_SIGN:case N.EQUALS_SIGN:case N.GRAVE_ACCENT:this._err(P.unexpectedCharacterInUnquotedAttributeValue),this.currentAttr.value+=String.fromCodePoint(e);break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this.currentAttr.value+=String.fromCodePoint(e)}}_stateAfterAttributeValueQuoted(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this._leaveAttrValue(),this.state=V.BEFORE_ATTRIBUTE_NAME;break;case N.SOLIDUS:this._leaveAttrValue(),this.state=V.SELF_CLOSING_START_TAG;break;case N.GREATER_THAN_SIGN:this._leaveAttrValue(),this.state=V.DATA,this.emitCurrentTagToken();break;case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this._err(P.missingWhitespaceBetweenAttributes),this.state=V.BEFORE_ATTRIBUTE_NAME,this._stateBeforeAttributeName(e)}}_stateSelfClosingStartTag(e){switch(e){case N.GREATER_THAN_SIGN:{let e=this.currentToken;e.selfClosing=!0,this.state=V.DATA,this.emitCurrentTagToken();break}case N.EOF:this._err(P.eofInTag),this._emitEOFToken();break;default:this._err(P.unexpectedSolidusInTag),this.state=V.BEFORE_ATTRIBUTE_NAME,this._stateBeforeAttributeName(e)}}_stateBogusComment(e){let t=this.currentToken;switch(e){case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentComment(t);break;case N.EOF:this.emitCurrentComment(t),this._emitEOFToken();break;case N.NULL:this._err(P.unexpectedNullCharacter),t.data+=`�`;break;default:t.data+=String.fromCodePoint(e)}}_stateMarkupDeclarationOpen(e){this._consumeSequenceIfMatch(dn.DASH_DASH,!0)?(this._createCommentToken(dn.DASH_DASH.length+1),this.state=V.COMMENT_START):this._consumeSequenceIfMatch(dn.DOCTYPE,!1)?(this.currentLocation=this.getCurrentLocation(dn.DOCTYPE.length+1),this.state=V.DOCTYPE):this._consumeSequenceIfMatch(dn.CDATA_START,!0)?this.inForeignNode?this.state=V.CDATA_SECTION:(this._err(P.cdataInHtmlContent),this._createCommentToken(dn.CDATA_START.length+1),this.currentToken.data=`[CDATA[`,this.state=V.BOGUS_COMMENT):this._ensureHibernation()||(this._err(P.incorrectlyOpenedComment),this._createCommentToken(2),this.state=V.BOGUS_COMMENT,this._stateBogusComment(e))}_stateCommentStart(e){switch(e){case N.HYPHEN_MINUS:this.state=V.COMMENT_START_DASH;break;case N.GREATER_THAN_SIGN:{this._err(P.abruptClosingOfEmptyComment),this.state=V.DATA;let e=this.currentToken;this.emitCurrentComment(e);break}default:this.state=V.COMMENT,this._stateComment(e)}}_stateCommentStartDash(e){let t=this.currentToken;switch(e){case N.HYPHEN_MINUS:this.state=V.COMMENT_END;break;case N.GREATER_THAN_SIGN:this._err(P.abruptClosingOfEmptyComment),this.state=V.DATA,this.emitCurrentComment(t);break;case N.EOF:this._err(P.eofInComment),this.emitCurrentComment(t),this._emitEOFToken();break;default:t.data+=`-`,this.state=V.COMMENT,this._stateComment(e)}}_stateComment(e){let t=this.currentToken;switch(e){case N.HYPHEN_MINUS:this.state=V.COMMENT_END_DASH;break;case N.LESS_THAN_SIGN:t.data+=`<`,this.state=V.COMMENT_LESS_THAN_SIGN;break;case N.NULL:this._err(P.unexpectedNullCharacter),t.data+=`�`;break;case N.EOF:this._err(P.eofInComment),this.emitCurrentComment(t),this._emitEOFToken();break;default:t.data+=String.fromCodePoint(e)}}_stateCommentLessThanSign(e){let t=this.currentToken;switch(e){case N.EXCLAMATION_MARK:t.data+=`!`,this.state=V.COMMENT_LESS_THAN_SIGN_BANG;break;case N.LESS_THAN_SIGN:t.data+=`<`;break;default:this.state=V.COMMENT,this._stateComment(e)}}_stateCommentLessThanSignBang(e){e===N.HYPHEN_MINUS?this.state=V.COMMENT_LESS_THAN_SIGN_BANG_DASH:(this.state=V.COMMENT,this._stateComment(e))}_stateCommentLessThanSignBangDash(e){e===N.HYPHEN_MINUS?this.state=V.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH:(this.state=V.COMMENT_END_DASH,this._stateCommentEndDash(e))}_stateCommentLessThanSignBangDashDash(e){e!==N.GREATER_THAN_SIGN&&e!==N.EOF&&this._err(P.nestedComment),this.state=V.COMMENT_END,this._stateCommentEnd(e)}_stateCommentEndDash(e){let t=this.currentToken;switch(e){case N.HYPHEN_MINUS:this.state=V.COMMENT_END;break;case N.EOF:this._err(P.eofInComment),this.emitCurrentComment(t),this._emitEOFToken();break;default:t.data+=`-`,this.state=V.COMMENT,this._stateComment(e)}}_stateCommentEnd(e){let t=this.currentToken;switch(e){case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentComment(t);break;case N.EXCLAMATION_MARK:this.state=V.COMMENT_END_BANG;break;case N.HYPHEN_MINUS:t.data+=`-`;break;case N.EOF:this._err(P.eofInComment),this.emitCurrentComment(t),this._emitEOFToken();break;default:t.data+=`--`,this.state=V.COMMENT,this._stateComment(e)}}_stateCommentEndBang(e){let t=this.currentToken;switch(e){case N.HYPHEN_MINUS:t.data+=`--!`,this.state=V.COMMENT_END_DASH;break;case N.GREATER_THAN_SIGN:this._err(P.incorrectlyClosedComment),this.state=V.DATA,this.emitCurrentComment(t);break;case N.EOF:this._err(P.eofInComment),this.emitCurrentComment(t),this._emitEOFToken();break;default:t.data+=`--!`,this.state=V.COMMENT,this._stateComment(e)}}_stateDoctype(e){switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.BEFORE_DOCTYPE_NAME;break;case N.GREATER_THAN_SIGN:this.state=V.BEFORE_DOCTYPE_NAME,this._stateBeforeDoctypeName(e);break;case N.EOF:{this._err(P.eofInDoctype),this._createDoctypeToken(null);let e=this.currentToken;e.forceQuirks=!0,this.emitCurrentDoctype(e),this._emitEOFToken();break}default:this._err(P.missingWhitespaceBeforeDoctypeName),this.state=V.BEFORE_DOCTYPE_NAME,this._stateBeforeDoctypeName(e)}}_stateBeforeDoctypeName(e){if(Kn(e))this._createDoctypeToken(String.fromCharCode(Xn(e))),this.state=V.DOCTYPE_NAME;else switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.NULL:this._err(P.unexpectedNullCharacter),this._createDoctypeToken(`�`),this.state=V.DOCTYPE_NAME;break;case N.GREATER_THAN_SIGN:{this._err(P.missingDoctypeName),this._createDoctypeToken(null);let e=this.currentToken;e.forceQuirks=!0,this.emitCurrentDoctype(e),this.state=V.DATA;break}case N.EOF:{this._err(P.eofInDoctype),this._createDoctypeToken(null);let e=this.currentToken;e.forceQuirks=!0,this.emitCurrentDoctype(e),this._emitEOFToken();break}default:this._createDoctypeToken(String.fromCodePoint(e)),this.state=V.DOCTYPE_NAME}}_stateDoctypeName(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.AFTER_DOCTYPE_NAME;break;case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.NULL:this._err(P.unexpectedNullCharacter),t.name+=`�`;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:t.name+=String.fromCodePoint(Kn(e)?Xn(e):e)}}_stateAfterDoctypeName(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._consumeSequenceIfMatch(dn.PUBLIC,!1)?this.state=V.AFTER_DOCTYPE_PUBLIC_KEYWORD:this._consumeSequenceIfMatch(dn.SYSTEM,!1)?this.state=V.AFTER_DOCTYPE_SYSTEM_KEYWORD:this._ensureHibernation()||(this._err(P.invalidCharacterSequenceAfterDoctypeName),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e))}}_stateAfterDoctypePublicKeyword(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER;break;case N.QUOTATION_MARK:this._err(P.missingWhitespaceAfterDoctypePublicKeyword),t.publicId=``,this.state=V.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:this._err(P.missingWhitespaceAfterDoctypePublicKeyword),t.publicId=``,this.state=V.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;break;case N.GREATER_THAN_SIGN:this._err(P.missingDoctypePublicIdentifier),t.forceQuirks=!0,this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypePublicIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateBeforeDoctypePublicIdentifier(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.QUOTATION_MARK:t.publicId=``,this.state=V.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:t.publicId=``,this.state=V.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;break;case N.GREATER_THAN_SIGN:this._err(P.missingDoctypePublicIdentifier),t.forceQuirks=!0,this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypePublicIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateDoctypePublicIdentifierDoubleQuoted(e){let t=this.currentToken;switch(e){case N.QUOTATION_MARK:this.state=V.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;break;case N.NULL:this._err(P.unexpectedNullCharacter),t.publicId+=`�`;break;case N.GREATER_THAN_SIGN:this._err(P.abruptDoctypePublicIdentifier),t.forceQuirks=!0,this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:t.publicId+=String.fromCodePoint(e)}}_stateDoctypePublicIdentifierSingleQuoted(e){let t=this.currentToken;switch(e){case N.APOSTROPHE:this.state=V.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;break;case N.NULL:this._err(P.unexpectedNullCharacter),t.publicId+=`�`;break;case N.GREATER_THAN_SIGN:this._err(P.abruptDoctypePublicIdentifier),t.forceQuirks=!0,this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:t.publicId+=String.fromCodePoint(e)}}_stateAfterDoctypePublicIdentifier(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS;break;case N.GREATER_THAN_SIGN:this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.QUOTATION_MARK:this._err(P.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers),t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:this._err(P.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers),t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateBetweenDoctypePublicAndSystemIdentifiers(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.GREATER_THAN_SIGN:this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.QUOTATION_MARK:t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateAfterDoctypeSystemKeyword(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:this.state=V.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER;break;case N.QUOTATION_MARK:this._err(P.missingWhitespaceAfterDoctypeSystemKeyword),t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:this._err(P.missingWhitespaceAfterDoctypeSystemKeyword),t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break;case N.GREATER_THAN_SIGN:this._err(P.missingDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateBeforeDoctypeSystemIdentifier(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.QUOTATION_MARK:t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break;case N.APOSTROPHE:t.systemId=``,this.state=V.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break;case N.GREATER_THAN_SIGN:this._err(P.missingDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.DATA,this.emitCurrentDoctype(t);break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.missingQuoteBeforeDoctypeSystemIdentifier),t.forceQuirks=!0,this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateDoctypeSystemIdentifierDoubleQuoted(e){let t=this.currentToken;switch(e){case N.QUOTATION_MARK:this.state=V.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;break;case N.NULL:this._err(P.unexpectedNullCharacter),t.systemId+=`�`;break;case N.GREATER_THAN_SIGN:this._err(P.abruptDoctypeSystemIdentifier),t.forceQuirks=!0,this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:t.systemId+=String.fromCodePoint(e)}}_stateDoctypeSystemIdentifierSingleQuoted(e){let t=this.currentToken;switch(e){case N.APOSTROPHE:this.state=V.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;break;case N.NULL:this._err(P.unexpectedNullCharacter),t.systemId+=`�`;break;case N.GREATER_THAN_SIGN:this._err(P.abruptDoctypeSystemIdentifier),t.forceQuirks=!0,this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:t.systemId+=String.fromCodePoint(e)}}_stateAfterDoctypeSystemIdentifier(e){let t=this.currentToken;switch(e){case N.SPACE:case N.LINE_FEED:case N.TABULATION:case N.FORM_FEED:break;case N.GREATER_THAN_SIGN:this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.EOF:this._err(P.eofInDoctype),t.forceQuirks=!0,this.emitCurrentDoctype(t),this._emitEOFToken();break;default:this._err(P.unexpectedCharacterAfterDoctypeSystemIdentifier),this.state=V.BOGUS_DOCTYPE,this._stateBogusDoctype(e)}}_stateBogusDoctype(e){let t=this.currentToken;switch(e){case N.GREATER_THAN_SIGN:this.emitCurrentDoctype(t),this.state=V.DATA;break;case N.NULL:this._err(P.unexpectedNullCharacter);break;case N.EOF:this.emitCurrentDoctype(t),this._emitEOFToken()}}_stateCdataSection(e){switch(e){case N.RIGHT_SQUARE_BRACKET:this.state=V.CDATA_SECTION_BRACKET;break;case N.EOF:this._err(P.eofInCdata),this._emitEOFToken();break;default:this._emitCodePoint(e)}}_stateCdataSectionBracket(e){e===N.RIGHT_SQUARE_BRACKET?this.state=V.CDATA_SECTION_END:(this._emitChars(`]`),this.state=V.CDATA_SECTION,this._stateCdataSection(e))}_stateCdataSectionEnd(e){switch(e){case N.GREATER_THAN_SIGN:this.state=V.DATA;break;case N.RIGHT_SQUARE_BRACKET:this._emitChars(`]`);break;default:this._emitChars(`]]`),this.state=V.CDATA_SECTION,this._stateCdataSection(e)}}_stateCharacterReference(){let e=this.entityDecoder.write(this.preprocessor.html,this.preprocessor.pos);if(e<0){if(this.preprocessor.lastChunkWritten)e=this.entityDecoder.end();else{this.active=!1,this.preprocessor.pos=this.preprocessor.html.length-1,this.consumedAfterSnapshot=0,this.preprocessor.endOfChunkHit=!0;return}}e===0?(this.preprocessor.pos=this.entityStartPos,this._flushCodePointConsumedAsCharacterReference(N.AMPERSAND),this.state=!this._isCharacterReferenceInAttribute()&&Yn(this.preprocessor.peek(1))?V.AMBIGUOUS_AMPERSAND:this.returnState):this.state=this.returnState}_stateAmbiguousAmpersand(e){Yn(e)?this._flushCodePointConsumedAsCharacterReference(e):(e===N.SEMICOLON&&this._err(P.unknownNamedCharacterReference),this.state=this.returnState,this._callState(e))}},tr=new Set([z.DD,z.DT,z.LI,z.OPTGROUP,z.OPTION,z.P,z.RB,z.RP,z.RT,z.RTC]),nr=new Set([...tr,z.CAPTION,z.COLGROUP,z.TBODY,z.TD,z.TFOOT,z.TH,z.THEAD,z.TR]),rr=new Set([z.APPLET,z.CAPTION,z.HTML,z.MARQUEE,z.OBJECT,z.TABLE,z.TD,z.TEMPLATE,z.TH]),ir=new Set([...rr,z.OL,z.UL]),ar=new Set([...rr,z.BUTTON]),or=new Set([z.ANNOTATION_XML,z.MI,z.MN,z.MO,z.MS,z.MTEXT]),sr=new Set([z.DESC,z.FOREIGN_OBJECT,z.TITLE]),cr=new Set([z.TR,z.TEMPLATE,z.HTML]),lr=new Set([z.TBODY,z.TFOOT,z.THEAD,z.TEMPLATE,z.HTML]),ur=new Set([z.TABLE,z.TEMPLATE,z.HTML]),dr=new Set([z.TD,z.TH]),fr=class{get currentTmplContentOrNode(){return this._isInTemplate()?this.treeAdapter.getTemplateContent(this.current):this.current}constructor(e,t,n){this.treeAdapter=t,this.handler=n,this.items=[],this.tagIDs=[],this.stackTop=-1,this.tmplCount=0,this.currentTagId=z.UNKNOWN,this.current=e}_indexOf(e){return this.items.lastIndexOf(e,this.stackTop)}_isInTemplate(){return this.currentTagId===z.TEMPLATE&&this.treeAdapter.getNamespaceURI(this.current)===L.HTML}_updateCurrentElement(){this.current=this.items[this.stackTop],this.currentTagId=this.tagIDs[this.stackTop]}push(e,t){this.stackTop++,this.items[this.stackTop]=e,this.current=e,this.tagIDs[this.stackTop]=t,this.currentTagId=t,this._isInTemplate()&&this.tmplCount++,this.handler.onItemPush(e,t,!0)}pop(){let e=this.current;this.tmplCount>0&&this._isInTemplate()&&this.tmplCount--,this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(e,!0)}replace(e,t){let n=this._indexOf(e);this.items[n]=t,n===this.stackTop&&(this.current=t)}insertAfter(e,t,n){let r=this._indexOf(e)+1;this.items.splice(r,0,t),this.tagIDs.splice(r,0,n),this.stackTop++,r===this.stackTop&&this._updateCurrentElement(),this.current&&this.currentTagId!==void 0&&this.handler.onItemPush(this.current,this.currentTagId,r===this.stackTop)}popUntilTagNamePopped(e){let t=this.stackTop+1;do t=this.tagIDs.lastIndexOf(e,t-1);while(t>0&&this.treeAdapter.getNamespaceURI(this.items[t])!==L.HTML);this.shortenToLength(Math.max(t,0))}shortenToLength(e){for(;this.stackTop>=e;){let t=this.current;this.tmplCount>0&&this._isInTemplate()&&--this.tmplCount,this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(t,this.stackTop<e)}}popUntilElementPopped(e){let t=this._indexOf(e);this.shortenToLength(Math.max(t,0))}popUntilPopped(e,t){let n=this._indexOfTagNames(e,t);this.shortenToLength(Math.max(n,0))}popUntilNumberedHeaderPopped(){this.popUntilPopped(Un,L.HTML)}popUntilTableCellPopped(){this.popUntilPopped(dr,L.HTML)}popAllUpToHtmlElement(){this.tmplCount=0,this.shortenToLength(1)}_indexOfTagNames(e,t){for(let n=this.stackTop;n>=0;n--)if(e.has(this.tagIDs[n])&&this.treeAdapter.getNamespaceURI(this.items[n])===t)return n;return-1}clearBackTo(e,t){let n=this._indexOfTagNames(e,t);this.shortenToLength(n+1)}clearBackToTableContext(){this.clearBackTo(ur,L.HTML)}clearBackToTableBodyContext(){this.clearBackTo(lr,L.HTML)}clearBackToTableRowContext(){this.clearBackTo(cr,L.HTML)}remove(e){let t=this._indexOf(e);t>=0&&(t===this.stackTop?this.pop():(this.items.splice(t,1),this.tagIDs.splice(t,1),this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(e,!1)))}tryPeekProperlyNestedBodyElement(){return this.stackTop>=1&&this.tagIDs[1]===z.BODY?this.items[1]:null}contains(e){return this._indexOf(e)>-1}getCommonAncestor(e){let t=this._indexOf(e)-1;return t>=0?this.items[t]:null}isRootHtmlElementCurrent(){return this.stackTop===0&&this.tagIDs[0]===z.HTML}hasInDynamicScope(e,t){for(let n=this.stackTop;n>=0;n--){let r=this.tagIDs[n];switch(this.treeAdapter.getNamespaceURI(this.items[n])){case L.HTML:if(r===e)return!0;if(t.has(r))return!1;break;case L.SVG:if(sr.has(r))return!1;break;case L.MATHML:if(or.has(r))return!1}}return!0}hasInScope(e){return this.hasInDynamicScope(e,rr)}hasInListItemScope(e){return this.hasInDynamicScope(e,ir)}hasInButtonScope(e){return this.hasInDynamicScope(e,ar)}hasNumberedHeaderInScope(){for(let e=this.stackTop;e>=0;e--){let t=this.tagIDs[e];switch(this.treeAdapter.getNamespaceURI(this.items[e])){case L.HTML:if(Un.has(t))return!0;if(rr.has(t))return!1;break;case L.SVG:if(sr.has(t))return!1;break;case L.MATHML:if(or.has(t))return!1}}return!0}hasInTableScope(e){for(let t=this.stackTop;t>=0;t--)if(this.treeAdapter.getNamespaceURI(this.items[t])===L.HTML)switch(this.tagIDs[t]){case e:return!0;case z.TABLE:case z.HTML:return!1}return!0}hasTableBodyContextInTableScope(){for(let e=this.stackTop;e>=0;e--)if(this.treeAdapter.getNamespaceURI(this.items[e])===L.HTML)switch(this.tagIDs[e]){case z.TBODY:case z.THEAD:case z.TFOOT:return!0;case z.TABLE:case z.HTML:return!1}return!0}hasInSelectScope(e){for(let t=this.stackTop;t>=0;t--)if(this.treeAdapter.getNamespaceURI(this.items[t])===L.HTML)switch(this.tagIDs[t]){case e:return!0;case z.OPTION:case z.OPTGROUP:break;default:return!1}return!0}generateImpliedEndTags(){for(;this.currentTagId!==void 0&&tr.has(this.currentTagId);)this.pop()}generateImpliedEndTagsThoroughly(){for(;this.currentTagId!==void 0&&nr.has(this.currentTagId);)this.pop()}generateImpliedEndTagsWithExclusion(e){for(;this.currentTagId!==void 0&&this.currentTagId!==e&&nr.has(this.currentTagId);)this.pop()}},pr=3,mr;(function(e){e[e.Marker=0]=`Marker`,e[e.Element=1]=`Element`})(mr||={});var hr={type:mr.Marker},gr=class{constructor(e){this.treeAdapter=e,this.entries=[],this.bookmark=null}_getNoahArkConditionCandidates(e,t){let n=[],r=t.length,i=this.treeAdapter.getTagName(e),a=this.treeAdapter.getNamespaceURI(e);for(let e=0;e<this.entries.length;e++){let t=this.entries[e];if(t.type===mr.Marker)break;let{element:o}=t;if(this.treeAdapter.getTagName(o)===i&&this.treeAdapter.getNamespaceURI(o)===a){let t=this.treeAdapter.getAttrList(o);t.length===r&&n.push({idx:e,attrs:t})}}return n}_ensureNoahArkCondition(e){if(this.entries.length<pr)return;let t=this.treeAdapter.getAttrList(e),n=this._getNoahArkConditionCandidates(e,t);if(n.length<pr)return;let r=new Map(t.map(e=>[e.name,e.value])),i=0;for(let e=0;e<n.length;e++){let t=n[e];t.attrs.every(e=>r.get(e.name)===e.value)&&(i+=1,i>=pr&&this.entries.splice(t.idx,1))}}insertMarker(){this.entries.unshift(hr)}pushElement(e,t){this._ensureNoahArkCondition(e),this.entries.unshift({type:mr.Element,element:e,token:t})}insertElementAfterBookmark(e,t){let n=this.entries.indexOf(this.bookmark);this.entries.splice(n,0,{type:mr.Element,element:e,token:t})}removeEntry(e){let t=this.entries.indexOf(e);t!==-1&&this.entries.splice(t,1)}clearToLastMarker(){let e=this.entries.indexOf(hr);e===-1?this.entries.length=0:this.entries.splice(0,e+1)}getElementEntryInScopeWithTagName(e){let t=this.entries.find(t=>t.type===mr.Marker||this.treeAdapter.getTagName(t.element)===e);return t&&t.type===mr.Element?t:null}getElementEntry(e){return this.entries.find(t=>t.type===mr.Element&&t.element===e)}},_r={createDocument(){return{nodeName:`#document`,mode:zn.NO_QUIRKS,childNodes:[]}},createDocumentFragment(){return{nodeName:`#document-fragment`,childNodes:[]}},createElement(e,t,n){return{nodeName:e,tagName:e,attrs:n,namespaceURI:t,childNodes:[],parentNode:null}},createCommentNode(e){return{nodeName:`#comment`,data:e,parentNode:null}},createTextNode(e){return{nodeName:`#text`,value:e,parentNode:null}},appendChild(e,t){e.childNodes.push(t),t.parentNode=e},insertBefore(e,t,n){let r=e.childNodes.indexOf(n);e.childNodes.splice(r,0,t),t.parentNode=e},setTemplateContent(e,t){e.content=t},getTemplateContent(e){return e.content},setDocumentType(e,t,n,r){let i=e.childNodes.find(e=>e.nodeName===`#documentType`);if(i)i.name=t,i.publicId=n,i.systemId=r;else{let i={nodeName:`#documentType`,name:t,publicId:n,systemId:r,parentNode:null};_r.appendChild(e,i)}},setDocumentMode(e,t){e.mode=t},getDocumentMode(e){return e.mode},detachNode(e){if(e.parentNode){let t=e.parentNode.childNodes.indexOf(e);e.parentNode.childNodes.splice(t,1),e.parentNode=null}},insertText(e,t){if(e.childNodes.length>0){let n=e.childNodes[e.childNodes.length-1];if(_r.isTextNode(n)){n.value+=t;return}}_r.appendChild(e,_r.createTextNode(t))},insertTextBefore(e,t,n){let r=e.childNodes[e.childNodes.indexOf(n)-1];r&&_r.isTextNode(r)?r.value+=t:_r.insertBefore(e,_r.createTextNode(t),n)},adoptAttributes(e,t){let n=new Set(e.attrs.map(e=>e.name));for(let r=0;r<t.length;r++)n.has(t[r].name)||e.attrs.push(t[r])},getFirstChild(e){return e.childNodes[0]},getChildNodes(e){return e.childNodes},getParentNode(e){return e.parentNode},getAttrList(e){return e.attrs},getTagName(e){return e.tagName},getNamespaceURI(e){return e.namespaceURI},getTextNodeContent(e){return e.value},getCommentNodeContent(e){return e.data},getDocumentTypeNodeName(e){return e.name},getDocumentTypeNodePublicId(e){return e.publicId},getDocumentTypeNodeSystemId(e){return e.systemId},isTextNode(e){return e.nodeName===`#text`},isCommentNode(e){return e.nodeName===`#comment`},isDocumentTypeNode(e){return e.nodeName===`#documentType`},isElementNode(e){return Object.prototype.hasOwnProperty.call(e,`tagName`)},setNodeSourceCodeLocation(e,t){e.sourceCodeLocation=t},getNodeSourceCodeLocation(e){return e.sourceCodeLocation},updateNodeSourceCodeLocation(e,t){e.sourceCodeLocation={...e.sourceCodeLocation,...t}}},vr=`html`,yr=`about:legacy-compat`,br=`http://www.ibm.com/data/dtd/v11/ibmxhtml1-transitional.dtd`,xr=`+//silmaril//dtd html pro v0r11 19970101//,-//as//dtd html 3.0 aswedit + extensions//,-//advasoft ltd//dtd html 3.0 aswedit + extensions//,-//ietf//dtd html 2.0 level 1//,-//ietf//dtd html 2.0 level 2//,-//ietf//dtd html 2.0 strict level 1//,-//ietf//dtd html 2.0 strict level 2//,-//ietf//dtd html 2.0 strict//,-//ietf//dtd html 2.0//,-//ietf//dtd html 2.1e//,-//ietf//dtd html 3.0//,-//ietf//dtd html 3.2 final//,-//ietf//dtd html 3.2//,-//ietf//dtd html 3//,-//ietf//dtd html level 0//,-//ietf//dtd html level 1//,-//ietf//dtd html level 2//,-//ietf//dtd html level 3//,-//ietf//dtd html strict level 0//,-//ietf//dtd html strict level 1//,-//ietf//dtd html strict level 2//,-//ietf//dtd html strict level 3//,-//ietf//dtd html strict//,-//ietf//dtd html//,-//metrius//dtd metrius presentational//,-//microsoft//dtd internet explorer 2.0 html strict//,-//microsoft//dtd internet explorer 2.0 html//,-//microsoft//dtd internet explorer 2.0 tables//,-//microsoft//dtd internet explorer 3.0 html strict//,-//microsoft//dtd internet explorer 3.0 html//,-//microsoft//dtd internet explorer 3.0 tables//,-//netscape comm. corp.//dtd html//,-//netscape comm. corp.//dtd strict html//,-//o'reilly and associates//dtd html 2.0//,-//o'reilly and associates//dtd html extended 1.0//,-//o'reilly and associates//dtd html extended relaxed 1.0//,-//sq//dtd html 2.0 hotmetal + extensions//,-//softquad software//dtd hotmetal pro 6.0::19990601::extensions to html 4.0//,-//softquad//dtd hotmetal pro 4.0::19971010::extensions to html 4.0//,-//spyglass//dtd html 2.0 extended//,-//sun microsystems corp.//dtd hotjava html//,-//sun microsystems corp.//dtd hotjava strict html//,-//w3c//dtd html 3 1995-03-24//,-//w3c//dtd html 3.2 draft//,-//w3c//dtd html 3.2 final//,-//w3c//dtd html 3.2//,-//w3c//dtd html 3.2s draft//,-//w3c//dtd html 4.0 frameset//,-//w3c//dtd html 4.0 transitional//,-//w3c//dtd html experimental 19960712//,-//w3c//dtd html experimental 970421//,-//w3c//dtd w3 html//,-//w3o//dtd w3 html 3.0//,-//webtechs//dtd mozilla html 2.0//,-//webtechs//dtd mozilla html//`.split(`,`),Sr=[...xr,`-//w3c//dtd html 4.01 frameset//`,`-//w3c//dtd html 4.01 transitional//`],Cr=new Set([`-//w3o//dtd w3 html strict 3.0//en//`,`-/w3c/dtd html 4.0 transitional/en`,`html`]),wr=[`-//w3c//dtd xhtml 1.0 frameset//`,`-//w3c//dtd xhtml 1.0 transitional//`],Tr=[...wr,`-//w3c//dtd html 4.01 frameset//`,`-//w3c//dtd html 4.01 transitional//`];function Er(e,t){return t.some(t=>e.startsWith(t))}function Dr(e){return e.name===vr&&e.publicId===null&&(e.systemId===null||e.systemId===yr)}function Or(e){if(e.name!==vr)return zn.QUIRKS;let{systemId:t}=e;if(t&&t.toLowerCase()===br)return zn.QUIRKS;let{publicId:n}=e;if(n!==null){if(n=n.toLowerCase(),Cr.has(n))return zn.QUIRKS;let e=t===null?Sr:xr;if(Er(n,e))return zn.QUIRKS;if(e=t===null?wr:Tr,Er(n,e))return zn.LIMITED_QUIRKS}return zn.NO_QUIRKS}var kr={TEXT_HTML:`text/html`,APPLICATION_XML:`application/xhtml+xml`},Ar=`definitionurl`,jr=`definitionURL`,Mr=new Map(`attributeName.attributeType.baseFrequency.baseProfile.calcMode.clipPathUnits.diffuseConstant.edgeMode.filterUnits.glyphRef.gradientTransform.gradientUnits.kernelMatrix.kernelUnitLength.keyPoints.keySplines.keyTimes.lengthAdjust.limitingConeAngle.markerHeight.markerUnits.markerWidth.maskContentUnits.maskUnits.numOctaves.pathLength.patternContentUnits.patternTransform.patternUnits.pointsAtX.pointsAtY.pointsAtZ.preserveAlpha.preserveAspectRatio.primitiveUnits.refX.refY.repeatCount.repeatDur.requiredExtensions.requiredFeatures.specularConstant.specularExponent.spreadMethod.startOffset.stdDeviation.stitchTiles.surfaceScale.systemLanguage.tableValues.targetX.targetY.textLength.viewBox.viewTarget.xChannelSelector.yChannelSelector.zoomAndPan`.split(`.`).map(e=>[e.toLowerCase(),e])),Nr=new Map([[`xlink:actuate`,{prefix:`xlink`,name:`actuate`,namespace:L.XLINK}],[`xlink:arcrole`,{prefix:`xlink`,name:`arcrole`,namespace:L.XLINK}],[`xlink:href`,{prefix:`xlink`,name:`href`,namespace:L.XLINK}],[`xlink:role`,{prefix:`xlink`,name:`role`,namespace:L.XLINK}],[`xlink:show`,{prefix:`xlink`,name:`show`,namespace:L.XLINK}],[`xlink:title`,{prefix:`xlink`,name:`title`,namespace:L.XLINK}],[`xlink:type`,{prefix:`xlink`,name:`type`,namespace:L.XLINK}],[`xml:lang`,{prefix:`xml`,name:`lang`,namespace:L.XML}],[`xml:space`,{prefix:`xml`,name:`space`,namespace:L.XML}],[`xmlns`,{prefix:``,name:`xmlns`,namespace:L.XMLNS}],[`xmlns:xlink`,{prefix:`xmlns`,name:`xlink`,namespace:L.XMLNS}]]),Pr=new Map(`altGlyph.altGlyphDef.altGlyphItem.animateColor.animateMotion.animateTransform.clipPath.feBlend.feColorMatrix.feComponentTransfer.feComposite.feConvolveMatrix.feDiffuseLighting.feDisplacementMap.feDistantLight.feFlood.feFuncA.feFuncB.feFuncG.feFuncR.feGaussianBlur.feImage.feMerge.feMergeNode.feMorphology.feOffset.fePointLight.feSpecularLighting.feSpotLight.feTile.feTurbulence.foreignObject.glyphRef.linearGradient.radialGradient.textPath`.split(`.`).map(e=>[e.toLowerCase(),e])),Fr=new Set([z.B,z.BIG,z.BLOCKQUOTE,z.BODY,z.BR,z.CENTER,z.CODE,z.DD,z.DIV,z.DL,z.DT,z.EM,z.EMBED,z.H1,z.H2,z.H3,z.H4,z.H5,z.H6,z.HEAD,z.HR,z.I,z.IMG,z.LI,z.LISTING,z.MENU,z.META,z.NOBR,z.OL,z.P,z.PRE,z.RUBY,z.S,z.SMALL,z.SPAN,z.STRONG,z.STRIKE,z.SUB,z.SUP,z.TABLE,z.TT,z.U,z.UL,z.VAR]);function Ir(e){let t=e.tagID;return t===z.FONT&&e.attrs.some(({name:e})=>e===Rn.COLOR||e===Rn.SIZE||e===Rn.FACE)||Fr.has(t)}function Lr(e){for(let t=0;t<e.attrs.length;t++)if(e.attrs[t].name===Ar){e.attrs[t].name=jr;break}}function Rr(e){for(let t=0;t<e.attrs.length;t++){let n=Mr.get(e.attrs[t].name);n!=null&&(e.attrs[t].name=n)}}function zr(e){for(let t=0;t<e.attrs.length;t++){let n=Nr.get(e.attrs[t].name);n&&(e.attrs[t].prefix=n.prefix,e.attrs[t].name=n.name,e.attrs[t].namespace=n.namespace)}}function Br(e){let t=Pr.get(e.tagName);t!=null&&(e.tagName=t,e.tagID=Vn(e.tagName))}function Vr(e,t){return t===L.MATHML&&(e===z.MI||e===z.MO||e===z.MN||e===z.MS||e===z.MTEXT)}function Hr(e,t,n){if(t===L.MATHML&&e===z.ANNOTATION_XML){for(let e=0;e<n.length;e++)if(n[e].name===Rn.ENCODING){let t=n[e].value.toLowerCase();return t===kr.TEXT_HTML||t===kr.APPLICATION_XML}}return t===L.SVG&&(e===z.FOREIGN_OBJECT||e===z.DESC||e===z.TITLE)}function Ur(e,t,n,r){return(!r||r===L.HTML)&&Hr(e,t,n)||(!r||r===L.MATHML)&&Vr(e,t)}var Wr=`hidden`,Gr=8,Kr=3,H;(function(e){e[e.INITIAL=0]=`INITIAL`,e[e.BEFORE_HTML=1]=`BEFORE_HTML`,e[e.BEFORE_HEAD=2]=`BEFORE_HEAD`,e[e.IN_HEAD=3]=`IN_HEAD`,e[e.IN_HEAD_NO_SCRIPT=4]=`IN_HEAD_NO_SCRIPT`,e[e.AFTER_HEAD=5]=`AFTER_HEAD`,e[e.IN_BODY=6]=`IN_BODY`,e[e.TEXT=7]=`TEXT`,e[e.IN_TABLE=8]=`IN_TABLE`,e[e.IN_TABLE_TEXT=9]=`IN_TABLE_TEXT`,e[e.IN_CAPTION=10]=`IN_CAPTION`,e[e.IN_COLUMN_GROUP=11]=`IN_COLUMN_GROUP`,e[e.IN_TABLE_BODY=12]=`IN_TABLE_BODY`,e[e.IN_ROW=13]=`IN_ROW`,e[e.IN_CELL=14]=`IN_CELL`,e[e.IN_SELECT=15]=`IN_SELECT`,e[e.IN_SELECT_IN_TABLE=16]=`IN_SELECT_IN_TABLE`,e[e.IN_TEMPLATE=17]=`IN_TEMPLATE`,e[e.AFTER_BODY=18]=`AFTER_BODY`,e[e.IN_FRAMESET=19]=`IN_FRAMESET`,e[e.AFTER_FRAMESET=20]=`AFTER_FRAMESET`,e[e.AFTER_AFTER_BODY=21]=`AFTER_AFTER_BODY`,e[e.AFTER_AFTER_FRAMESET=22]=`AFTER_AFTER_FRAMESET`})(H||={});var qr={startLine:-1,startCol:-1,startOffset:-1,endLine:-1,endCol:-1,endOffset:-1},Jr=new Set([z.TABLE,z.TBODY,z.TFOOT,z.THEAD,z.TR]),Yr={scriptingEnabled:!0,sourceCodeLocationInfo:!1,treeAdapter:_r,onParseError:null},Xr=class{constructor(e,t,n=null,r=null){this.fragmentContext=n,this.scriptHandler=r,this.currentToken=null,this.stopped=!1,this.insertionMode=H.INITIAL,this.originalInsertionMode=H.INITIAL,this.headElement=null,this.formElement=null,this.currentNotInHTML=!1,this.tmplInsertionModeStack=[],this.pendingCharacterTokens=[],this.hasNonWhitespacePendingCharacterToken=!1,this.framesetOk=!0,this.skipNextNewLine=!1,this.fosterParentingEnabled=!1,this.options={...Yr,...e},this.treeAdapter=this.options.treeAdapter,this.onParseError=this.options.onParseError,this.onParseError&&(this.options.sourceCodeLocationInfo=!0),this.document=t??this.treeAdapter.createDocument(),this.tokenizer=new er(this.options,this),this.activeFormattingElements=new gr(this.treeAdapter),this.fragmentContextID=n?Vn(this.treeAdapter.getTagName(n)):z.UNKNOWN,this._setContextModes(n??this.document,this.fragmentContextID),this.openElements=new fr(this.document,this.treeAdapter,this)}static parse(e,t){let n=new this(t);return n.tokenizer.write(e,!0),n.document}static getFragmentParser(e,t){let n={...Yr,...t};e??=n.treeAdapter.createElement(R.TEMPLATE,L.HTML,[]);let r=n.treeAdapter.createElement(`documentmock`,L.HTML,[]),i=new this(n,r,e);return i.fragmentContextID===z.TEMPLATE&&i.tmplInsertionModeStack.unshift(H.IN_TEMPLATE),i._initTokenizerForFragmentParsing(),i._insertFakeRootElement(),i._resetInsertionMode(),i._findFormInFragmentContext(),i}getFragment(){let e=this.treeAdapter.getFirstChild(this.document),t=this.treeAdapter.createDocumentFragment();return this._adoptNodes(e,t),t}_err(e,t,n){if(!this.onParseError)return;let r=e.location??qr,i={code:t,startLine:r.startLine,startCol:r.startCol,startOffset:r.startOffset,endLine:n?r.startLine:r.endLine,endCol:n?r.startCol:r.endCol,endOffset:n?r.startOffset:r.endOffset};this.onParseError(i)}onItemPush(e,t,n){var r,i;(i=(r=this.treeAdapter).onItemPush)==null||i.call(r,e),n&&this.openElements.stackTop>0&&this._setContextModes(e,t)}onItemPop(e,t){var n,r;if(this.options.sourceCodeLocationInfo&&this._setEndLocation(e,this.currentToken),(r=(n=this.treeAdapter).onItemPop)==null||r.call(n,e,this.openElements.current),t){let e,t;this.openElements.stackTop===0&&this.fragmentContext?(e=this.fragmentContext,t=this.fragmentContextID):{current:e,currentTagId:t}=this.openElements,this._setContextModes(e,t)}}_setContextModes(e,t){let n=e===this.document||e&&this.treeAdapter.getNamespaceURI(e)===L.HTML;this.currentNotInHTML=!n,this.tokenizer.inForeignNode=!n&&e!==void 0&&t!==void 0&&!this._isIntegrationPoint(t,e)}_switchToTextParsing(e,t){this._insertElement(e,L.HTML),this.tokenizer.state=t,this.originalInsertionMode=this.insertionMode,this.insertionMode=H.TEXT}switchToPlaintextParsing(){this.insertionMode=H.TEXT,this.originalInsertionMode=H.IN_BODY,this.tokenizer.state=Wn.PLAINTEXT}_getAdjustedCurrentElement(){return this.openElements.stackTop===0&&this.fragmentContext?this.fragmentContext:this.openElements.current}_findFormInFragmentContext(){let e=this.fragmentContext;for(;e;){if(this.treeAdapter.getTagName(e)===R.FORM){this.formElement=e;break}e=this.treeAdapter.getParentNode(e)}}_initTokenizerForFragmentParsing(){if(this.fragmentContext&&this.treeAdapter.getNamespaceURI(this.fragmentContext)===L.HTML)switch(this.fragmentContextID){case z.TITLE:case z.TEXTAREA:this.tokenizer.state=Wn.RCDATA;break;case z.STYLE:case z.XMP:case z.IFRAME:case z.NOEMBED:case z.NOFRAMES:case z.NOSCRIPT:this.tokenizer.state=Wn.RAWTEXT;break;case z.SCRIPT:this.tokenizer.state=Wn.SCRIPT_DATA;break;case z.PLAINTEXT:this.tokenizer.state=Wn.PLAINTEXT}}_setDocumentType(e){let t=e.name||``,n=e.publicId||``,r=e.systemId||``;if(this.treeAdapter.setDocumentType(this.document,t,n,r),e.location){let t=this.treeAdapter.getChildNodes(this.document).find(e=>this.treeAdapter.isDocumentTypeNode(e));t&&this.treeAdapter.setNodeSourceCodeLocation(t,e.location)}}_attachElementToTree(e,t){if(this.options.sourceCodeLocationInfo){let n=t&&{...t,startTag:t};this.treeAdapter.setNodeSourceCodeLocation(e,n)}if(this._shouldFosterParentOnInsertion())this._fosterParentElement(e);else{let t=this.openElements.currentTmplContentOrNode;this.treeAdapter.appendChild(t??this.document,e)}}_appendElement(e,t){let n=this.treeAdapter.createElement(e.tagName,t,e.attrs);this._attachElementToTree(n,e.location)}_insertElement(e,t){let n=this.treeAdapter.createElement(e.tagName,t,e.attrs);this._attachElementToTree(n,e.location),this.openElements.push(n,e.tagID)}_insertFakeElement(e,t){let n=this.treeAdapter.createElement(e,L.HTML,[]);this._attachElementToTree(n,null),this.openElements.push(n,t)}_insertTemplate(e){let t=this.treeAdapter.createElement(e.tagName,L.HTML,e.attrs),n=this.treeAdapter.createDocumentFragment();this.treeAdapter.setTemplateContent(t,n),this._attachElementToTree(t,e.location),this.openElements.push(t,e.tagID),this.options.sourceCodeLocationInfo&&this.treeAdapter.setNodeSourceCodeLocation(n,null)}_insertFakeRootElement(){let e=this.treeAdapter.createElement(R.HTML,L.HTML,[]);this.options.sourceCodeLocationInfo&&this.treeAdapter.setNodeSourceCodeLocation(e,null),this.treeAdapter.appendChild(this.openElements.current,e),this.openElements.push(e,z.HTML)}_appendCommentNode(e,t){let n=this.treeAdapter.createCommentNode(e.data);this.treeAdapter.appendChild(t,n),this.options.sourceCodeLocationInfo&&this.treeAdapter.setNodeSourceCodeLocation(n,e.location)}_insertCharacters(e){let t,n;if(this._shouldFosterParentOnInsertion()?({parent:t,beforeElement:n}=this._findFosterParentingLocation(),n?this.treeAdapter.insertTextBefore(t,e.chars,n):this.treeAdapter.insertText(t,e.chars)):(t=this.openElements.currentTmplContentOrNode,this.treeAdapter.insertText(t,e.chars)),!e.location)return;let r=this.treeAdapter.getChildNodes(t),i=r[(n?r.lastIndexOf(n):r.length)-1];if(this.treeAdapter.getNodeSourceCodeLocation(i)){let{endLine:t,endCol:n,endOffset:r}=e.location;this.treeAdapter.updateNodeSourceCodeLocation(i,{endLine:t,endCol:n,endOffset:r})}else this.options.sourceCodeLocationInfo&&this.treeAdapter.setNodeSourceCodeLocation(i,e.location)}_adoptNodes(e,t){for(let n=this.treeAdapter.getFirstChild(e);n;n=this.treeAdapter.getFirstChild(e))this.treeAdapter.detachNode(n),this.treeAdapter.appendChild(t,n)}_setEndLocation(e,t){if(this.treeAdapter.getNodeSourceCodeLocation(e)&&t.location){let n=t.location,r=this.treeAdapter.getTagName(e),i=t.type===F.END_TAG&&r===t.tagName?{endTag:{...n},endLine:n.endLine,endCol:n.endCol,endOffset:n.endOffset}:{endLine:n.startLine,endCol:n.startCol,endOffset:n.startOffset};this.treeAdapter.updateNodeSourceCodeLocation(e,i)}}shouldProcessStartTagTokenInForeignContent(e){if(!this.currentNotInHTML)return!1;let t,n;return this.openElements.stackTop===0&&this.fragmentContext?(t=this.fragmentContext,n=this.fragmentContextID):{current:t,currentTagId:n}=this.openElements,e.tagID===z.SVG&&this.treeAdapter.getTagName(t)===R.ANNOTATION_XML&&this.treeAdapter.getNamespaceURI(t)===L.MATHML?!1:this.tokenizer.inForeignNode||(e.tagID===z.MGLYPH||e.tagID===z.MALIGNMARK)&&n!==void 0&&!this._isIntegrationPoint(n,t,L.HTML)}_processToken(e){switch(e.type){case F.CHARACTER:this.onCharacter(e);break;case F.NULL_CHARACTER:this.onNullCharacter(e);break;case F.COMMENT:this.onComment(e);break;case F.DOCTYPE:this.onDoctype(e);break;case F.START_TAG:this._processStartTag(e);break;case F.END_TAG:this.onEndTag(e);break;case F.EOF:this.onEof(e);break;case F.WHITESPACE_CHARACTER:this.onWhitespaceCharacter(e)}}_isIntegrationPoint(e,t,n){return Ur(e,this.treeAdapter.getNamespaceURI(t),this.treeAdapter.getAttrList(t),n)}_reconstructActiveFormattingElements(){let e=this.activeFormattingElements.entries.length;if(e){let t=this.activeFormattingElements.entries.findIndex(e=>e.type===mr.Marker||this.openElements.contains(e.element)),n=t===-1?e-1:t-1;for(let e=n;e>=0;e--){let t=this.activeFormattingElements.entries[e];this._insertElement(t.token,this.treeAdapter.getNamespaceURI(t.element)),t.element=this.openElements.current}}}_closeTableCell(){this.openElements.generateImpliedEndTags(),this.openElements.popUntilTableCellPopped(),this.activeFormattingElements.clearToLastMarker(),this.insertionMode=H.IN_ROW}_closePElement(){this.openElements.generateImpliedEndTagsWithExclusion(z.P),this.openElements.popUntilTagNamePopped(z.P)}_resetInsertionMode(){for(let e=this.openElements.stackTop;e>=0;e--)switch(e===0&&this.fragmentContext?this.fragmentContextID:this.openElements.tagIDs[e]){case z.TR:this.insertionMode=H.IN_ROW;return;case z.TBODY:case z.THEAD:case z.TFOOT:this.insertionMode=H.IN_TABLE_BODY;return;case z.CAPTION:this.insertionMode=H.IN_CAPTION;return;case z.COLGROUP:this.insertionMode=H.IN_COLUMN_GROUP;return;case z.TABLE:this.insertionMode=H.IN_TABLE;return;case z.BODY:this.insertionMode=H.IN_BODY;return;case z.FRAMESET:this.insertionMode=H.IN_FRAMESET;return;case z.SELECT:this._resetInsertionModeForSelect(e);return;case z.TEMPLATE:this.insertionMode=this.tmplInsertionModeStack[0];return;case z.HTML:this.insertionMode=this.headElement?H.AFTER_HEAD:H.BEFORE_HEAD;return;case z.TD:case z.TH:if(e>0){this.insertionMode=H.IN_CELL;return}break;case z.HEAD:if(e>0){this.insertionMode=H.IN_HEAD;return}}this.insertionMode=H.IN_BODY}_resetInsertionModeForSelect(e){if(e>0)for(let t=e-1;t>0;t--){let e=this.openElements.tagIDs[t];if(e===z.TEMPLATE)break;if(e===z.TABLE){this.insertionMode=H.IN_SELECT_IN_TABLE;return}}this.insertionMode=H.IN_SELECT}_isElementCausesFosterParenting(e){return Jr.has(e)}_shouldFosterParentOnInsertion(){return this.fosterParentingEnabled&&this.openElements.currentTagId!==void 0&&this._isElementCausesFosterParenting(this.openElements.currentTagId)}_findFosterParentingLocation(){for(let e=this.openElements.stackTop;e>=0;e--){let t=this.openElements.items[e];switch(this.openElements.tagIDs[e]){case z.TEMPLATE:if(this.treeAdapter.getNamespaceURI(t)===L.HTML)return{parent:this.treeAdapter.getTemplateContent(t),beforeElement:null};break;case z.TABLE:{let n=this.treeAdapter.getParentNode(t);return n?{parent:n,beforeElement:t}:{parent:this.openElements.items[e-1],beforeElement:null}}}}return{parent:this.openElements.items[0],beforeElement:null}}_fosterParentElement(e){let t=this._findFosterParentingLocation();t.beforeElement?this.treeAdapter.insertBefore(t.parent,e,t.beforeElement):this.treeAdapter.appendChild(t.parent,e)}_isSpecialElement(e,t){return Hn[this.treeAdapter.getNamespaceURI(e)].has(t)}onCharacter(e){if(this.skipNextNewLine=!1,this.tokenizer.inForeignNode)mo(this,e);else switch(this.insertionMode){case H.INITIAL:li(this,e);break;case H.BEFORE_HTML:fi(this,e);break;case H.BEFORE_HEAD:hi(this,e);break;case H.IN_HEAD:yi(this,e);break;case H.IN_HEAD_NO_SCRIPT:Si(this,e);break;case H.AFTER_HEAD:Ti(this,e);break;case H.IN_BODY:case H.IN_CAPTION:case H.IN_CELL:case H.IN_TEMPLATE:Oi(this,e);break;case H.TEXT:case H.IN_SELECT:case H.IN_SELECT_IN_TABLE:this._insertCharacters(e);break;case H.IN_TABLE:case H.IN_TABLE_BODY:case H.IN_ROW:Sa(this,e);break;case H.IN_TABLE_TEXT:Fa(this,e);break;case H.IN_COLUMN_GROUP:Ha(this,e);break;case H.AFTER_BODY:io(this,e);break;case H.AFTER_AFTER_BODY:uo(this,e)}}onNullCharacter(e){if(this.skipNextNewLine=!1,this.tokenizer.inForeignNode)po(this,e);else switch(this.insertionMode){case H.INITIAL:li(this,e);break;case H.BEFORE_HTML:fi(this,e);break;case H.BEFORE_HEAD:hi(this,e);break;case H.IN_HEAD:yi(this,e);break;case H.IN_HEAD_NO_SCRIPT:Si(this,e);break;case H.AFTER_HEAD:Ti(this,e);break;case H.TEXT:this._insertCharacters(e);break;case H.IN_TABLE:case H.IN_TABLE_BODY:case H.IN_ROW:Sa(this,e);break;case H.IN_COLUMN_GROUP:Ha(this,e);break;case H.AFTER_BODY:io(this,e);break;case H.AFTER_AFTER_BODY:uo(this,e)}}onComment(e){if(this.skipNextNewLine=!1,this.currentNotInHTML)ii(this,e);else switch(this.insertionMode){case H.INITIAL:case H.BEFORE_HTML:case H.BEFORE_HEAD:case H.IN_HEAD:case H.IN_HEAD_NO_SCRIPT:case H.AFTER_HEAD:case H.IN_BODY:case H.IN_TABLE:case H.IN_CAPTION:case H.IN_COLUMN_GROUP:case H.IN_TABLE_BODY:case H.IN_ROW:case H.IN_CELL:case H.IN_SELECT:case H.IN_SELECT_IN_TABLE:case H.IN_TEMPLATE:case H.IN_FRAMESET:case H.AFTER_FRAMESET:ii(this,e);break;case H.IN_TABLE_TEXT:Ia(this,e);break;case H.AFTER_BODY:ai(this,e);break;case H.AFTER_AFTER_BODY:case H.AFTER_AFTER_FRAMESET:oi(this,e)}}onDoctype(e){switch(this.skipNextNewLine=!1,this.insertionMode){case H.INITIAL:ci(this,e);break;case H.BEFORE_HEAD:case H.IN_HEAD:case H.IN_HEAD_NO_SCRIPT:case H.AFTER_HEAD:this._err(e,P.misplacedDoctype);break;case H.IN_TABLE_TEXT:Ia(this,e)}}onStartTag(e){this.skipNextNewLine=!1,this.currentToken=e,this._processStartTag(e),e.selfClosing&&!e.ackSelfClosing&&this._err(e,P.nonVoidHtmlElementStartTagWithTrailingSolidus)}_processStartTag(e){this.shouldProcessStartTagTokenInForeignContent(e)?go(this,e):this._startTagOutsideForeignContent(e)}_startTagOutsideForeignContent(e){switch(this.insertionMode){case H.INITIAL:li(this,e);break;case H.BEFORE_HTML:ui(this,e);break;case H.BEFORE_HEAD:pi(this,e);break;case H.IN_HEAD:gi(this,e);break;case H.IN_HEAD_NO_SCRIPT:bi(this,e);break;case H.AFTER_HEAD:Ci(this,e);break;case H.IN_BODY:U(this,e);break;case H.IN_TABLE:ja(this,e);break;case H.IN_TABLE_TEXT:Ia(this,e);break;case H.IN_CAPTION:Ra(this,e);break;case H.IN_COLUMN_GROUP:Ba(this,e);break;case H.IN_TABLE_BODY:Ua(this,e);break;case H.IN_ROW:Ga(this,e);break;case H.IN_CELL:qa(this,e);break;case H.IN_SELECT:Ya(this,e);break;case H.IN_SELECT_IN_TABLE:Za(this,e);break;case H.IN_TEMPLATE:$a(this,e);break;case H.AFTER_BODY:no(this,e);break;case H.IN_FRAMESET:ao(this,e);break;case H.AFTER_FRAMESET:so(this,e);break;case H.AFTER_AFTER_BODY:lo(this,e);break;case H.AFTER_AFTER_FRAMESET:fo(this,e)}}onEndTag(e){this.skipNextNewLine=!1,this.currentToken=e,this.currentNotInHTML?_o(this,e):this._endTagOutsideForeignContent(e)}_endTagOutsideForeignContent(e){switch(this.insertionMode){case H.INITIAL:li(this,e);break;case H.BEFORE_HTML:di(this,e);break;case H.BEFORE_HEAD:mi(this,e);break;case H.IN_HEAD:_i(this,e);break;case H.IN_HEAD_NO_SCRIPT:xi(this,e);break;case H.AFTER_HEAD:wi(this,e);break;case H.IN_BODY:va(this,e);break;case H.TEXT:ba(this,e);break;case H.IN_TABLE:Ma(this,e);break;case H.IN_TABLE_TEXT:Ia(this,e);break;case H.IN_CAPTION:za(this,e);break;case H.IN_COLUMN_GROUP:Va(this,e);break;case H.IN_TABLE_BODY:Wa(this,e);break;case H.IN_ROW:Ka(this,e);break;case H.IN_CELL:Ja(this,e);break;case H.IN_SELECT:Xa(this,e);break;case H.IN_SELECT_IN_TABLE:Qa(this,e);break;case H.IN_TEMPLATE:eo(this,e);break;case H.AFTER_BODY:ro(this,e);break;case H.IN_FRAMESET:oo(this,e);break;case H.AFTER_FRAMESET:co(this,e);break;case H.AFTER_AFTER_BODY:uo(this,e)}}onEof(e){switch(this.insertionMode){case H.INITIAL:li(this,e);break;case H.BEFORE_HTML:fi(this,e);break;case H.BEFORE_HEAD:hi(this,e);break;case H.IN_HEAD:yi(this,e);break;case H.IN_HEAD_NO_SCRIPT:Si(this,e);break;case H.AFTER_HEAD:Ti(this,e);break;case H.IN_BODY:case H.IN_TABLE:case H.IN_CAPTION:case H.IN_COLUMN_GROUP:case H.IN_TABLE_BODY:case H.IN_ROW:case H.IN_CELL:case H.IN_SELECT:case H.IN_SELECT_IN_TABLE:ya(this,e);break;case H.TEXT:xa(this,e);break;case H.IN_TABLE_TEXT:Ia(this,e);break;case H.IN_TEMPLATE:to(this,e);break;case H.AFTER_BODY:case H.IN_FRAMESET:case H.AFTER_FRAMESET:case H.AFTER_AFTER_BODY:case H.AFTER_AFTER_FRAMESET:si(this,e)}}onWhitespaceCharacter(e){if(this.skipNextNewLine&&(this.skipNextNewLine=!1,e.chars.charCodeAt(0)===N.LINE_FEED)){if(e.chars.length===1)return;e.chars=e.chars.substr(1)}if(this.tokenizer.inForeignNode)this._insertCharacters(e);else switch(this.insertionMode){case H.IN_HEAD:case H.IN_HEAD_NO_SCRIPT:case H.AFTER_HEAD:case H.TEXT:case H.IN_COLUMN_GROUP:case H.IN_SELECT:case H.IN_SELECT_IN_TABLE:case H.IN_FRAMESET:case H.AFTER_FRAMESET:this._insertCharacters(e);break;case H.IN_BODY:case H.IN_CAPTION:case H.IN_CELL:case H.IN_TEMPLATE:case H.AFTER_BODY:case H.AFTER_AFTER_BODY:case H.AFTER_AFTER_FRAMESET:Di(this,e);break;case H.IN_TABLE:case H.IN_TABLE_BODY:case H.IN_ROW:Sa(this,e);break;case H.IN_TABLE_TEXT:Pa(this,e)}}};function Zr(e,t){let n=e.activeFormattingElements.getElementEntryInScopeWithTagName(t.tagName);return n?e.openElements.contains(n.element)?e.openElements.hasInScope(t.tagID)||(n=null):(e.activeFormattingElements.removeEntry(n),n=null):_a(e,t),n}function Qr(e,t){let n=null,r=e.openElements.stackTop;for(;r>=0;r--){let i=e.openElements.items[r];if(i===t.element)break;e._isSpecialElement(i,e.openElements.tagIDs[r])&&(n=i)}return n||(e.openElements.shortenToLength(Math.max(r,0)),e.activeFormattingElements.removeEntry(t)),n}function $r(e,t,n){let r=t,i=e.openElements.getCommonAncestor(t);for(let a=0,o=i;o!==n;a++,o=i){i=e.openElements.getCommonAncestor(o);let n=e.activeFormattingElements.getElementEntry(o),s=n&&a>=Kr;!n||s?(s&&e.activeFormattingElements.removeEntry(n),e.openElements.remove(o)):(o=ei(e,n),r===t&&(e.activeFormattingElements.bookmark=n),e.treeAdapter.detachNode(r),e.treeAdapter.appendChild(o,r),r=o)}return r}function ei(e,t){let n=e.treeAdapter.getNamespaceURI(t.element),r=e.treeAdapter.createElement(t.token.tagName,n,t.token.attrs);return e.openElements.replace(t.element,r),t.element=r,r}function ti(e,t,n){let r=Vn(e.treeAdapter.getTagName(t));if(e._isElementCausesFosterParenting(r))e._fosterParentElement(n);else{let i=e.treeAdapter.getNamespaceURI(t);r===z.TEMPLATE&&i===L.HTML&&(t=e.treeAdapter.getTemplateContent(t)),e.treeAdapter.appendChild(t,n)}}function ni(e,t,n){let r=e.treeAdapter.getNamespaceURI(n.element),{token:i}=n,a=e.treeAdapter.createElement(i.tagName,r,i.attrs);e._adoptNodes(t,a),e.treeAdapter.appendChild(t,a),e.activeFormattingElements.insertElementAfterBookmark(a,i),e.activeFormattingElements.removeEntry(n),e.openElements.remove(n.element),e.openElements.insertAfter(t,a,i.tagID)}function ri(e,t){for(let n=0;n<Gr;n++){let n=Zr(e,t);if(!n)break;let r=Qr(e,n);if(!r)break;e.activeFormattingElements.bookmark=n;let i=$r(e,r,n.element),a=e.openElements.getCommonAncestor(n.element);e.treeAdapter.detachNode(i),a&&ti(e,a,i),ni(e,r,n)}}function ii(e,t){e._appendCommentNode(t,e.openElements.currentTmplContentOrNode)}function ai(e,t){e._appendCommentNode(t,e.openElements.items[0])}function oi(e,t){e._appendCommentNode(t,e.document)}function si(e,t){if(e.stopped=!0,t.location){let n=e.fragmentContext?0:2;for(let r=e.openElements.stackTop;r>=n;r--)e._setEndLocation(e.openElements.items[r],t);if(!e.fragmentContext&&e.openElements.stackTop>=0){let n=e.openElements.items[0],r=e.treeAdapter.getNodeSourceCodeLocation(n);if(r&&!r.endTag&&(e._setEndLocation(n,t),e.openElements.stackTop>=1)){let n=e.openElements.items[1],r=e.treeAdapter.getNodeSourceCodeLocation(n);r&&!r.endTag&&e._setEndLocation(n,t)}}}}function ci(e,t){e._setDocumentType(t);let n=t.forceQuirks?zn.QUIRKS:Or(t);Dr(t)||e._err(t,P.nonConformingDoctype),e.treeAdapter.setDocumentMode(e.document,n),e.insertionMode=H.BEFORE_HTML}function li(e,t){e._err(t,P.missingDoctype,!0),e.treeAdapter.setDocumentMode(e.document,zn.QUIRKS),e.insertionMode=H.BEFORE_HTML,e._processToken(t)}function ui(e,t){t.tagID===z.HTML?(e._insertElement(t,L.HTML),e.insertionMode=H.BEFORE_HEAD):fi(e,t)}function di(e,t){let n=t.tagID;(n===z.HTML||n===z.HEAD||n===z.BODY||n===z.BR)&&fi(e,t)}function fi(e,t){e._insertFakeRootElement(),e.insertionMode=H.BEFORE_HEAD,e._processToken(t)}function pi(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.HEAD:e._insertElement(t,L.HTML),e.headElement=e.openElements.current,e.insertionMode=H.IN_HEAD;break;default:hi(e,t)}}function mi(e,t){let n=t.tagID;n===z.HEAD||n===z.BODY||n===z.HTML||n===z.BR?hi(e,t):e._err(t,P.endTagWithoutMatchingOpenElement)}function hi(e,t){e._insertFakeElement(R.HEAD,z.HEAD),e.headElement=e.openElements.current,e.insertionMode=H.IN_HEAD,e._processToken(t)}function gi(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.BASE:case z.BASEFONT:case z.BGSOUND:case z.LINK:case z.META:e._appendElement(t,L.HTML),t.ackSelfClosing=!0;break;case z.TITLE:e._switchToTextParsing(t,Wn.RCDATA);break;case z.NOSCRIPT:e.options.scriptingEnabled?e._switchToTextParsing(t,Wn.RAWTEXT):(e._insertElement(t,L.HTML),e.insertionMode=H.IN_HEAD_NO_SCRIPT);break;case z.NOFRAMES:case z.STYLE:e._switchToTextParsing(t,Wn.RAWTEXT);break;case z.SCRIPT:e._switchToTextParsing(t,Wn.SCRIPT_DATA);break;case z.TEMPLATE:e._insertTemplate(t),e.activeFormattingElements.insertMarker(),e.framesetOk=!1,e.insertionMode=H.IN_TEMPLATE,e.tmplInsertionModeStack.unshift(H.IN_TEMPLATE);break;case z.HEAD:e._err(t,P.misplacedStartTagForHeadElement);break;default:yi(e,t)}}function _i(e,t){switch(t.tagID){case z.HEAD:e.openElements.pop(),e.insertionMode=H.AFTER_HEAD;break;case z.BODY:case z.BR:case z.HTML:yi(e,t);break;case z.TEMPLATE:vi(e,t);break;default:e._err(t,P.endTagWithoutMatchingOpenElement)}}function vi(e,t){e.openElements.tmplCount>0?(e.openElements.generateImpliedEndTagsThoroughly(),e.openElements.currentTagId!==z.TEMPLATE&&e._err(t,P.closingOfElementWithOpenChildElements),e.openElements.popUntilTagNamePopped(z.TEMPLATE),e.activeFormattingElements.clearToLastMarker(),e.tmplInsertionModeStack.shift(),e._resetInsertionMode()):e._err(t,P.endTagWithoutMatchingOpenElement)}function yi(e,t){e.openElements.pop(),e.insertionMode=H.AFTER_HEAD,e._processToken(t)}function bi(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.BASEFONT:case z.BGSOUND:case z.HEAD:case z.LINK:case z.META:case z.NOFRAMES:case z.STYLE:gi(e,t);break;case z.NOSCRIPT:e._err(t,P.nestedNoscriptInHead);break;default:Si(e,t)}}function xi(e,t){switch(t.tagID){case z.NOSCRIPT:e.openElements.pop(),e.insertionMode=H.IN_HEAD;break;case z.BR:Si(e,t);break;default:e._err(t,P.endTagWithoutMatchingOpenElement)}}function Si(e,t){let n=t.type===F.EOF?P.openElementsLeftAfterEof:P.disallowedContentInNoscriptInHead;e._err(t,n),e.openElements.pop(),e.insertionMode=H.IN_HEAD,e._processToken(t)}function Ci(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.BODY:e._insertElement(t,L.HTML),e.framesetOk=!1,e.insertionMode=H.IN_BODY;break;case z.FRAMESET:e._insertElement(t,L.HTML),e.insertionMode=H.IN_FRAMESET;break;case z.BASE:case z.BASEFONT:case z.BGSOUND:case z.LINK:case z.META:case z.NOFRAMES:case z.SCRIPT:case z.STYLE:case z.TEMPLATE:case z.TITLE:e._err(t,P.abandonedHeadElementChild),e.openElements.push(e.headElement,z.HEAD),gi(e,t),e.openElements.remove(e.headElement);break;case z.HEAD:e._err(t,P.misplacedStartTagForHeadElement);break;default:Ti(e,t)}}function wi(e,t){switch(t.tagID){case z.BODY:case z.HTML:case z.BR:Ti(e,t);break;case z.TEMPLATE:vi(e,t);break;default:e._err(t,P.endTagWithoutMatchingOpenElement)}}function Ti(e,t){e._insertFakeElement(R.BODY,z.BODY),e.insertionMode=H.IN_BODY,Ei(e,t)}function Ei(e,t){switch(t.type){case F.CHARACTER:Oi(e,t);break;case F.WHITESPACE_CHARACTER:Di(e,t);break;case F.COMMENT:ii(e,t);break;case F.START_TAG:U(e,t);break;case F.END_TAG:va(e,t);break;case F.EOF:ya(e,t)}}function Di(e,t){e._reconstructActiveFormattingElements(),e._insertCharacters(t)}function Oi(e,t){e._reconstructActiveFormattingElements(),e._insertCharacters(t),e.framesetOk=!1}function ki(e,t){e.openElements.tmplCount===0&&e.treeAdapter.adoptAttributes(e.openElements.items[0],t.attrs)}function Ai(e,t){let n=e.openElements.tryPeekProperlyNestedBodyElement();n&&e.openElements.tmplCount===0&&(e.framesetOk=!1,e.treeAdapter.adoptAttributes(n,t.attrs))}function ji(e,t){let n=e.openElements.tryPeekProperlyNestedBodyElement();e.framesetOk&&n&&(e.treeAdapter.detachNode(n),e.openElements.popAllUpToHtmlElement(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_FRAMESET)}function Mi(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML)}function Ni(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e.openElements.currentTagId!==void 0&&Un.has(e.openElements.currentTagId)&&e.openElements.pop(),e._insertElement(t,L.HTML)}function Pi(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML),e.skipNextNewLine=!0,e.framesetOk=!1}function Fi(e,t){let n=e.openElements.tmplCount>0;(!e.formElement||n)&&(e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML),n||(e.formElement=e.openElements.current))}function Ii(e,t){e.framesetOk=!1;let n=t.tagID;for(let t=e.openElements.stackTop;t>=0;t--){let r=e.openElements.tagIDs[t];if(n===z.LI&&r===z.LI||(n===z.DD||n===z.DT)&&(r===z.DD||r===z.DT)){e.openElements.generateImpliedEndTagsWithExclusion(r),e.openElements.popUntilTagNamePopped(r);break}if(r!==z.ADDRESS&&r!==z.DIV&&r!==z.P&&e._isSpecialElement(e.openElements.items[t],r))break}e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML)}function Li(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML),e.tokenizer.state=Wn.PLAINTEXT}function Ri(e,t){e.openElements.hasInScope(z.BUTTON)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(z.BUTTON)),e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML),e.framesetOk=!1}function zi(e,t){let n=e.activeFormattingElements.getElementEntryInScopeWithTagName(R.A);n&&(ri(e,t),e.openElements.remove(n.element),e.activeFormattingElements.removeEntry(n)),e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML),e.activeFormattingElements.pushElement(e.openElements.current,t)}function Bi(e,t){e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML),e.activeFormattingElements.pushElement(e.openElements.current,t)}function Vi(e,t){e._reconstructActiveFormattingElements(),e.openElements.hasInScope(z.NOBR)&&(ri(e,t),e._reconstructActiveFormattingElements()),e._insertElement(t,L.HTML),e.activeFormattingElements.pushElement(e.openElements.current,t)}function Hi(e,t){e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML),e.activeFormattingElements.insertMarker(),e.framesetOk=!1}function Ui(e,t){e.treeAdapter.getDocumentMode(e.document)!==zn.QUIRKS&&e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._insertElement(t,L.HTML),e.framesetOk=!1,e.insertionMode=H.IN_TABLE}function Wi(e,t){e._reconstructActiveFormattingElements(),e._appendElement(t,L.HTML),e.framesetOk=!1,t.ackSelfClosing=!0}function Gi(e){let t=yn(e,Rn.TYPE);return t!=null&&t.toLowerCase()===Wr}function Ki(e,t){e._reconstructActiveFormattingElements(),e._appendElement(t,L.HTML),Gi(t)||(e.framesetOk=!1),t.ackSelfClosing=!0}function qi(e,t){e._appendElement(t,L.HTML),t.ackSelfClosing=!0}function Ji(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._appendElement(t,L.HTML),e.framesetOk=!1,t.ackSelfClosing=!0}function Yi(e,t){t.tagName=R.IMG,t.tagID=z.IMG,Wi(e,t)}function Xi(e,t){e._insertElement(t,L.HTML),e.skipNextNewLine=!0,e.tokenizer.state=Wn.RCDATA,e.originalInsertionMode=e.insertionMode,e.framesetOk=!1,e.insertionMode=H.TEXT}function Zi(e,t){e.openElements.hasInButtonScope(z.P)&&e._closePElement(),e._reconstructActiveFormattingElements(),e.framesetOk=!1,e._switchToTextParsing(t,Wn.RAWTEXT)}function Qi(e,t){e.framesetOk=!1,e._switchToTextParsing(t,Wn.RAWTEXT)}function $i(e,t){e._switchToTextParsing(t,Wn.RAWTEXT)}function ea(e,t){e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML),e.framesetOk=!1,e.insertionMode=e.insertionMode===H.IN_TABLE||e.insertionMode===H.IN_CAPTION||e.insertionMode===H.IN_TABLE_BODY||e.insertionMode===H.IN_ROW||e.insertionMode===H.IN_CELL?H.IN_SELECT_IN_TABLE:H.IN_SELECT}function ta(e,t){e.openElements.currentTagId===z.OPTION&&e.openElements.pop(),e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML)}function na(e,t){e.openElements.hasInScope(z.RUBY)&&e.openElements.generateImpliedEndTags(),e._insertElement(t,L.HTML)}function ra(e,t){e.openElements.hasInScope(z.RUBY)&&e.openElements.generateImpliedEndTagsWithExclusion(z.RTC),e._insertElement(t,L.HTML)}function ia(e,t){e._reconstructActiveFormattingElements(),Lr(t),zr(t),t.selfClosing?e._appendElement(t,L.MATHML):e._insertElement(t,L.MATHML),t.ackSelfClosing=!0}function aa(e,t){e._reconstructActiveFormattingElements(),Rr(t),zr(t),t.selfClosing?e._appendElement(t,L.SVG):e._insertElement(t,L.SVG),t.ackSelfClosing=!0}function oa(e,t){e._reconstructActiveFormattingElements(),e._insertElement(t,L.HTML)}function U(e,t){switch(t.tagID){case z.I:case z.S:case z.B:case z.U:case z.EM:case z.TT:case z.BIG:case z.CODE:case z.FONT:case z.SMALL:case z.STRIKE:case z.STRONG:Bi(e,t);break;case z.A:zi(e,t);break;case z.H1:case z.H2:case z.H3:case z.H4:case z.H5:case z.H6:Ni(e,t);break;case z.P:case z.DL:case z.OL:case z.UL:case z.DIV:case z.DIR:case z.NAV:case z.MAIN:case z.MENU:case z.ASIDE:case z.CENTER:case z.FIGURE:case z.FOOTER:case z.HEADER:case z.HGROUP:case z.DIALOG:case z.DETAILS:case z.ADDRESS:case z.ARTICLE:case z.SEARCH:case z.SECTION:case z.SUMMARY:case z.FIELDSET:case z.BLOCKQUOTE:case z.FIGCAPTION:Mi(e,t);break;case z.LI:case z.DD:case z.DT:Ii(e,t);break;case z.BR:case z.IMG:case z.WBR:case z.AREA:case z.EMBED:case z.KEYGEN:Wi(e,t);break;case z.HR:Ji(e,t);break;case z.RB:case z.RTC:na(e,t);break;case z.RT:case z.RP:ra(e,t);break;case z.PRE:case z.LISTING:Pi(e,t);break;case z.XMP:Zi(e,t);break;case z.SVG:aa(e,t);break;case z.HTML:ki(e,t);break;case z.BASE:case z.LINK:case z.META:case z.STYLE:case z.TITLE:case z.SCRIPT:case z.BGSOUND:case z.BASEFONT:case z.TEMPLATE:gi(e,t);break;case z.BODY:Ai(e,t);break;case z.FORM:Fi(e,t);break;case z.NOBR:Vi(e,t);break;case z.MATH:ia(e,t);break;case z.TABLE:Ui(e,t);break;case z.INPUT:Ki(e,t);break;case z.PARAM:case z.TRACK:case z.SOURCE:qi(e,t);break;case z.IMAGE:Yi(e,t);break;case z.BUTTON:Ri(e,t);break;case z.APPLET:case z.OBJECT:case z.MARQUEE:Hi(e,t);break;case z.IFRAME:Qi(e,t);break;case z.SELECT:ea(e,t);break;case z.OPTION:case z.OPTGROUP:ta(e,t);break;case z.NOEMBED:case z.NOFRAMES:$i(e,t);break;case z.FRAMESET:ji(e,t);break;case z.TEXTAREA:Xi(e,t);break;case z.NOSCRIPT:e.options.scriptingEnabled?$i(e,t):oa(e,t);break;case z.PLAINTEXT:Li(e,t);break;case z.COL:case z.TH:case z.TD:case z.TR:case z.HEAD:case z.FRAME:case z.TBODY:case z.TFOOT:case z.THEAD:case z.CAPTION:case z.COLGROUP:break;default:oa(e,t)}}function sa(e,t){if(e.openElements.hasInScope(z.BODY)&&(e.insertionMode=H.AFTER_BODY,e.options.sourceCodeLocationInfo)){let n=e.openElements.tryPeekProperlyNestedBodyElement();n&&e._setEndLocation(n,t)}}function ca(e,t){e.openElements.hasInScope(z.BODY)&&(e.insertionMode=H.AFTER_BODY,ro(e,t))}function la(e,t){let n=t.tagID;e.openElements.hasInScope(n)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(n))}function ua(e){let t=e.openElements.tmplCount>0,{formElement:n}=e;t||(e.formElement=null),(n||t)&&e.openElements.hasInScope(z.FORM)&&(e.openElements.generateImpliedEndTags(),t?e.openElements.popUntilTagNamePopped(z.FORM):n&&e.openElements.remove(n))}function da(e){e.openElements.hasInButtonScope(z.P)||e._insertFakeElement(R.P,z.P),e._closePElement()}function fa(e){e.openElements.hasInListItemScope(z.LI)&&(e.openElements.generateImpliedEndTagsWithExclusion(z.LI),e.openElements.popUntilTagNamePopped(z.LI))}function pa(e,t){let n=t.tagID;e.openElements.hasInScope(n)&&(e.openElements.generateImpliedEndTagsWithExclusion(n),e.openElements.popUntilTagNamePopped(n))}function ma(e){e.openElements.hasNumberedHeaderInScope()&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilNumberedHeaderPopped())}function ha(e,t){let n=t.tagID;e.openElements.hasInScope(n)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(n),e.activeFormattingElements.clearToLastMarker())}function ga(e){e._reconstructActiveFormattingElements(),e._insertFakeElement(R.BR,z.BR),e.openElements.pop(),e.framesetOk=!1}function _a(e,t){let n=t.tagName,r=t.tagID;for(let t=e.openElements.stackTop;t>0;t--){let i=e.openElements.items[t],a=e.openElements.tagIDs[t];if(r===a&&(r!==z.UNKNOWN||e.treeAdapter.getTagName(i)===n)){e.openElements.generateImpliedEndTagsWithExclusion(r),e.openElements.stackTop>=t&&e.openElements.shortenToLength(t);break}if(e._isSpecialElement(i,a))break}}function va(e,t){switch(t.tagID){case z.A:case z.B:case z.I:case z.S:case z.U:case z.EM:case z.TT:case z.BIG:case z.CODE:case z.FONT:case z.NOBR:case z.SMALL:case z.STRIKE:case z.STRONG:ri(e,t);break;case z.P:da(e);break;case z.DL:case z.UL:case z.OL:case z.DIR:case z.DIV:case z.NAV:case z.PRE:case z.MAIN:case z.MENU:case z.ASIDE:case z.BUTTON:case z.CENTER:case z.FIGURE:case z.FOOTER:case z.HEADER:case z.HGROUP:case z.DIALOG:case z.ADDRESS:case z.ARTICLE:case z.DETAILS:case z.SEARCH:case z.SECTION:case z.SUMMARY:case z.LISTING:case z.FIELDSET:case z.BLOCKQUOTE:case z.FIGCAPTION:la(e,t);break;case z.LI:fa(e);break;case z.DD:case z.DT:pa(e,t);break;case z.H1:case z.H2:case z.H3:case z.H4:case z.H5:case z.H6:ma(e);break;case z.BR:ga(e);break;case z.BODY:sa(e,t);break;case z.HTML:ca(e,t);break;case z.FORM:ua(e);break;case z.APPLET:case z.OBJECT:case z.MARQUEE:ha(e,t);break;case z.TEMPLATE:vi(e,t);break;default:_a(e,t)}}function ya(e,t){e.tmplInsertionModeStack.length>0?to(e,t):si(e,t)}function ba(e,t){var n;t.tagID===z.SCRIPT&&((n=e.scriptHandler)==null||n.call(e,e.openElements.current)),e.openElements.pop(),e.insertionMode=e.originalInsertionMode}function xa(e,t){e._err(t,P.eofInElementThatCanContainOnlyText),e.openElements.pop(),e.insertionMode=e.originalInsertionMode,e.onEof(t)}function Sa(e,t){if(e.openElements.currentTagId!==void 0&&Jr.has(e.openElements.currentTagId))switch(e.pendingCharacterTokens.length=0,e.hasNonWhitespacePendingCharacterToken=!1,e.originalInsertionMode=e.insertionMode,e.insertionMode=H.IN_TABLE_TEXT,t.type){case F.CHARACTER:Fa(e,t);break;case F.WHITESPACE_CHARACTER:Pa(e,t)}else Na(e,t)}function Ca(e,t){e.openElements.clearBackToTableContext(),e.activeFormattingElements.insertMarker(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_CAPTION}function wa(e,t){e.openElements.clearBackToTableContext(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_COLUMN_GROUP}function Ta(e,t){e.openElements.clearBackToTableContext(),e._insertFakeElement(R.COLGROUP,z.COLGROUP),e.insertionMode=H.IN_COLUMN_GROUP,Ba(e,t)}function Ea(e,t){e.openElements.clearBackToTableContext(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_TABLE_BODY}function Da(e,t){e.openElements.clearBackToTableContext(),e._insertFakeElement(R.TBODY,z.TBODY),e.insertionMode=H.IN_TABLE_BODY,Ua(e,t)}function Oa(e,t){e.openElements.hasInTableScope(z.TABLE)&&(e.openElements.popUntilTagNamePopped(z.TABLE),e._resetInsertionMode(),e._processStartTag(t))}function ka(e,t){Gi(t)?e._appendElement(t,L.HTML):Na(e,t),t.ackSelfClosing=!0}function Aa(e,t){!e.formElement&&e.openElements.tmplCount===0&&(e._insertElement(t,L.HTML),e.formElement=e.openElements.current,e.openElements.pop())}function ja(e,t){switch(t.tagID){case z.TD:case z.TH:case z.TR:Da(e,t);break;case z.STYLE:case z.SCRIPT:case z.TEMPLATE:gi(e,t);break;case z.COL:Ta(e,t);break;case z.FORM:Aa(e,t);break;case z.TABLE:Oa(e,t);break;case z.TBODY:case z.TFOOT:case z.THEAD:Ea(e,t);break;case z.INPUT:ka(e,t);break;case z.CAPTION:Ca(e,t);break;case z.COLGROUP:wa(e,t);break;default:Na(e,t)}}function Ma(e,t){switch(t.tagID){case z.TABLE:e.openElements.hasInTableScope(z.TABLE)&&(e.openElements.popUntilTagNamePopped(z.TABLE),e._resetInsertionMode());break;case z.TEMPLATE:vi(e,t);break;case z.BODY:case z.CAPTION:case z.COL:case z.COLGROUP:case z.HTML:case z.TBODY:case z.TD:case z.TFOOT:case z.TH:case z.THEAD:case z.TR:break;default:Na(e,t)}}function Na(e,t){let n=e.fosterParentingEnabled;e.fosterParentingEnabled=!0,Ei(e,t),e.fosterParentingEnabled=n}function Pa(e,t){e.pendingCharacterTokens.push(t)}function Fa(e,t){e.pendingCharacterTokens.push(t),e.hasNonWhitespacePendingCharacterToken=!0}function Ia(e,t){let n=0;if(e.hasNonWhitespacePendingCharacterToken)for(;n<e.pendingCharacterTokens.length;n++)Na(e,e.pendingCharacterTokens[n]);else for(;n<e.pendingCharacterTokens.length;n++)e._insertCharacters(e.pendingCharacterTokens[n]);e.insertionMode=e.originalInsertionMode,e._processToken(t)}var La=new Set([z.CAPTION,z.COL,z.COLGROUP,z.TBODY,z.TD,z.TFOOT,z.TH,z.THEAD,z.TR]);function Ra(e,t){let n=t.tagID;La.has(n)?e.openElements.hasInTableScope(z.CAPTION)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(z.CAPTION),e.activeFormattingElements.clearToLastMarker(),e.insertionMode=H.IN_TABLE,ja(e,t)):U(e,t)}function za(e,t){let n=t.tagID;switch(n){case z.CAPTION:case z.TABLE:e.openElements.hasInTableScope(z.CAPTION)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(z.CAPTION),e.activeFormattingElements.clearToLastMarker(),e.insertionMode=H.IN_TABLE,n===z.TABLE&&Ma(e,t));break;case z.BODY:case z.COL:case z.COLGROUP:case z.HTML:case z.TBODY:case z.TD:case z.TFOOT:case z.TH:case z.THEAD:case z.TR:break;default:va(e,t)}}function Ba(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.COL:e._appendElement(t,L.HTML),t.ackSelfClosing=!0;break;case z.TEMPLATE:gi(e,t);break;default:Ha(e,t)}}function Va(e,t){switch(t.tagID){case z.COLGROUP:e.openElements.currentTagId===z.COLGROUP&&(e.openElements.pop(),e.insertionMode=H.IN_TABLE);break;case z.TEMPLATE:vi(e,t);break;case z.COL:break;default:Ha(e,t)}}function Ha(e,t){e.openElements.currentTagId===z.COLGROUP&&(e.openElements.pop(),e.insertionMode=H.IN_TABLE,e._processToken(t))}function Ua(e,t){switch(t.tagID){case z.TR:e.openElements.clearBackToTableBodyContext(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_ROW;break;case z.TH:case z.TD:e.openElements.clearBackToTableBodyContext(),e._insertFakeElement(R.TR,z.TR),e.insertionMode=H.IN_ROW,Ga(e,t);break;case z.CAPTION:case z.COL:case z.COLGROUP:case z.TBODY:case z.TFOOT:case z.THEAD:e.openElements.hasTableBodyContextInTableScope()&&(e.openElements.clearBackToTableBodyContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE,ja(e,t));break;default:ja(e,t)}}function Wa(e,t){let n=t.tagID;switch(t.tagID){case z.TBODY:case z.TFOOT:case z.THEAD:e.openElements.hasInTableScope(n)&&(e.openElements.clearBackToTableBodyContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE);break;case z.TABLE:e.openElements.hasTableBodyContextInTableScope()&&(e.openElements.clearBackToTableBodyContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE,Ma(e,t));break;case z.BODY:case z.CAPTION:case z.COL:case z.COLGROUP:case z.HTML:case z.TD:case z.TH:case z.TR:break;default:Ma(e,t)}}function Ga(e,t){switch(t.tagID){case z.TH:case z.TD:e.openElements.clearBackToTableRowContext(),e._insertElement(t,L.HTML),e.insertionMode=H.IN_CELL,e.activeFormattingElements.insertMarker();break;case z.CAPTION:case z.COL:case z.COLGROUP:case z.TBODY:case z.TFOOT:case z.THEAD:case z.TR:e.openElements.hasInTableScope(z.TR)&&(e.openElements.clearBackToTableRowContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE_BODY,Ua(e,t));break;default:ja(e,t)}}function Ka(e,t){switch(t.tagID){case z.TR:e.openElements.hasInTableScope(z.TR)&&(e.openElements.clearBackToTableRowContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE_BODY);break;case z.TABLE:e.openElements.hasInTableScope(z.TR)&&(e.openElements.clearBackToTableRowContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE_BODY,Wa(e,t));break;case z.TBODY:case z.TFOOT:case z.THEAD:(e.openElements.hasInTableScope(t.tagID)||e.openElements.hasInTableScope(z.TR))&&(e.openElements.clearBackToTableRowContext(),e.openElements.pop(),e.insertionMode=H.IN_TABLE_BODY,Wa(e,t));break;case z.BODY:case z.CAPTION:case z.COL:case z.COLGROUP:case z.HTML:case z.TD:case z.TH:break;default:Ma(e,t)}}function qa(e,t){let n=t.tagID;La.has(n)?(e.openElements.hasInTableScope(z.TD)||e.openElements.hasInTableScope(z.TH))&&(e._closeTableCell(),Ga(e,t)):U(e,t)}function Ja(e,t){let n=t.tagID;switch(n){case z.TD:case z.TH:e.openElements.hasInTableScope(n)&&(e.openElements.generateImpliedEndTags(),e.openElements.popUntilTagNamePopped(n),e.activeFormattingElements.clearToLastMarker(),e.insertionMode=H.IN_ROW);break;case z.TABLE:case z.TBODY:case z.TFOOT:case z.THEAD:case z.TR:e.openElements.hasInTableScope(n)&&(e._closeTableCell(),Ka(e,t));break;case z.BODY:case z.CAPTION:case z.COL:case z.COLGROUP:case z.HTML:break;default:va(e,t)}}function Ya(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.OPTION:e.openElements.currentTagId===z.OPTION&&e.openElements.pop(),e._insertElement(t,L.HTML);break;case z.OPTGROUP:e.openElements.currentTagId===z.OPTION&&e.openElements.pop(),e.openElements.currentTagId===z.OPTGROUP&&e.openElements.pop(),e._insertElement(t,L.HTML);break;case z.HR:e.openElements.currentTagId===z.OPTION&&e.openElements.pop(),e.openElements.currentTagId===z.OPTGROUP&&e.openElements.pop(),e._appendElement(t,L.HTML),t.ackSelfClosing=!0;break;case z.INPUT:case z.KEYGEN:case z.TEXTAREA:case z.SELECT:e.openElements.hasInSelectScope(z.SELECT)&&(e.openElements.popUntilTagNamePopped(z.SELECT),e._resetInsertionMode(),t.tagID!==z.SELECT&&e._processStartTag(t));break;case z.SCRIPT:case z.TEMPLATE:gi(e,t)}}function Xa(e,t){switch(t.tagID){case z.OPTGROUP:e.openElements.stackTop>0&&e.openElements.currentTagId===z.OPTION&&e.openElements.tagIDs[e.openElements.stackTop-1]===z.OPTGROUP&&e.openElements.pop(),e.openElements.currentTagId===z.OPTGROUP&&e.openElements.pop();break;case z.OPTION:e.openElements.currentTagId===z.OPTION&&e.openElements.pop();break;case z.SELECT:e.openElements.hasInSelectScope(z.SELECT)&&(e.openElements.popUntilTagNamePopped(z.SELECT),e._resetInsertionMode());break;case z.TEMPLATE:vi(e,t)}}function Za(e,t){let n=t.tagID;n===z.CAPTION||n===z.TABLE||n===z.TBODY||n===z.TFOOT||n===z.THEAD||n===z.TR||n===z.TD||n===z.TH?(e.openElements.popUntilTagNamePopped(z.SELECT),e._resetInsertionMode(),e._processStartTag(t)):Ya(e,t)}function Qa(e,t){let n=t.tagID;n===z.CAPTION||n===z.TABLE||n===z.TBODY||n===z.TFOOT||n===z.THEAD||n===z.TR||n===z.TD||n===z.TH?e.openElements.hasInTableScope(n)&&(e.openElements.popUntilTagNamePopped(z.SELECT),e._resetInsertionMode(),e.onEndTag(t)):Xa(e,t)}function $a(e,t){switch(t.tagID){case z.BASE:case z.BASEFONT:case z.BGSOUND:case z.LINK:case z.META:case z.NOFRAMES:case z.SCRIPT:case z.STYLE:case z.TEMPLATE:case z.TITLE:gi(e,t);break;case z.CAPTION:case z.COLGROUP:case z.TBODY:case z.TFOOT:case z.THEAD:e.tmplInsertionModeStack[0]=H.IN_TABLE,e.insertionMode=H.IN_TABLE,ja(e,t);break;case z.COL:e.tmplInsertionModeStack[0]=H.IN_COLUMN_GROUP,e.insertionMode=H.IN_COLUMN_GROUP,Ba(e,t);break;case z.TR:e.tmplInsertionModeStack[0]=H.IN_TABLE_BODY,e.insertionMode=H.IN_TABLE_BODY,Ua(e,t);break;case z.TD:case z.TH:e.tmplInsertionModeStack[0]=H.IN_ROW,e.insertionMode=H.IN_ROW,Ga(e,t);break;default:e.tmplInsertionModeStack[0]=H.IN_BODY,e.insertionMode=H.IN_BODY,U(e,t)}}function eo(e,t){t.tagID===z.TEMPLATE&&vi(e,t)}function to(e,t){e.openElements.tmplCount>0?(e.openElements.popUntilTagNamePopped(z.TEMPLATE),e.activeFormattingElements.clearToLastMarker(),e.tmplInsertionModeStack.shift(),e._resetInsertionMode(),e.onEof(t)):si(e,t)}function no(e,t){t.tagID===z.HTML?U(e,t):io(e,t)}function ro(e,t){if(t.tagID===z.HTML){if(e.fragmentContext||(e.insertionMode=H.AFTER_AFTER_BODY),e.options.sourceCodeLocationInfo&&e.openElements.tagIDs[0]===z.HTML){e._setEndLocation(e.openElements.items[0],t);let n=e.openElements.items[1];n&&!e.treeAdapter.getNodeSourceCodeLocation(n)?.endTag&&e._setEndLocation(n,t)}}else io(e,t)}function io(e,t){e.insertionMode=H.IN_BODY,Ei(e,t)}function ao(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.FRAMESET:e._insertElement(t,L.HTML);break;case z.FRAME:e._appendElement(t,L.HTML),t.ackSelfClosing=!0;break;case z.NOFRAMES:gi(e,t)}}function oo(e,t){t.tagID===z.FRAMESET&&!e.openElements.isRootHtmlElementCurrent()&&(e.openElements.pop(),!e.fragmentContext&&e.openElements.currentTagId!==z.FRAMESET&&(e.insertionMode=H.AFTER_FRAMESET))}function so(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.NOFRAMES:gi(e,t)}}function co(e,t){t.tagID===z.HTML&&(e.insertionMode=H.AFTER_AFTER_FRAMESET)}function lo(e,t){t.tagID===z.HTML?U(e,t):uo(e,t)}function uo(e,t){e.insertionMode=H.IN_BODY,Ei(e,t)}function fo(e,t){switch(t.tagID){case z.HTML:U(e,t);break;case z.NOFRAMES:gi(e,t)}}function po(e,t){t.chars=`�`,e._insertCharacters(t)}function mo(e,t){e._insertCharacters(t),e.framesetOk=!1}function ho(e){for(;e.treeAdapter.getNamespaceURI(e.openElements.current)!==L.HTML&&e.openElements.currentTagId!==void 0&&!e._isIntegrationPoint(e.openElements.currentTagId,e.openElements.current);)e.openElements.pop()}function go(e,t){if(Ir(t))ho(e),e._startTagOutsideForeignContent(t);else{let n=e._getAdjustedCurrentElement(),r=e.treeAdapter.getNamespaceURI(n);r===L.MATHML?Lr(t):r===L.SVG&&(Br(t),Rr(t)),zr(t),t.selfClosing?e._appendElement(t,r):e._insertElement(t,r),t.ackSelfClosing=!0}}function _o(e,t){if(t.tagID===z.P||t.tagID===z.BR)ho(e),e._endTagOutsideForeignContent(t);else for(let n=e.openElements.stackTop;n>0;n--){let r=e.openElements.items[n];if(e.treeAdapter.getNamespaceURI(r)===L.HTML){e._endTagOutsideForeignContent(t);break}let i=e.treeAdapter.getTagName(r);if(i.toLowerCase()===t.tagName){t.tagName=i,e.openElements.shortenToLength(n);break}}}R.AREA,R.BASE,R.BASEFONT,R.BGSOUND,R.BR,R.COL,R.EMBED,R.FRAME,R.HR,R.IMG,R.INPUT,R.KEYGEN,R.LINK,R.META,R.PARAM,R.SOURCE,R.TRACK,R.WBR;function vo(e,t,n){typeof e==`string`&&(n=t,t=e,e=null);let r=Xr.getFragmentParser(e,n);return r.tokenizer.write(t,!0),r.getFragment()}var yo=9,bo=10,xo=12,So=13,Co=32,wo=34,To=39,Eo=47,Do=60,Oo=61,ko=62,Ao=0,jo=1,Mo=2,No=3,Po=4,Fo=5,Io=6,Lo=7,Ro=8,zo=9,Bo=10,Vo=-1;function Ho(e){return e===Co||e===bo||e===yo||e===xo||e===So}function Uo(e){return e>=65&&e<=90||e>=97&&e<=122}function Wo(e,t,n){switch(n.starts=!1,e){case Ao:return t===ko?Vo:t===Eo?zo:Ho(t)?jo:Ao;case jo:case zo:return t===ko?Vo:t===Eo?zo:Ho(t)?jo:(n.starts=!0,Mo);case Mo:return t===ko?Vo:t===Eo?zo:t===Oo?Po:Ho(t)?No:Mo;case No:return t===ko?Vo:t===Eo?zo:t===Oo?Po:Ho(t)?No:(n.starts=!0,Mo);case Po:return t===ko?Vo:t===wo?Fo:t===To?Io:Ho(t)?Po:Lo;case Fo:return t===wo?Ro:Fo;case Io:return t===To?Ro:Io;case Lo:return t===ko?Vo:Ho(t)?jo:Lo;default:return t===ko?Vo:t===Eo?zo:Ho(t)?jo:(n.starts=!0,Mo)}}function Go(e,t){let n=new Int32Array(Bo).fill(-1),r=new Int32Array(Bo).fill(-1),i={starts:!1},a=0,o=0;for(let s=0;s<e.length;s++){let c=e.charCodeAt(s),l=Uo(c)&&s>0&&Ko(e,s);if(a===0&&!l){let t=qo(e,s)-1;if(t<0)break;s=t}else{r.fill(-1),a=0;for(let e=0;e<Bo;e++){let t=n[e]??-1;if(t<0)continue;let s=Wo(e,c,i),l=i.starts?t+1:t;l>o&&(o=l),s!==Vo&&(r[s]??-1)<l&&((r[s]??-1)<0&&a++,r[s]=l)}if(o>t)return o;l&&(r[Ao]??-1)<0&&(a++,r[Ao]=0),[n,r]=[r,n]}}return o}function Ko(e,t){let n=e.charCodeAt(t-1);return n===Do||n===Eo&&t>1&&e.charCodeAt(t-2)===Do}function qo(e,t){for(let n=e.indexOf(`<`,t);n>=0;n=e.indexOf(`<`,n+1)){if(Uo(e.charCodeAt(n+1)))return n+1;if(e.charCodeAt(n+1)===Eo&&Uo(e.charCodeAt(n+2)))return n+2}return-1}function Jo(e){if(Go(e,256)>256)throw RangeError(`HTML has an element with more than 256 attributes`);let t=Yo(e);if(t===null)throw RangeError(`HTML is nested deeper than 100 elements`);return t}function Yo(e){let t=ns(e);if(t===null)return null;let n=us(t);for(let e=0;e<Xo;e++){let e=ns(n);if(e===null)return null;let r=us(e);if(r===n)return t;t=e,n=r}return t}var Xo=8,Zo=class extends Error{};function Qo(e){let t=0;for(let n=e;n!==null&&`tagName`in n&&!(++t>$o);n=n.parentNode);return t}var $o=102,es={..._r,appendChild(e,t){if(`tagName`in t&&Qo(e)>=$o)throw new Zo;_r.appendChild(e,t)},insertBefore(e,t,n){if(`tagName`in t&&Qo(e)>=$o)throw new Zo;_r.insertBefore(e,t,n)}};function ts(e){let t=0,n=e.childNodes.map(e=>[e,1]);for(let e=n.pop();e!==void 0;e=n.pop()){let[r,i]=e;if(`tagName`in r){i>t&&(t=i);for(let e of r.childNodes)n.push([e,i+1])}}return t}function ns(e){let t;try{t=vo(e,{treeAdapter:es})}catch(e){if(e instanceof Zo)return null;throw e}return ts(t)>100?null:rs(t.childNodes)}function rs(e){let t=[];for(let n of e)if(n.nodeName===`#text`)is(t,n.value);else if(`tagName`in n){let e={};for(let t of n.attrs){let n=(t.prefix?`${t.prefix}:${t.name}`:t.name).toLowerCase();Object.hasOwn(e,n)||Object.defineProperty(e,n,{value:t.value,enumerable:!0,writable:!0,configurable:!0})}let r=n.nodeName===`template`?[]:rs(n.childNodes);t.push(D(n.tagName.toLowerCase(),e,r))}return t}function is(e,t){let n=e[e.length-1];n?.type===`text`?e[e.length-1]=Ie(n.value+t):t!==``&&e.push(Ie(t))}var as=new Set([`area`,`base`,`br`,`col`,`embed`,`hr`,`img`,`input`,`link`,`meta`,`source`,`track`,`wbr`]),os=new Set([`script`,`style`,`xmp`,`iframe`,`noembed`,`noframes`,`plaintext`,`noscript`]),ss=new Set([`pre`,`textarea`,`listing`]),cs=new Set([`foreignobject`,`desc`,`title`]),ls=new Set([`mi`,`mo`,`mn`,`ms`,`mtext`]);function us(e){return ds(e,`html`,!1,{ended:!1})}function ds(e,t,n,r){let i=``;for(let a of e){if(r.ended)break;i+=a.type===`text`?n?a.value:vs(a.value):fs(a,t,r)}return i}function fs(e,t,n){let r=e.tag,i=t===`html`&&(r===`svg`||r===`math`)?r:t,a=`<${r}`;for(let[t,n]of Object.entries(e.attrs))a+=n===``?` ${t}`:` ${t}="${ys(n)}"`;if(a+=`>`,i===`html`&&as.has(r))return a;let o=e.children[0];return i===`html`&&ss.has(r)&&o?.type===`text`&&o.value.startsWith(`
`)&&(a+=`
`),a+=ds(e.children,ps(e,i),i===`html`&&os.has(r),n),i===`html`&&r===`plaintext`&&(n.ended=!0),n.ended?a:`${a}</${r}>`}function ps(e,t){if(t===`svg`&&cs.has(e.tag)||t===`math`&&ls.has(e.tag))return`html`;if(t===`math`&&e.tag===`annotation-xml`){let t=(e.attrs.encoding??``).toLowerCase();if(t===`text/html`||t===`application/xhtml+xml`)return`html`}return t}var ms=String.fromCodePoint(160),hs=RegExp(`[&<>${ms}]`,`g`),gs=RegExp(`[&"${ms}]`,`g`),_s={"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,[ms]:`&nbsp;`};function vs(e){return e.replace(hs,e=>_s[e]??e)}function ys(e){return e.replace(gs,e=>_s[e]??e)}function bs(e){return/^[\t\n\f\r ]*$/.test(e)}var xs=new Set([`ltr`,`rtl`,`auto`]);function Ss(e,t,n,r){let i=e=>{throw Error(`Component definition ${n.tag}: toView ${e}`)};(e?.type!==`element`||e.tag!==n.tag)&&i(`must return a <${n.tag}> element`);let o=Object.keys(e.attrs);(o[0]!==`id`||e.attrs.id!==r.id)&&i(`must write id = context.opaque() first`),(o[1]!==`v`||e.attrs.v!==String(n.version))&&i(`must write v="${n.version}" second`);let s=(e,t,n)=>{for(let[a,o]of Object.entries(e.attrs).slice(n)){let n=ws(e.tag,a,o,Cs(t,a),r.urlPolicy);n!==null&&i(n)}};s(e,a(n),2);let c=e=>{let t=n.children.find(t=>t.tag===e.tag);if(t===void 0)i(`writes <${e.tag}>, which is not a declared child`);else if(t.visibility===`private`)i(`keeps the private child <${e.tag}>`);else if(s(e,t.attributes,0),t.content===`text`)e.children.some(e=>e.type===`element`)&&i(`writes elements inside text-only <${e.tag}>`);else{let t=Ts(e.children,r.urlPolicy);t!==null&&i(`${t} inside <${e.tag}>`)}};if(n.content===`flow`){let t=Ts(e.children,r.urlPolicy,{manifest:n,child:c});t!==null&&i(t)}else for(let t of e.children)t.type===`element`?c(t):bs(t.value)||i(`writes text directly inside the element`);let[l]=Es(t,e,n);l!==void 0&&i(`puts private data (${l.what}) into the view`)}function Cs(e,t){return e.find(e=>e.name===t)}function ws(e,t,n,r,i){return/^on/i.test(t)?`writes the event handler ${t} on <${e}>`:t===`style`?Ht(n).removed.length===0?null:`writes a style the format refuses on <${e}>`:b.has(t)?(t===`lang`?he.test(n):xs.has(n))?null:`writes an invalid ${t} on <${e}>`:r===void 0||r.visibility===`private`?`writes the attribute ${t} on <${e}>, which is not public or derived`:r.type===`id`&&!ue(n)?`writes the source id ${n} on <${e}>`:r.type===`url`&&!i(n,{tag:e,attribute:t})?`writes a blocked URL in ${t} on <${e}>`:null}function Ts(e,t,n,r=n!==void 0){for(let i of e){if(i.type===`text`)continue;if(n?.manifest.children.some(e=>e.tag===i.tag)){n.child(i);continue}let e=g.has(i.tag),a=ae.has(i.tag)||i.tag===`figure`||i.tag===`figcaption`;if(!e&&!(r&&a))return`writes <${i.tag}>`;let o=Object.hasOwn(_,i.tag)?_[i.tag]??[]:[];for(let[e,n]of Object.entries(i.attrs)){if(/^on/i.test(e))return`writes the event handler ${e} on <${i.tag}>`;if(b.has(e)){let r=ws(i.tag,e,n,void 0,t);if(r!==null)return r}else if(!o.includes(e))return`writes the attribute ${e} on <${i.tag}>`;else if(e===d[i.tag]&&!t(n,{tag:i.tag,attribute:e}))return`writes a blocked URL in ${e} on <${i.tag}>`}if(i.tag===`img`&&!(Object.hasOwn(i.attrs,`src`)&&Object.hasOwn(i.attrs,`alt`)))return`writes <img> without src or alt`;let s=Ts(i.children,t,n,r&&!e);if(s!==null)return s}return null}function Es(e,t,n){let r=[];for(let e of a(n))e.visibility===`private`&&Object.hasOwn(t.attrs,e.name)&&r.push({kind:`attribute`,what:`@${e.name}`});for(let e of ks(t)){let t=n.children.find(t=>t.tag===e.tag);if(t!==void 0){t.visibility===`private`&&r.push({kind:`child`,what:e.tag});for(let n of t.attributes)n.visibility===`private`&&Object.hasOwn(e.attrs,n.name)&&r.push({kind:`attribute`,what:`${e.tag}@${n.name}`})}}let i=As([t]),o=Ms(t,n),s=As(Os(e,n)),c=Ms(e,n,!0);for(let{what:t,value:a}of Ns(e,n)){let e=o.includes(a)&&!c.includes(a),n=Is(i,a)&&!Is(s,a);(e||n)&&r.push({kind:`value`,what:t,value:a})}return r}var Ds=(e,t,n)=>e.type===`element`&&t.children.some(t=>t.tag===e.tag&&t.visibility===n);function Os(e,t){if(t.content!==`flow`)return e.children.filter(e=>Ds(e,t,`public`));let n=e=>e.flatMap(e=>e.type===`text`?[e]:Ds(e,t,`private`)?[]:[{...e,children:n(e.children)}]);return n(e.children)}function ks(e){let t=[],n=[...e.children].reverse();for(let e=n.pop();e!==void 0;e=n.pop())if(e.type===`element`){t.push(e);for(let t=e.children.length-1;t>=0;t--)n.push(e.children[t])}return t}function As(e){let t=[],n=[...e].reverse();for(let e=n.pop();e!==void 0;e=n.pop())if(e.type===`text`)t.push(e.value);else{e.tag===`img`&&Object.hasOwn(e.attrs,`alt`)&&t.push(e.attrs.alt??``);let r=d[e.tag];r!==void 0&&Object.hasOwn(e.attrs,r)&&t.push(...js(e.attrs[r]??``));for(let t=e.children.length-1;t>=0;t--)n.push(e.children[t])}return t.join(` `)}function js(e){try{let t=decodeURIComponent(e.replace(/\+/g,` `));return t===e?[e]:[e,t]}catch{return[e]}}function Ms(e,t,n=!1){let r=e=>e!==void 0&&(e.type===`string`||e.type===`url`)&&(n?e.visibility===`public`:e.visibility!==`private`),i=[],o=a(t);for(let[t,n]of Object.entries(e.attrs))r(Cs(o,t))&&i.push(n);for(let a of ks(e)){let e=t.children.find(e=>e.tag===a.tag);if(!(e===void 0||n&&e.visibility!==`public`))for(let[t,n]of Object.entries(a.attrs))r(Cs(e.attributes,t))&&i.push(n)}return i}function Ns(e,t){let n=[],r=(e,t)=>{let r=t?.trim()??``;r!==``&&n.push({what:e,value:r})},i=e=>e.visibility===`private`&&e.type===`string`;for(let n of t.attributes)i(n)&&Object.hasOwn(e.attrs,n.name)&&r(`@${n.name}`,e.attrs[n.name]);for(let n of ks(e)){let e=t.children.find(e=>e.tag===n.tag);if(e!==void 0){e.visibility===`private`&&r(n.tag,As(n.children));for(let t of e.attributes)i(t)&&Object.hasOwn(n.attrs,t.name)&&r(`${n.tag}@${t.name}`,n.attrs[t.name])}}return n}var Ps=/^[\p{L}\p{N}]$/u;function Fs(e,t,n){if(t<0||t>=e.length)return!1;let r=t,i=e.charCodeAt(r);if(n&&i>=56320&&i<=57343&&r>0){let t=e.charCodeAt(r-1);t>=55296&&t<=56319&&r--}return Ps.test(String.fromCodePoint(e.codePointAt(r)??0))}function Is(e,t){let n=t.length;if(n===0||n>e.length)return!1;let r=new Int32Array(n);for(let e=1,i=0;e<n;e++){for(;i>0&&t[e]!==t[i];)i=r[i-1]??0;t[e]===t[i]&&i++,r[e]=i}for(let i=0,a=0;i<e.length;i++){for(;a>0&&e[i]!==t[a];)a=r[a-1]??0;if(e[i]===t[a]&&a++,a===n){if(!Fs(e,i-n+1-1,!0)&&!Fs(e,i+1,!1))return!0;a=r[a-1]??0}}return!1}var Ls=new TextEncoder;function Rs(e){return typeof e==`string`?Ls.encode(e):new Uint8Array(e)}function zs(e){let t;return async n=>(t??=crypto.subtle.importKey(`raw`,e,{name:`HMAC`,hash:`SHA-256`},!1,[`sign`]),new Uint8Array(await crypto.subtle.sign(`HMAC`,await t,Ls.encode(n))))}var Bs=String.fromCodePoint(31);function Vs(e,t){return`${e}${Bs}${t}`}function Hs(e){return`page:${e??`#0`}`}function Us(e,t){return t===void 0?`el:${e}`:`el:${e}/${t}`}var Ws=`abcdefghijklmnopqrstuvwxyz234567`;function Gs(e){let t=``,n=0,r=0;for(let i of e)for(n=(n<<8|i)&65535,r+=8;r>=5;)r-=5,t+=Ws[n>>>r&31];return r>0&&(t+=Ws[n<<5-r&31]),t}function Ks(e){return`k${Gs(e.subarray(0,10))}`}function qs(e){let t=new DataView(e.buffer,e.byteOffset+16,16);return[t.getUint32(0),t.getUint32(4),t.getUint32(8),t.getUint32(12)]}function Js(e){let t=2166136261;for(let n of Ls.encode(e))t=Math.imul(t^n,16777619);return t>>>0}function Ys(e){let t=(e[0]??0)|0,n=(e[1]??0)|0,r=(e[2]??0)|0,i=(e[3]??0)|0;return()=>{let e=(t+n|0)+i|0;return i=i+1|0,t=n^n>>>9,n=r+(r<<3)|0,r=r<<21|r>>>11,r=r+e|0,e>>>0}}function Xs(e,t,n,r){let i=Ys([(e[0]??0)^Js(t),e[1]??0,e[2]??0,e[3]??0]);for(let e=0;e<12;e++)i();let a=()=>{let e=Array.from({length:n},(e,t)=>t);for(let t=n-1;t>0;t--){let n=Math.floor(i()*(t+1)/4294967296),r=e[t];e[t]=e[n],e[n]=r}return e};if(r&&n===2)return[1,0];let o=a();for(let e=0;r&&n>2&&Qs(o)&&e<Zs;e++)o=a();return r&&n>2&&Qs(o)&&o.push(o.shift()),o}var Zs=64;function Qs(e){return e.every((e,t)=>e===t)}async function $s(e){let t=new Uint8Array(await crypto.subtle.digest(`SHA-256`,Ls.encode(e))),n=``;for(let e of t)n+=e.toString(16).padStart(2,`0`);return n}var ec=/^-?\d+$/,tc=/^-?(\d+(\.\d+)?|\.\d+)$/;function nc(e){if(!ec.test(e))return null;let t=Number(e);return Number.isSafeInteger(t)?t:null}function rc(e){if(!tc.test(e))return null;let t=Number(e);return Number.isFinite(t)?t:null}function ic(e,t){return t===``||t.toLowerCase()===e}var ac=new Set([...[...ae].filter(e=>e!==`ul`&&e!==`ol`),...[...g].filter(e=>e!==`a`&&e!==`br`&&e!==`img`),ne]),oc=new Set([`ltr`,`rtl`,`auto`]),sc=[`name`,`label`,`for`,`style`],cc=new Set([_e,le,ee,f,oe,ne]),lc=4.5;function uc(e,t){return new Cc(t).run(e)}var dc=()=>({hints:[],explanation:null,feedback:{},where:[]}),fc=e=>e.where.length===0?null:{hints:e.hints,explanation:e.explanation,feedback:e.feedback};function W(e,t){return Object.hasOwn(e,t)?e[t]:void 0}function pc(e,t){let n=W(e.attrs,`id`);return n?`${e.tag}#${n}`:`${e.tag}[${t}]`}function mc(e){return e.some(e=>e.type===`element`||e.value.trim()!==``)}function hc(e){return e.every(e=>e.type===`text`?e.value.trim()===``:e.tag===`br`||(e.tag===`p`||e.tag===`astl-columns`||e.tag===`astl-column`)&&hc(e.children))}function gc(e,t){let n=t?.trim()??``;return{page:e,title:n,titled:n===``?`no`:`yes`}}function _c(e){return/^\d+$/.test(e)&&me.includes(Number(e))}function vc(e,t){return e===`inline`?!t.inLink&&ac.has(t.parent):t.parent===`astl-page`||t.parent===`astl-doc`||t.parent===`astl-column`}function yc(e,t){return t.min!==void 0&&e<t.min||t.max!==void 0&&e>t.max}function bc(e,t){let n=W(e,`lang`),r=W(e,`dir`);return{lang:n??t.lang,dir:r===`ltr`||r===`rtl`?r:n===void 0?t.dir:ge(n)}}var xc={ink:null,ground:null};function Sc(e,t){let n=W(e,`style`);if(n===void 0)return t;let{ink:r,ground:i}=t;for(let[e,t]of Ht(n).declarations)if(e===`color`)t!==`currentcolor`&&(r=mt(t));else if(e===`background-color`&&t!==`transparent`){let e=mt(t);e===null?i=null:e[3]===1?i=e:i!==null&&(i=Gt(e,i))}return{ink:r,ground:i}}var Cc=class{options;found=[];ids=new Set;components=new Map;bySource=new Map;checks=[];order=0;errors=0;componentCount=0;gradedPages=new Set;pageHelp=new Map;explicitPages=!1;inHelp=!1;owners=new Map;namedStyles=new Map;tagStyles=new Map;inlined=0;lowContrast=new Set;page;tracksColours;constructor(e){this.options=e;let t=e.groundColors&&mt(e.groundColors.surface),n=e.groundColors&&mt(e.groundColors.ink);this.tracksColours=t!=null&&n!=null,this.page=this.tracksColours?{ink:n??null,ground:t??null}:xc;for(let{manifest:t}of e.definitions.values())for(let{tag:e}of t.children){let n=this.owners.get(e);this.owners.set(e,n===void 0?t.tag:`${n}, ${t.tag}`)}}run(e){let t={order:0,page:null,element:null,tag:null,path:``};if(e.length>1e6)return this.add(k.SOURCE_TOO_LARGE,{max:de},t),this.result(null);if(Go(e,256)>256)return this.add(k.SOURCE_TOO_COMPLEX,{max:256},t),this.result(null);let n=Yo(e);if(n===null)return this.add(k.SOURCE_TOO_DEEP,{max:100},t),this.result(null);let r=n.filter(e=>e.type===`element`||!bs(e.value)),i=r[0];if(r.length!==1||!O(i,`astl-doc`))return this.add(k.DOC_ROOT_INVALID,{},t),this.result(null);let a={order:this.order++,page:null,element:null,tag:null,path:_e},o=W(i.attrs,`format`);if(o!==void 0&&!_c(o))return this.add(k.DOC_FORMAT_UNSUPPORTED,{format:o},a),this.result(null);let s=this.readRules(i),c={},l={...a,tag:_e};for(let[e,t]of Object.entries(i.attrs))e!==`style`&&e!==`class`&&(m.includes(e)?e===`lang`?he.test(t)?c.lang=t:this.add(k.DOC_LANG_INVALID,{lang:t},a):e===`dir`?t===`ltr`||t===`rtl`?c.dir=t:this.invalid(_e,e,t,`enum`,[`ltr`,`rtl`],l):e===`kind`?y.includes(t)?c.kind=t:this.invalid(_e,e,t,`enum`,y,l):(c[e]=t,e===`style-template`&&this.styleTemplate(t,_e,`document`,l)):this.add(k.ATTRIBUTE_REMOVED,{tag:_e,attribute:e},l,`warning`));this.inline(c,i.attrs,_e,l,this.page),W(i.attrs,`lang`)===void 0&&this.add(k.DOC_LANG_MISSING,{},a);let u=c.lang??`und`,d=c.dir===`ltr`||c.dir===`rtl`?c.dir:ge(u),f=c.kind??`exercise`,p=s.some(e=>O(e,le)),h=s.some(e=>e.type===`element`?e.tag!==le:!bs(e.value));p&&h&&this.add(k.DOC_MIXED_PAGES,{},a),this.explicitPages=p;let g={parent:_e,inLink:!1,mode:`flow`,host:null,help:null,page:null,pageIndex:0,pageName:gc(0,void 0),lang:u,dir:d,...this.coloursBelow(c,this.page)},_={...i,children:s},v=[],ee=new Map,te,ne={},b=g;p||(this.inline(ne,{},le,{...l,tag:le},g),b={...g,...this.coloursBelow(ne,g)}),p?te=this.visitNodes(_,g,_e,(e,t)=>{if(e.tag!==`astl-page`)return null;let n=v.length,r=this.visitPage(e,n,t,g),i=this.pageHelpOf(n);return v.push({sourceId:W(e.attrs,`id`)??null,label:W(e.attrs,`label`)??null,help:i}),ee.set(r,n),[r]}):(te=this.visitNodes(_,b,_e),v.push({sourceId:null,label:null,help:this.pageHelpOf(0)})),!p&&!mc(te)?this.add(k.DOC_EMPTY,{},a):this.componentCount===0&&this.add(k.NO_COMPONENTS,{},a,`warning`);for(let e of this.checks)e();return this.result({root:D(_e,c,te),lang:u,dir:d,kind:f,explicitPages:p,pages:v,pageStyle:W(ne,`style`)??null,pageNodes:ee,components:this.components})}result(e){let t=[...this.found].sort((e,t)=>e.order-t.order).map(e=>e.issue);return{ok:this.errors===0,issues:t,doc:e}}add(e,t,n,r=`error`,i=Be){r===`error`&&this.errors++;let a={page:n.page,element:n.element,tag:n.tag,path:n.path};this.found.push({order:n.order,issue:{code:e,severity:r,namespace:i,params:t,at:a}})}where(e,t,n){let r=e.host?.id??e.help?.element??null;return{order:t.order,page:e.page,element:r,tag:n,path:t.path}}visitNodes(e,t,n,r){let i=[],a=new Map;for(let o of e.children){let e=this.order++;if(o.type===`text`){is(i,o.value);continue}let s=(a.get(o.tag)??0)+1;a.set(o.tag,s);let c={path:`${n} > ${pc(o,s)}`,order:e,index:s};for(let e of r?.(o,c)??this.visitElement(o,t,c))e.type===`text`?is(i,e.value):i.push(e)}return i}readRules(e){let t=0,n=0;for(let[r,i]of e.children.entries()){if(i.type===`text`){if(bs(i.value))continue;break}if(i.tag!==`astl-style`)break;t++,n=r+1;let e=`${_e} > ${v}[${t}]`,a={order:this.order++,page:null,element:null,tag:v,path:e};t<=100?this.readRule(i,a):t===101&&this.add(k.STYLE_RULES_TOO_MANY,{max:100},a)}return e.children.slice(n)}readRule(e,t){for(let n of Object.keys(e.attrs))sc.includes(n)||this.add(k.ATTRIBUTE_REMOVED,{tag:v,attribute:n},t,`warning`);if(mc(e.children)){let n=e.children.find(e=>e.type===`element`),r=n===void 0?`text`:n.tag;this.add(k.CHILD_UNEXPECTED,{tag:v,child:r},t)}let n=this.cleaned(W(e.attrs,`style`)??``,v,t),r=W(e.attrs,`name`),i=W(e.attrs,`for`);r!==void 0&&i===void 0?(tt(r)&&!this.namedStyles.has(r)?this.namedStyles.set(r,n):this.add(k.STYLE_NAME_INVALID,{name:r},t),(W(e.attrs,`label`)??``).trim()===``&&this.add(k.ATTRIBUTE_REQUIRED,{tag:v,attribute:`label`},t)):i!==void 0&&r===void 0?this.isRuleTarget(i)&&!this.tagStyles.has(i)?this.tagStyles.set(i,n):this.add(k.STYLE_NAME_INVALID,{name:i},t):this.add(k.STYLE_NAME_INVALID,{name:r??``},t)}isRuleTarget(e){return ae.has(e)||g.has(e)||cc.has(e)||this.options.definitions.has(e)||this.owners.has(e)}cleaned(e,t,n){let{declarations:r,removed:i}=Ht(e);if(e.length>2e3)this.add(k.STYLE_TOO_LONG,{tag:t,max:Ze},n,`warning`);else for(let e of i)this.add(k.STYLE_REMOVED,{tag:t,property:e},n,`warning`);return r}inline(e,t,n,r,i){if(this.inHelp){for(let e of[`style`,ie])W(t,e)!==void 0&&this.add(k.ATTRIBUTE_REMOVED,{tag:n,attribute:e},r,`warning`);return}let a=W(t,`style`),o=W(t,ie),s=this.tagStyles.get(n);if(a===void 0&&o===void 0&&s===void 0)return;let c=s===void 0?[]:[s];for(let e of o?.split(/\s+/)??[]){if(e===``)continue;let t=this.namedStyles.get(e);t===void 0?this.add(k.STYLE_UNKNOWN,{tag:n,class:e},r,`warning`):c.push(t)}a!==void 0&&c.push(this.cleaned(a,n,r));let l=zt(...c);if(l.length===0)return;let u=Bt(l),d=this.inlined;this.inlined+=u.length,this.inlined>1e6?d<=1e6&&this.add(k.STYLE_TOO_LARGE,{max:Qe},r):(e.style=u,this.checkContrast(l,e,n,r,i))}checkContrast(e,t,n,r,i){if(n===`img`||!e.some(([e])=>e===`color`||e===`background-color`))return;let{ink:a,ground:o}=Sc(t,i);if(a===null||o===null)return;let s=Gt(a,o),c=Kt(s,o);if(c>=lc)return;let l=`${s.map(Math.round).join()}/${o.map(Math.round).join()}`;if(this.lowContrast.has(l))return;this.lowContrast.add(l);let u={tag:n,ratio:Math.round(c*100)/100,min:lc};this.add(k.STYLE_LOW_CONTRAST,u,r,`warning`)}coloursBelow(e,t){return this.tracksColours?Sc(e,t):xc}below(e,t){return{...bc(e,t),...this.coloursBelow(e,t)}}visitElement(e,t,n){let r=e.tag,i=this.where(t,n,r);if(r===`astl-doc`)return this.add(k.PLACEMENT_INVALID,{tag:r},i),[];if(r===`astl-page`)return this.add(k.PAGE_NESTED,t.pageName,i),this.visitNodes(e,t,n.path);if(ve.has(r)){let a=t.host,o=a!==null&&a.manifest.content===`flow`&&t.parent===a.manifest.tag,s=a===null&&t.help===null&&(t.parent===`astl-page`||t.parent===`astl-doc`&&!this.explicitPages);return o?this.visitHelp(e,t,n,i,a.help,a):s?this.visitHelp(e,t,n,i,this.pageHelpParts(t.pageIndex),null):this.add(k.PLACEMENT_INVALID,{tag:r},i),[]}let a=this.options.definitions.get(r);if(a!==void 0){let o=t.host?.manifest.tag??t.help?.tag;return o===void 0?[this.visitComponent(e,a,t,n)]:(this.add(k.COMPONENT_NESTED,{tag:r,parent:o},i),[])}if(te.has(r))return this.add(k.ELEMENT_REMOVED,{tag:r},i,`warning`),[];if(ae.has(r)||g.has(r))return t.mode===`text`||t.mode===`inline`&&ae.has(r)?(this.add(k.ELEMENT_REMOVED,{tag:r},i,`warning`),this.visitNodes(e,t,n.path)):[this.visitRichText(e,t,n,i)];if(r===`figure`&&t.mode===`flow`)return[this.visitFigure(e,t,n,i)];if(r.includes(`-`)){let a=t.host,o=a?.manifest.children.find(e=>e.tag===r);if(a&&o?.place===`lead`&&a.manifest.content===`flow`)return this.add(k.PLACEMENT_INVALID,{tag:r},i),[];if(a&&o&&a.manifest.content===`flow`&&t.mode===`flow`){(t.inLink||!ac.has(t.parent))&&this.add(k.PLACEMENT_INVALID,{tag:r},i);let s=this.visitDeclaredChild(e,o,t,n,i,a.localIds);return a.places.set(s,i),a.children.push(s),[s]}if(r===`astl-style`)return this.add(k.PLACEMENT_INVALID,{tag:r},i),[];if(r===`astl-columns`)return[this.visitColumns(e,t,n,i)];if(r===`astl-column`&&!(a&&o))return this.add(k.COLUMNS_INVALID,{tag:r},i),this.visitNodes(e,t,n.path);let s=this.owners.get(r);return a&&o?this.add(k.CHILD_UNEXPECTED,{tag:a.manifest.tag,child:r},i):s===void 0?this.add(k.ELEMENT_UNKNOWN,{tag:r},i):this.add(k.CHILD_OUTSIDE,{child:r,parents:s},i),[]}return this.add(k.ELEMENT_REMOVED,{tag:r},i,`warning`),this.visitNodes(e,t,n.path)}visitRichText(e,t,n,r){let i=this.richAttributes(e,r,t),a={...t,...this.below(i,t),parent:e.tag,inLink:t.inLink||e.tag===`a`};return D(e.tag,i,this.visitNodes(e,a,n.path))}visitColumns(e,t,n,r){let i=this.richAttributes(e,r,t),a={...t,...this.below(i,t),parent:ee},o=0,s=!1,c=this.visitNodes(e,a,n.path,(e,n)=>{if(e.tag!==`astl-column`)return s=!0,this.visitElement(e,t,n);o++;let r=this.richAttributes(e,this.where(a,n,f),a),i={...a,...this.below(r,a),parent:f};return[D(f,r,this.visitNodes(e,i,n.path))]});return c.some(e=>e.type===`text`&&!bs(e.value))&&(s=!0),(t.host!==null||t.parent!==`astl-page`&&t.parent!==`astl-doc`||s||o<2||o>4)&&this.add(k.COLUMNS_INVALID,{tag:ee},r),D(ee,i,c.filter(e=>e.type===`element`))}richAttributes(e,t,n){let r={},i=Object.hasOwn(_,e.tag)?_[e.tag]??[]:[],a=e.tag===`img`;for(let[n,o]of Object.entries(e.attrs))if(n!==`style`&&n!==`class`){if(b.has(n))this.globalAttribute(n,o,e.tag,t)&&(r[n]=o);else if(!i.includes(n))this.add(k.ATTRIBUTE_REMOVED,{tag:e.tag,attribute:n},t,`warning`);else if(n===d[e.tag]){if(a&&o.trim()===``)continue;this.allowsUrl(o,e.tag,n,t,a)&&(r[n]=o)}else n===`start`&&nc(o)===null||(n===`width`||n===`height`)&&!((nc(o)??0)>0)?this.invalid(e.tag,n,o,`integer`,[],t):r[n]=o}return this.inline(r,e.attrs,e.tag,t,n),a&&((W(e.attrs,`src`)??``).trim()===``&&this.add(k.ATTRIBUTE_REQUIRED,{tag:e.tag,attribute:`src`},t),W(e.attrs,`alt`)===void 0&&this.add(k.IMG_ALT_MISSING,{},t)),r}visitFigure(e,t,n,r){t.parent!==`astl-page`&&t.parent!==`astl-doc`&&t.parent!==`astl-column`&&t.parent!==t.host?.manifest.tag&&!ve.has(t.parent)&&this.add(k.PLACEMENT_INVALID,{tag:e.tag},r);let i=this.richAttributes(e,r,t),a={...t,...this.below(i,t),parent:oe},o=0,s=0,c=!1,l=this.visitNodes(e,a,n.path,(e,t)=>{if(e.tag===`img`)o++;else if(e.tag===`figcaption`){s++;let n=this.richAttributes(e,this.where(a,t,e.tag),a),r={...a,...this.below(n,a),parent:ne,mode:`inline`};return[D(ne,n,this.visitNodes(e,r,t.path))]}else c=!0;return null});return l.some(e=>e.type===`text`&&!bs(e.value))&&(c=!0),(o!==1||s>1||c)&&this.add(k.FIGURE_INVALID,{},r),D(oe,i,l)}visitPage(e,t,n,r){let i=W(e.attrs,`id`),a={order:n.order,page:i??null,element:null,tag:le,path:n.path},o={};for(let[t,n]of Object.entries(e.attrs))t!==`style`&&t!==`class`&&(re.includes(t)?b.has(t)?this.globalAttribute(t,n,`astl-page`,a)&&(o[t]=n):(o[t]=n,t===`id`&&this.sourceId(n,le,a)):this.add(k.ATTRIBUTE_REMOVED,{tag:le,attribute:t},a,`warning`));this.inline(o,e.attrs,le,a,r),i===void 0&&this.add(k.ID_MISSING,{tag:le},a);let s={...r,...this.below(o,r),parent:le,page:i??null,pageIndex:t,pageName:gc(t+1,W(e.attrs,`label`))},c=this.visitNodes(e,s,n.path);return hc(c)&&this.add(k.PAGE_EMPTY,s.pageName,a,`warning`),D(le,o,c)}visitComponent(e,t,n,r){let i=t.manifest,o=i.tag,s=this.errors,c=W(e.attrs,`id`),l={order:r.order,page:n.page,element:c??null,tag:o,path:r.path};this.componentCount++,i.graded&&this.gradedPages.add(n.pageIndex),vc(i.display,n)||this.add(k.PLACEMENT_INVALID,{tag:o},l);let u=this.upgrade(e,t,l),d=a(i),f={};for(let[e,t]of Object.entries(u.attrs)){if(e===`style`||e===`class`)continue;if(b.has(e)){this.globalAttribute(e,t,o,l)&&(f[e]=t);continue}let n=d.find(t=>t.name===e);if(n===void 0||n.visibility===`derived`)this.add(k.ATTRIBUTE_REMOVED,{tag:o,attribute:e},l,`warning`);else if(n.type===`url`)this.allowsUrl(t,o,e,l)&&(f[e]=t);else if(f[e]=t,e===`id`)this.sourceId(t,o,l);else if(e===`scoring`&&i.scoring!==null){let e=i.scoring.modes;if(!Object.hasOwn(e,t)){let n=Object.keys(e).join(`, `);this.add(k.SCORING_MODE_INVALID,{tag:o,mode:t,modes:n},l)}}else if(e===`points`&&i.scoring!==null){let e=rc(t);(e===null||yc(e,n))&&this.add(k.POINTS_INVALID,{value:t},l)}else e===`style-template`?this.styleTemplate(t,o,`component`,l):this.checkValue(n,t,o,l)}this.inline(f,u.attrs,o,l,n),this.checkRequired(d,f,o,l);let p=bc(f,n),m=new Map,h=new Set,g={manifest:i,id:c??null,children:[],places:m,localIds:h,help:dc()},_={...n,...this.below(f,n),parent:o,host:g},v;if(i.content===`flow`)v=this.visitNodes(u,{..._,mode:`flow`},r.path,(e,t)=>this.visitLeadChild(u,e,i,_,t));else{let e=this.visitComponentChildren(u,i,_,r,l,m,h);g.children.push(...e),v=e}for(let e of i.children){let t=g.children.filter(t=>t.tag===e.tag).length;if(t<e.min||e.max!==null&&t>e.max){let n={tag:o,child:e.tag,min:e.min,max:e.max??-1,count:t};this.add(k.CHILD_COUNT,n,l)}}let ee=D(o,f,v);if(this.errors===s){let e=n.pageIndex;this.checks.push(()=>this.runDefinition(t,ee,p.lang,l,m,e))}if(c!==void 0){let e={definition:t,element:ee,sourceId:c,page:n.pageIndex,...p,localIds:[...h],help:fc(g.help)};this.components.set(ee,e),this.bySource.has(c)||this.bySource.set(c,e)}return ee}upgrade(e,t,n){let r=t.manifest,i=W(e.attrs,`v`),a=i===void 0?null:nc(i);if(a===null||a<1||a===r.version)return e;if(a>r.version)return this.add(k.VERSION_UNSUPPORTED,{tag:r.tag,version:a},n),e;let o=e;for(let i=a;i<r.version;i++){let s=t.migrations?.[i];if(s===void 0)return this.add(k.VERSION_UNSUPPORTED,{tag:r.tag,version:a},n),e;o=s(o)}return{...o,attrs:{...o.attrs,v:String(r.version)}}}visitLeadChild(e,t,n,r,i){let a=n.children.find(e=>e.tag===t.tag),o=r.host;if(a?.place!==`lead`||o===null)return null;let s=this.where(r,i,t.tag),c=e.children.indexOf(t);if(!e.children.slice(0,c).every(e=>e.type===`text`?bs(e.value):n.children.some(t=>t.tag===e.tag&&t.place===`lead`)))return this.add(k.PLACEMENT_INVALID,{tag:t.tag},s),[];let l=this.visitDeclaredChild(t,a,r,i,s,o.localIds);return o.places.set(l,s),o.children.push(l),[l]}visitComponentChildren(e,t,n,r,i,a,o){let s=t.tag,c=[],l=new Map;for(let u of e.children){let e=this.order++;if(u.type===`text`){bs(u.value)||this.add(k.CHILD_UNEXPECTED,{tag:s,child:`text`},{...i,order:e});continue}let d=(l.get(u.tag)??0)+1;l.set(u.tag,d);let f={path:`${r.path} > ${pc(u,d)}`,order:e,index:d},p=this.where(n,f,u.tag),m=t.children.find(e=>e.tag===u.tag);if(m!==void 0){let e=this.visitDeclaredChild(u,m,n,f,p,o);a.set(e,p),c.push(e)}else ve.has(u.tag)&&n.host!==null?this.visitHelp(u,n,f,p,n.host.help,n.host):te.has(u.tag)?this.add(k.ELEMENT_REMOVED,{tag:u.tag},p,`warning`):this.options.definitions.has(u.tag)?this.add(k.COMPONENT_NESTED,{tag:u.tag,parent:s},p):u.tag===`astl-columns`||u.tag===`astl-column`?this.add(k.COLUMNS_INVALID,{tag:u.tag},p):u.tag===`astl-style`?this.add(k.PLACEMENT_INVALID,{tag:u.tag},p):u.tag.includes(`-`)&&u.tag!==`astl-doc`&&u.tag!==`astl-page`?this.owners.has(u.tag)?this.add(k.CHILD_UNEXPECTED,{tag:s,child:u.tag},p):this.add(k.ELEMENT_UNKNOWN,{tag:u.tag},p):this.add(k.CHILD_UNEXPECTED,{tag:s,child:u.tag},p)}return c}visitDeclaredChild(e,t,n,r,i,a){let o={};for(let[n,r]of Object.entries(e.attrs)){if(n===`style`||n===`class`)continue;if(b.has(n)){this.globalAttribute(n,r,e.tag,i)&&(o[n]=r);continue}let s=t.attributes.find(e=>e.name===n);s===void 0||s.visibility===`derived`?this.add(k.ATTRIBUTE_REMOVED,{tag:e.tag,attribute:n},i,`warning`):s.type===`url`?this.allowsUrl(r,e.tag,n,i)&&(o[n]=r):(o[n]=r,s.type===`id`?fe(r)?a.has(r)?this.add(k.ID_DUPLICATE,{id:r},i):a.add(r):this.add(k.ID_INVALID,{id:r,tag:e.tag},i):this.checkValue(s,r,e.tag,i))}this.inline(o,e.attrs,e.tag,i,n),this.checkRequired(t.attributes,o,e.tag,i);let s={...n,...this.below(o,n),parent:e.tag,mode:t.content};return D(e.tag,o,this.visitNodes(e,s,r.path))}pageHelpParts(e){let t=this.pageHelp.get(e);if(t!==void 0)return t;let n=dc();return this.pageHelp.set(e,n),n}pageHelpOf(e){let t=this.pageHelp.get(e);if(t===void 0)return null;if(this.gradedPages.has(e))return fc(t);for(let{tag:e,at:n}of t.where)this.add(k.HELP_UNGRADED,{tag:e},n,`warning`);return null}visitHelp(e,t,n,r,i,a){let o=e.tag,s=0,c=null,l=!0;for(let[t,n]of Object.entries(e.attrs))if(o===`astl-hint`&&t===`cost`){let e=rc(n);e!==null&&e>=0&&e<=1?s=an(e):(this.add(k.HINT_COST_INVALID,{value:n},r),l=!1)}else if(o===`astl-feedback`&&t===`when`){let e=be.find(e=>e===n);e===void 0?(this.add(k.FEEDBACK_WHEN_INVALID,{value:n},r),l=!1):c=e}else this.add(k.ATTRIBUTE_REMOVED,{tag:o,attribute:t},r,`warning`);o===`astl-feedback`&&W(e.attrs,`when`)===void 0&&(this.add(k.ATTRIBUTE_REQUIRED,{tag:o,attribute:`when`},r),l=!1);let u={...t,parent:o,inLink:!1,mode:a?.manifest.display===`inline`?`inline`:`flow`,host:null,help:{tag:o,element:a?.id??null}};this.inHelp=!0;let d;try{d=this.visitNodes(e,u,n.path)}finally{this.inHelp=!1}if(a!==null&&!a.manifest.graded)this.add(k.HELP_UNGRADED,{tag:o},r,`warning`);else if(hc(d))this.add(k.HELP_EMPTY,{tag:o},r,`warning`);else if(l){if(o===`astl-explanation`){if(i.explanation!==null){this.add(k.EXPLANATION_DUPLICATE,{},r);return}i.explanation=d}else if(o===`astl-feedback`&&c!==null){if(Object.hasOwn(i.feedback,c)){this.add(k.FEEDBACK_DUPLICATE,{when:c},r);return}i.feedback[c]=d}else i.hints.push({content:d,cost:s});i.where.push({tag:o,at:r})}}runDefinition(e,t,n,r,i,a){let o=e.manifest;e.validate(t,{lang:n,profile:this.options.profile,find:e=>{let t=this.bySource.get(e);return t?.page===a?t.element:void 0},report:(e,t={},n={})=>{if(!o.issues.includes(e))throw Error(`Component definition ${o.tag}: issue ${e} is not listed in its manifest`);let a=n.child,s=a===void 0?r:i.get(a)??{...r,tag:a.tag};this.add(e,t,s,n.severity??`error`,o.messages)}})}sourceId(e,t,n){fe(e)?this.ids.has(e)?this.add(k.ID_DUPLICATE,{id:e},n):this.ids.add(e):this.add(k.ID_INVALID,{id:e,tag:t},n)}allowsUrl(e,t,n,r,i=!1){if(this.options.urlPolicy(e,{tag:t,attribute:n}))return!0;let a={url:e,tag:t};return i?this.add(k.URL_BLOCKED,a,r):this.add(k.URL_BLOCKED,a,r,`warning`),!1}globalAttribute(e,t,n,r){let i=e===`lang`?he.test(t):oc.has(t);return!i&&e===`lang`?this.invalid(n,e,t,`string`,[],r):i||this.invalid(n,e,t,`enum`,[...oc],r),i}invalid(e,t,n,r,i,a){let o={tag:e,attribute:t,value:n,type:r,values:i.join(`, `)};this.add(k.ATTRIBUTE_INVALID,o,a)}styleTemplate(e,t,n,r){let i=this.options.styleTemplates?.get(e);(i?.scopes.includes(n)!==!0||n!==`document`&&i.components!==void 0&&!i.components.includes(t))&&this.add(k.STYLE_TEMPLATE_UNKNOWN,{name:e,tag:t},r,`warning`)}checkValue(e,t,n,r){let i;switch(e.type){case`string`:i=!0;break;case`boolean`:i=ic(e.name,t);break;case`integer`:case`number`:{let n=e.type===`integer`?nc(t):rc(t);i=n!==null&&!yc(n,e);break}case`enum`:i=(e.values??[]).includes(t);break;case`id`:fe(t)||this.add(k.ID_INVALID,{id:t,tag:n},r);return;case`url`:return}i||this.invalid(n,e.name,t,e.type,e.type===`enum`?e.values??[]:[],r)}checkRequired(e,t,n,r){for(let i of e)i.required&&i.visibility!==`derived`&&!Object.hasOwn(t,i.name)&&(i.name===`id`?this.add(k.ID_MISSING,{tag:n},r):this.add(k.ATTRIBUTE_REQUIRED,{tag:n,attribute:i.name},r))}};function wc(e,t){return Error(`Component definition ${e.tag}: ${t}`)}function Tc(e,t){return Object.hasOwn(e,t)?e[t]:void 0}function Ec(e){let t=e.definition.localIds?.(e.element)??[],n=[...e.localIds,...t];if(new Set(n).size!==n.length)throw wc(e.definition.manifest,`localIds() returned an id twice or a child id`);return n}async function Dc(t,n){let r=new Map([...t.components.values()].map(e=>[e,Ec(e)])),i=e=>r.get(e)??[],a=t.pages.map(e=>Hs(e.sourceId));for(let e of t.components.values()){a.push(Us(e.sourceId));for(let t of i(e))a.push(Us(e.sourceId,t))}let o=await Promise.all(a.map(e=>n.hmac(Vs(n.salt,e)))),s=new Map,c=new Map,l=new Set;a.forEach((e,t)=>{let n=o[t],r=Ks(n);if(l.has(r))throw Error(`Opaque id collision for ${e}`);l.add(r),s.set(e,n),c.set(e,r)});let u=e=>c.get(e),d=t.pages.map(e=>u(Hs(e.sourceId))),f=new Map([...t.components.values()].map(e=>[e.sourceId,e])),p=new Map;for(let e of t.components.values())p.set(e,jc(e,u,s,n.profile,f,i));let m=e=>p.get(e),h={},g=(e,t)=>t===null?{}:(h[e]=Ac(t),Jt({hints:t.hints.map(e=>e.cost),explanation:t.explanation!==null,feedback:be.filter(e=>Object.hasOwn(t.feedback,e))})),_=e=>{if(e.type===`text`)return e;let r=t.components.get(e);if(r===void 0)return D(e.tag,e.attrs,e.children.map(_));let i=m(r),a=r.definition.toView(r.element,i);return Ss(a,r.element,r.definition.manifest,{id:i.opaque(),urlPolicy:n.urlPolicy}),r.help===null?a:{...a,attrs:{...a.attrs,...g(i.opaque(),r.help)}}},v=(e,n)=>{let r=d[n],i={id:r};for(let t of re){let n=Tc(e.attrs,t);t!==`id`&&n!==void 0&&(i[t]=n)}let a=e.children.map(_);return D(le,{...i,...g(r,t.pages[n]?.help??null)},a)},ee=t.explicitPages?t.root.children.map(e=>{let n=e.type===`element`?t.pageNodes.get(e):void 0;return n===void 0||e.type!==`element`?_(e):v(e,n)}):[v(D(le,t.pageStyle===null?{}:{style:t.pageStyle},t.root.children),0)],y={format:`1`,lang:t.lang,dir:t.dir},te=Tc(t.root.attrs,`style`);te!==void 0&&(y.style=te);let ne=Tc(t.root.attrs,e);ne!==void 0&&(y[e]=ne),t.kind!==`exercise`&&(y.kind=t.kind);let b=D(_e,y,ee),ie={},ae=[],oe=[];for(let e of t.components.values()){let t=e.definition.manifest;if(t.slotKinds.length===0)continue;let r=m(e),a=d[e.page],o=r.opaque(),s=new Set([o,...i(e).map(e=>r.opaque(e))]),c=e.definition.slots(e.element,r);if(c.length===0&&t.graded)throw wc(t,`slots() returned no slots for a graded element`);let l=[];for(let e of c){let r=n.slotKinds.get(e.kind);if(r===void 0||!t.slotKinds.includes(e.kind))throw wc(t,`slot kind "${e.kind}" is not registered or not in its manifest`);if(!r.isKey(e.key))throw wc(t,`slot ${e.id} has an invalid ${e.kind} key`);if(!s.has(e.id)||Object.hasOwn(ie,e.id))throw wc(t,`slot id ${e.id} must be a fresh id from context.opaque()`);ie[e.id]={kind:e.kind,group:o,page:a,key:e.key},l.push(e.id)}if(!t.graded||t.scoring===null){oe.push(...l);continue}let u=Tc(e.element.attrs,`scoring`)??t.scoring.default,f=t.scoring.modes[u];if(f===void 0)throw wc(t,`unknown scoring mode ${u}`);let p=rc(Tc(e.element.attrs,`points`)??`1`)??1,h=e.definition.groups?.(e.element,r)??null;if(h===null){ae.push({id:o,rule:f,points:p,slots:l,page:a});continue}let g=new Set(l),_=new Set,v=new Set;for(let e of h){if(e.id===o||g.has(e.id)||!s.has(e.id)||v.has(e.id))throw wc(t,`group id ${e.id} must be a fresh id from context.opaque(localId)`);if(e.slots.length===0||e.slots.some(e=>!g.has(e))||new Set(e.slots).size<e.slots.length)throw wc(t,`group ${e.id} must hold some of the element's slots, each once`);v.add(e.id);for(let t of e.slots)_.add(t);ae.push({id:e.id,rule:f,points:p,slots:[...e.slots],page:a})}if(h.length===0||_.size<g.size)throw wc(t,`groups() must hold every slot of the element`)}let se=us(Jo(us([b]))),ce=await $s(se),ue={format:1,lang:t.lang,viewHash:ce,pages:d,slots:ie,groups:ae,...Object.keys(h).length===0?{}:{help:h}};return{view:se,viewHash:ce,key:ue,metadata:Fc(t,b,d,ue,oe)}}var Oc=e=>O(e)&&(ae.has(e.tag)||e.tag===`figure`),kc=e=>us(Jo(us(e.some(Oc)?e.filter(e=>O(e)||e.value.trim()!==``):e)));function Ac(e){let t={};for(let n of be){let r=e.feedback[n];r!==void 0&&(t[n]=kc(r))}return{hints:e.hints.map(e=>({html:kc(e.content),cost:e.cost})),explanation:e.explanation===null?null:kc(e.explanation),feedback:t}}function jc(e,t,n,r,i,a){let o=Us(e.sourceId),s=qs(n.get(o)),c=new Set(a(e));return{lang:e.lang,dir:e.dir,profile:r,opaque(n){if(n===void 0)return t(o);if(!c.has(n))throw wc(e.definition.manifest,`"${n}" is not a local id of ${e.sourceId}`);return t(Us(e.sourceId,n))},opaqueOf(n,r){let o=i.get(n);if(o===void 0||r!==void 0&&!a(o).includes(r)){let t=r===void 0?`component "${n}"`:`local id "${r}" of "${n}"`;throw wc(e.definition.manifest,`there is no ${t}`)}return t(Us(n,r))},permute(e,t={}){return Xs(s,t.salt??``,e.length,t.avoidOriginal??!1).map(t=>e[t])}}}var Mc=new Set([`strong`,`em`,`b`,`i`,`u`,`s`,`sub`,`sup`,`code`,`mark`,`span`,`a`]);function Nc(e){let t=[],n=e=>{if(e.type===`text`){t.push(e.value);return}let r=!Mc.has(e.tag);r&&t.push(` `);for(let t of e.children)n(t);r&&t.push(` `)};return n(e),t.join(``).split(/\s+/u).filter(e=>/[\p{L}\p{N}]/u.test(e)).length}function Pc(e){let t=new Map;for(let[n,r]of e)t.set(n,(t.get(n)??0)+r);let n={};for(let e of[...t.keys()].sort())n[e]=an(t.get(e)??0);return n}function Fc(e,t,n,r,i){let{groups:a,viewHash:o}=r,s=Object.values(r.slots),c=e=>an(e.reduce((e,t)=>e+Je(t.rule,t.points,t.slots.length),0)),l=e.pages.map((e,t)=>({id:n[t],label:e.label,slots:s.filter(e=>e.page===n[t]).length,maxScore:c(a.filter(e=>e.page===n[t]))})),u=[...e.components.values()],d=[];for(let e of u){let t=e.definition.metadata?.(e.element)??{};for(let[n,r]of Object.entries(t))Number.isFinite(r)&&d.push([`${e.definition.manifest.tag}.${n}`,r])}return{format:1,lang:e.lang,dir:e.dir,...e.kind===`exercise`?{}:{kind:e.kind},viewHash:o,pages:l,elements:Pc(u.map(e=>[e.definition.manifest.tag,1])),slots:s.length,open:i,groups:a.length,maxScore:c(a),words:Nc(t),extra:Pc(d)}}function Ic(e){if(!(ze(e)&&e.pages.every(e=>typeof e==`string`)&&e.groups.every(e=>typeof e==`object`&&!!e&&typeof e.id==`string`&&typeof e.page==`string`&&qe.includes(e.rule)&&typeof e.points==`number`&&Number.isFinite(e.points)&&e.points>=0&&Array.isArray(e.slots)&&e.slots.every(e=>typeof e==`string`))))throw TypeError(`Invalid answer key`)}function Lc(e,t,n){let r=Object.hasOwn(e.slots,t)?e.slots[t]:void 0;if(r===void 0)throw TypeError(`Invalid answer key: unknown slot ${t}`);let i=n.get(r.kind);if(i===void 0)throw TypeError(`Invalid answer key: slot kind "${r.kind}" is not registered`);if(i.graded===!1)throw TypeError(`Invalid answer key: slot ${t} is of the ungraded kind "${r.kind}"`);if(typeof r.key!=`object`||r.key===null||!i.isKey(r.key))throw TypeError(`Invalid answer key: slot ${t} has an invalid ${r.kind} key`);return{slot:r,kind:i}}function Rc(e,t,n){let r=Object.hasOwn(e,t)?e[t]:void 0;return typeof r==`string`&&r!==``&&Pe(r,n)?r:null}function zc(e,t){let n=t.slots[0];return n!==void 0&&Object.hasOwn(e.slots,n)?e.slots[n]?.group:void 0}function Bc(e,t){let{page:n,element:r}=t;return e.groups.filter(t=>(n===void 0||t.page===n)&&(r===void 0||zc(e,t)===r))}function Vc(e,t){let n=n=>{if(n===void 0||!Object.hasOwn(t,n))return 0;let r=t[n];if(typeof r!=`number`||!Number.isInteger(r)||r<=0)return 0;let i=e.help!==void 0&&Object.hasOwn(e.help,n)?e.help[n]?.hints:void 0;if(i===void 0)return 0;if(!Array.isArray(i)||!i.every(e=>Hc(e?.cost)))throw TypeError(`Invalid answer key: the hints of ${n} have invalid costs`);return i.slice(0,r).reduce((e,t)=>e+t.cost,0)};return t=>n(zc(e,t))+n(t.page)}var Hc=e=>typeof e==`number`&&e>=0&&e<=1;function Uc(e,t,n,r){let i=e.slots.length,a=0,o=0,s=[];for(let i of e.slots){let{slot:e,kind:c}=Lc(t,i,r),l=typeof e.key.lang==`string`?e.key.lang:t.lang,u=Rc(n,i,e.kind),d,f;c.selection?(d=u===Me,f=d===c.isCorrect(e.key,Me,{lang:l})):(d=u!==null,f=u!==null&&c.isCorrect(e.key,u,{lang:l})),d&&a++,f&&o++,s.push({id:i,answered:d,correct:f})}let c=e.points,l=Je(e.rule,c,i),u=0,d;if(a===0)d=`empty`;else{let t=o===i;e.rule===`all-correct`?(u=t?c:0,d=t?`correct`:`incorrect`):(u=e.rule===`per-slot`?c*o:c*o/i,d=t?`correct`:o===0?`incorrect`:`partial`)}let f={};if(d!==`empty`&&!(e.rule===`all-correct`&&i>1))for(let e of s)e.answered&&(f[e.id]=e.correct?`correct`:`incorrect`);return{result:{id:e.id,verdict:d,score:u,max:l},visible:f}}function Wc(e,t,n,r){Ic(e);let i=typeof t==`object`&&t?t:{},a=Bc(e,n),o=new Set(a.map(e=>e.page)),s=n.element===void 0?n.page===void 0?e.pages:e.pages.filter(e=>e===n.page):e.pages.filter(e=>o.has(e)),c=n.hintsUsed===void 0?null:Vc(e,n.hintsUsed),l=new Map(s.map(e=>[e,{score:0,max:0}])),u={},d=[],f={correct:0,partial:0,incorrect:0,empty:0},p=0,m=0;for(let t of a){let n=Uc(t,e,i,r),a=c?.(t)??0,o=an(Math.max(0,n.result.score-a*n.result.max)),s=a>0?{...n.result,score:o}:n.result,h=n.visible;d.push(s),Object.assign(u,h),f[s.verdict]++,p+=s.score,m+=s.max;let g=l.get(t.page);g!==void 0&&(g.score+=s.score,g.max+=s.max)}let h={};for(let[e,t]of l)h[e]={score:an(t.score),max:an(t.max)};return{score:an(p),max:an(m),correct:a.length>0&&f.correct===a.length,slots:u,groups:d,pages:h,counts:{...f,total:a.length}}}function Gc(e,t,n){Ic(e);let r={};for(let i of Bc(e,t))for(let t of i.slots){let{slot:i,kind:a}=Lc(e,t,n),o=a.solution(i.key);o!==``&&(r[t]=o)}return r}var Kc=[{namespace:Be,locale:`en`,messages:{SOURCE_TOO_LARGE:`The document is too long. It can have at most {max, number} characters, so split it into several exercises.`,SOURCE_TOO_DEEP:`Elements are nested more than {max, plural, one {# level} other {# levels}} deep. Simplify the structure, for example by removing wrapper elements.`,SOURCE_TOO_COMPLEX:`An element in the document has more than {max, plural, one {# attribute} other {# attributes}}. Remove the attributes it does not need.`,DOC_ROOT_INVALID:`Put the whole exercise inside one <astl-doc> element, with nothing outside it.`,DOC_FORMAT_UNSUPPORTED:`Content format “{format}” is not supported. Use format="1" or leave the attribute out.`,DOC_LANG_MISSING:`Add the content language to <astl-doc>, for example lang="en".`,DOC_LANG_INVALID:`“{lang}” is not a language tag. Use a tag such as en, pl or pt-BR.`,DOC_EMPTY:`The document is empty. Add some text or an exercise element.`,DOC_MIXED_PAGES:`Some content is outside the pages. Put everything inside <astl-page> elements, or use no pages at all.`,NO_COMPONENTS:`Nothing in this document is graded yet. Add at least one exercise element.`,PAGE_EMPTY:`Page {page}{titled, select, yes { (“{title}”)} other {}} is empty. Add content or delete the page.`,PAGE_NESTED:`A page is inside other content{page, select, 0 {} other { on page {page}{titled, select, yes { (“{title}”)} other {}}}}. Place pages directly inside <astl-doc>.`,ID_MISSING:`Element {tag} has no id. Add an id attribute.`,ID_INVALID:`“{id}” is not a valid id for element {tag}. Start with a letter and use only a-z, A-Z, 0-9, - and _ (at most 64 characters).`,ID_DUPLICATE:`The id “{id}” is used more than once. Give every element its own id.`,ELEMENT_UNKNOWN:`Unknown element {tag}. Check the spelling, or register the component that defines it.`,ELEMENT_REMOVED:`Element {tag} is not allowed and was removed.`,ATTRIBUTE_REMOVED:`Attribute {attribute} is not allowed on element {tag} and was removed.`,ATTRIBUTE_INVALID:`Attribute {attribute} on element {tag} has an invalid value: “{value}”.{type, select, enum { Use one of: {values}.} other {}}`,ATTRIBUTE_REQUIRED:`Element {tag} needs the {attribute} attribute.`,CHILD_UNEXPECTED:`{child, select, text {Element {tag} contains loose text it does not accept. Remove it or put it inside an allowed child element.} other {Element {tag} does not accept <{child}>. Remove it or move it out.}}`,CHILD_OUTSIDE:`Element <{child}> only goes inside {parents}. Move it into one, or remove it.`,CHILD_COUNT:`Element {tag} {count, plural, =0 {has no {child} elements} one {has # {child} element} other {has # {child} elements}}, but {max, select, -1 {needs at least {min}} 1 {{min, select, 1 {needs exactly 1} other {allows at most 1}}} other {{min, select, 0 {allows at most {max}} other {needs {min} to {max}}}}}.`,PLACEMENT_INVALID:`Element {tag} cannot be placed here. Put inline elements inside text (a paragraph, heading or list item) and block elements directly on a page.`,COMPONENT_NESTED:`Element {tag} cannot be placed inside element {parent}. Move it out.`,URL_BLOCKED:`{tag, select, img {The picture address “{url}” is not allowed, so the picture cannot be shown. Use an address the exercise's URL policy accepts (by default https: or http:).} other {The link “{url}” is not allowed and was removed. Use a web or email link (https:, http: or mailto:).}}`,IMG_ALT_MISSING:`A picture has no alt text. Describe in alt what the picture shows, or write alt="" when it is only decoration.`,FIGURE_INVALID:`A figure holds exactly one picture (<img>) and at most one caption (<figcaption>), and nothing else.`,SCORING_MODE_INVALID:`Element {tag} has no scoring mode “{mode}”. Use one of: {modes}.`,POINTS_INVALID:`“{value}” is not a valid number of points. Use a number from 0.01 to 1000.`,VERSION_UNSUPPORTED:`Element {tag} uses version {version}, which this version of Astrolabe does not support. Update Astrolabe or check the v attribute.`,STYLE_TEMPLATE_UNKNOWN:`Style template “{name}” cannot be used on element {tag}: it is not registered, or not made for this element, so it is ignored.`,STYLE_REMOVED:`The style of element {tag} sets {property}, which an exercise may not use, or to a value it may not use, so that declaration is removed.`,STYLE_TOO_LONG:`The style of element {tag} is longer than {max} characters, so it is removed.`,STYLE_UNKNOWN:`Element {tag} uses the style “{class}”, which no <astl-style> defines.`,STYLE_NAME_INVALID:`The rule <astl-style> “{name}” cannot be used: it needs either a name (letters, digits, - and _, starting with a letter, not starting with astl-, tiptap or prosemirror, and used once) or a for naming an element of the format.`,STYLE_RULES_TOO_MANY:`An exercise can have at most {max} <astl-style> rules.`,STYLE_TOO_LARGE:`The <astl-style> rules write more than {max} characters of styles into the exercise. Use fewer rules, or shorter ones.`,STYLE_LOW_CONTRAST:`The text of element {tag} is hard to read on its background: contrast {ratio}:1, at least {min}:1 is recommended.`,COLUMNS_INVALID:`Element {tag} is not a valid layout: <astl-columns> goes directly on a page and holds 2 to 4 <astl-column> elements, with nothing else between them, and layouts do not nest.`,HELP_UNGRADED:`Element <{tag}> works only inside a graded interaction or on a page with one. Move it there: for now it is left out.`,HELP_EMPTY:`Element <{tag}> is empty, so it is left out. Write its text or remove it.`,HINT_COST_INVALID:`The cost of a hint is a fraction of the points from 0 to 1, such as 0.25, not “{value}”.`,FEEDBACK_WHEN_INVALID:`Feedback is for one verdict: when="correct", "incorrect", "partial" or "omitted", not “{value}”.`,FEEDBACK_DUPLICATE:`There are two feedback texts for the verdict “{when}” here. Keep one.`,EXPLANATION_DUPLICATE:`There are two explanations here. Keep one.`}},{namespace:Be,locale:`pl`,messages:{SOURCE_TOO_LARGE:`Dokument jest za długi. Może mieć najwyżej {max, number} znaków, więc podziel go na kilka ćwiczeń.`,SOURCE_TOO_DEEP:`Elementy są zagnieżdżone na więcej niż {max, plural, one {# poziomie} few {# poziomach} many {# poziomach} other {# poziomu}}. Uprość strukturę, na przykład usuń zbędne elementy otaczające.`,SOURCE_TOO_COMPLEX:`Element w dokumencie ma więcej niż {max, plural, one {# atrybut} few {# atrybuty} many {# atrybutów} other {# atrybutu}}. Usuń atrybuty, których nie potrzebuje.`,DOC_ROOT_INVALID:`Umieść całe ćwiczenie w jednym elemencie <astl-doc> i nie dodawaj niczego poza nim.`,DOC_FORMAT_UNSUPPORTED:`Format treści „{format}” nie jest obsługiwany. Wpisz format="1" albo usuń ten atrybut.`,DOC_LANG_MISSING:`Dodaj język treści do elementu <astl-doc>, na przykład lang="pl".`,DOC_LANG_INVALID:`„{lang}” nie jest kodem języka. Użyj kodu takiego jak pl, en albo pt-BR.`,DOC_EMPTY:`Dokument jest pusty. Dodaj tekst albo element ćwiczenia.`,DOC_MIXED_PAGES:`Część treści jest poza stronami. Umieść całą treść w elementach <astl-page> albo nie używaj stron wcale.`,NO_COMPONENTS:`W tym dokumencie nic jeszcze nie jest oceniane. Dodaj co najmniej jeden element ćwiczenia.`,PAGE_EMPTY:`Strona {page}{titled, select, yes { („{title}”)} other {}} jest pusta. Dodaj treść albo usuń stronę.`,PAGE_NESTED:`Strona jest wewnątrz innej treści{page, select, 0 {} other { na stronie {page}{titled, select, yes { („{title}”)} other {}}}}. Umieszczaj strony bezpośrednio w <astl-doc>.`,ID_MISSING:`Element {tag} nie ma identyfikatora. Dodaj atrybut id.`,ID_INVALID:`„{id}” nie jest poprawnym identyfikatorem elementu {tag}. Zacznij od litery i używaj tylko znaków a-z, A-Z, 0-9, - oraz _ (najwyżej 64 znaki).`,ID_DUPLICATE:`Identyfikator „{id}” występuje więcej niż raz. Nadaj każdemu elementowi inny identyfikator.`,ELEMENT_UNKNOWN:`Nieznany element {tag}. Sprawdź pisownię albo zarejestruj komponent, który go definiuje.`,ELEMENT_REMOVED:`Element {tag} jest niedozwolony i został usunięty.`,ATTRIBUTE_REMOVED:`Atrybut {attribute} jest niedozwolony w elemencie {tag} i został usunięty.`,ATTRIBUTE_INVALID:`Atrybut {attribute} w elemencie {tag} ma niepoprawną wartość: „{value}”.{type, select, enum { Użyj jednej z wartości: {values}.} other {}}`,ATTRIBUTE_REQUIRED:`Element {tag} wymaga atrybutu {attribute}.`,CHILD_UNEXPECTED:`{child, select, text {Element {tag} zawiera luźny tekst, którego nie przyjmuje. Usuń go albo umieść w dozwolonym elemencie.} other {Element {tag} nie przyjmuje <{child}>. Usuń go albo przenieś poza ten element.}}`,CHILD_OUTSIDE:`Element <{child}> może być tylko wewnątrz: {parents}. Przenieś go tam albo usuń.`,CHILD_COUNT:`Element {tag} {count, plural, =0 {nie zawiera żadnego elementu {child}} one {zawiera # element {child}} few {zawiera # elementy {child}} many {zawiera # elementów {child}} other {zawiera # elementu {child}}}, a {max, select, -1 {musi mieć co najmniej {min}} 1 {{min, select, 1 {musi mieć dokładnie 1} other {może mieć najwyżej 1}}} other {{min, select, 0 {może mieć najwyżej {max}} other {musi mieć od {min} do {max}}}}}.`,PLACEMENT_INVALID:`Elementu {tag} nie można tu umieścić. Elementy w tekście wstawiaj do akapitu, nagłówka lub punktu listy, a elementy blokowe bezpośrednio na stronę.`,COMPONENT_NESTED:`Elementu {tag} nie można umieścić wewnątrz elementu {parent}. Przenieś go na zewnątrz.`,URL_BLOCKED:`{tag, select, img {Adres obrazka „{url}” jest niedozwolony, więc obrazka nie można pokazać. Użyj adresu, który przyjmuje polityka adresów ćwiczenia (domyślnie https: albo http:).} other {Link „{url}” jest niedozwolony i został usunięty. Użyj adresu strony lub e-maila (https:, http: albo mailto:).}}`,IMG_ALT_MISSING:`Obrazek nie ma tekstu alternatywnego. Opisz w alt, co przedstawia, albo wpisz alt="", jeśli jest tylko ozdobą.`,FIGURE_INVALID:`Element figure zawiera dokładnie jeden obrazek (<img>) i najwyżej jeden podpis (<figcaption>), nic więcej.`,SCORING_MODE_INVALID:`Element {tag} nie ma trybu punktacji „{mode}”. Użyj jednego z: {modes}.`,POINTS_INVALID:`„{value}” nie jest poprawną liczbą punktów. Użyj liczby od 0,01 do 1000.`,VERSION_UNSUPPORTED:`Element {tag} używa wersji {version}, której ta wersja Astrolabe nie obsługuje. Zaktualizuj Astrolabe albo sprawdź atrybut v.`,STYLE_TEMPLATE_UNKNOWN:`Szablonu stylu „{name}” nie można użyć w elemencie {tag}: nie jest zarejestrowany albo nie jest przeznaczony dla tego elementu, więc zostanie pominięty.`,STYLE_REMOVED:`Styl elementu {tag} ustawia {property}, czego ćwiczenie nie może używać, albo używa niedozwolonej wartości, więc ta deklaracja zostanie usunięta.`,STYLE_TOO_LONG:`Styl elementu {tag} jest dłuższy niż {max} znaków, więc zostanie usunięty.`,STYLE_UNKNOWN:`Element {tag} używa stylu „{class}”, którego nie definiuje żadne <astl-style>.`,STYLE_NAME_INVALID:`Reguły <astl-style> „{name}” nie można użyć: potrzebuje albo nazwy (litery, cyfry, - i _, na początku litera, bez przedrostków astl-, tiptap i prosemirror, użytej raz), albo atrybutu for z elementem formatu.`,STYLE_RULES_TOO_MANY:`Ćwiczenie może mieć najwyżej {max} reguł <astl-style>.`,STYLE_TOO_LARGE:`Reguły <astl-style> wpisują do ćwiczenia ponad {max} znaków stylów. Użyj mniejszej liczby reguł albo krótszych.`,STYLE_LOW_CONTRAST:`Tekst elementu {tag} jest trudny do odczytania na swoim tle: kontrast {ratio}:1, zalecane co najmniej {min}:1.`,COLUMNS_INVALID:`Element {tag} nie tworzy poprawnego układu: <astl-columns> stoi bezpośrednio na stronie i zawiera od 2 do 4 elementów <astl-column>, bez niczego między nimi, a układów nie można zagnieżdżać.`,HELP_UNGRADED:`Element <{tag}> działa tylko w ocenianym zadaniu albo na stronie z takim zadaniem. Przenieś go tam: na razie jest pominięty.`,HELP_EMPTY:`Element <{tag}> jest pusty, więc jest pominięty. Wpisz jego treść albo go usuń.`,HINT_COST_INVALID:`Koszt podpowiedzi to część punktów od 0 do 1, np. 0.25, a nie „{value}”.`,FEEDBACK_WHEN_INVALID:`Informacja zwrotna dotyczy jednego wyniku: when="correct", "incorrect", "partial" albo "omitted", a nie „{value}”.`,FEEDBACK_DUPLICATE:`Są tu dwie informacje zwrotne dla wyniku „{when}”. Zostaw jedną.`,EXPLANATION_DUPLICATE:`Są tu dwa wyjaśnienia. Zostaw jedno.`}}];function qc(...e){return RegExp(`[${String.fromCodePoint(...e)}]`,`gu`)}var Jc=qc(8216,8217,8218,8219,8242),Yc=qc(8220,8221,8222,8223,8243,171,187),Xc=qc(8210,8211,8212,8722),Zc=qc(8230),Qc=qc(8722),$c=/\s+/gu,el=/^\p{P}$/u,tl=/^\s$/u,nl=/\p{M}/gu,rl={ł:`l`,Ł:`L`,ø:`o`,Ø:`O`,đ:`d`,Đ:`D`,ß:`ss`,æ:`ae`,Æ:`AE`,œ:`oe`,Œ:`OE`,ı:`i`},il=/[łŁøØđĐßæÆœŒı]/g;function al(e,t,n){let r=e;for(let e=0;e<ol;e++){let e=sl(r,t,n);if(e===r)break;r=e}return r}var ol=8;function sl(e,t,n){let r=e.normalize(t.form);t.quotes===`fold`&&(r=r.replace(Jc,`'`).replace(Yc,`"`).replace(Xc,`-`).replace(Zc,`...`));let i=t.space===`collapse`;return i&&(r=r.replace($c,` `).trim()),t.punctuation===`ignore-edge`&&(r=cl(r,i)),t.case===`insensitive`&&(r=ll(r,n)),t.marks===`fold`&&(r=r.normalize(`NFD`).replace(nl,``).replace(il,e=>rl[e]??e).normalize(`NFC`)),r}function cl(e,t){let n=e=>{let n=String.fromCodePoint(e);return el.test(n)||t&&tl.test(n)},r=0,i=e.length;for(;r<i;){let t=e.codePointAt(r)??0;if(!n(t))break;r+=t>65535?2:1}for(;i>r;){let t=i-1,a=e.charCodeAt(t);if(a>=56320&&a<=57343&&t>r){let n=e.charCodeAt(t-1);n>=55296&&n<=56319&&t--}if(!n(e.codePointAt(t)??0))break;i=t}return r===i||r===0&&i===e.length?e:e.slice(r,i)}function ll(e,t){try{return e.toLocaleLowerCase(t)}catch{return e.toLowerCase()}}var ul=new Set(`pl.de.fr.es.it.pt.ru.uk.cs.sk.sl.hr.sr.bg.ro.hu.lt.lv.et.fi.sv.nb.nn.da.nl.tr.el.id.vi.be.kk.az`.split(`.`));function dl(e){return ul.has(e.toLowerCase().split(`-`)[0]??``)}var fl=new Set([`de`,`es`,`it`,`pt`,`sl`,`hr`,`sr`,`ro`,`da`,`nl`,`tr`,`el`,`id`,`vi`,`az`]),pl=/^[+-]?(\d+(\.\d*)?|\.\d+)$/,ml=/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/,hl=/^[+-]?\d{1,3}(\.\d{3})+(,\d*)?$/,gl=/^[+-]?\d{1,3}(\.\d{3})+$/;function _l(e,t){let n=e.trim().replace(/(\d)\s+(?=\d)/gu,`$1`).replace(Qc,`-`),r=vl(n,`,`),i=vl(n,`.`),a=t.toLowerCase().split(`-`)[0]??``;if(ul.has(a)){if(r>0&&i>0){if(r>1||!hl.test(n))return null;n=n.replace(/\./g,``).replace(`,`,`.`)}else if(r===1)n=n.replace(`,`,`.`);else if(r>1)return null;else if(i>0&&gl.test(n)&&(i>1||fl.has(a)))n=n.replace(/\./g,``);else if(i>1)return null}else if(r>0){if(!ml.test(n))return null;n=n.replace(/,/g,``)}if(!pl.test(n))return null;let o=Number(n);return Number.isFinite(o)?o:null}function vl(e,t){let n=0;for(let r of e)r===t&&n++;return n}function yl(e,t){let n=String(e);return/e/i.test(n)&&Math.abs(e)<1e21&&(n=e.toFixed(20).replace(/\.?0+$/,``)),dl(t)?n.replace(`.`,`,`):n}var bl={form:[`NFC`,`NFKC`],space:[`strict`,`collapse`],case:[`sensitive`,`insensitive`],marks:[`strict`,`fold`],punctuation:[`strict`,`ignore-edge`],quotes:[`strict`,`fold`]};function xl(e){return!Sl(e)||!Cl(e,Object.keys(bl))?!1:Object.entries(bl).every(([t,n])=>n.includes(e[t]))}function Sl(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function Cl(e,t){return Object.keys(e).length===t.length&&t.every(t=>Object.hasOwn(e,t))}function wl(e){return Array.isArray(e)&&e.length>0}var Tl={kind:`text`,selection:!1,isKey(e){return Cl(e,[`accept`,`profile`,`lang`])&&wl(e.accept)&&e.accept.every(e=>typeof e==`string`&&e!==``)&&xl(e.profile)&&typeof e.lang==`string`},isCorrect(e,t){let n=al(t,e.profile,e.lang);return e.accept.some(t=>al(t,e.profile,e.lang)===n)},solution(e){return e.accept[0]??``}},El={kind:`number`,selection:!1,isKey(e){return Cl(e,[`values`,`tolerance`,`lang`])&&wl(e.values)&&e.values.every(e=>typeof e==`number`&&Number.isFinite(e))&&typeof e.tolerance==`number`&&Number.isFinite(e.tolerance)&&e.tolerance>=0&&typeof e.lang==`string`},isCorrect(e,t){let n=_l(t,e.lang);return n!==null&&e.values.some(t=>Math.abs(n-t)<=e.tolerance+1e-9)},solution(e){let t=e.values[0];return t===void 0?``:yl(t,e.lang)}},Dl={kind:`choice`,selection:!1,isKey(e){return Cl(e,[`correct`])&&typeof e.correct==`string`&&e.correct!==``},isCorrect(e,t){return t===e.correct},solution(e){return e.correct}},Ol={kind:`flag`,selection:!0,isKey(e){return Cl(e,[`correct`])&&typeof e.correct==`boolean`},isCorrect(e,t){return t===Me===e.correct},solution(e){return e.correct?Me:``}};function kl(e,t){try{return e.toLocaleUpperCase(t)}catch{return e.toUpperCase()}}var Al=[Tl,El,Dl,Ol,{kind:`letter`,selection:!1,isKey(e){return Cl(e,[`letter`,`lang`])&&typeof e.letter==`string`&&[...e.letter].length===1&&typeof e.lang==`string`},isCorrect(e,t){return kl(t.trim().normalize(`NFC`),e.lang).normalize(`NFC`)===e.letter},solution(e){return e.letter}},{kind:Ae,selection:!1,graded:!1,isKey(e){return Cl(e,[])},isCorrect:()=>!1,solution:()=>``}],jl=16,Ml=/^[a-z][a-z0-9-]*$/,Nl=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,Pl=new Set([_e,le,v,ee,f]);function Fl(e,t){let n=e.tag,r=e=>{throw TypeError(`Component manifest ${n}: ${e}`)};if((!pe.test(n)||Pl.has(n))&&r(`tag must be a lowercase custom element name`),(!Number.isInteger(e.version)||e.version<1)&&r(`version must be a positive integer`),e.display!==`inline`&&e.display!==`block`&&r(`display must be inline or block`),e.content!==void 0&&(e.content!==`flow`||e.display!==`block`)&&r(`content must be absent, or "flow" on a block`),e.graded!==(e.scoring!==null)&&r(`graded types need scoring, ungraded types none`),e.variants!==null){let{default:t,values:n}=e.variants;(n.length===0||new Set(n).size!==n.length||!n.every(e=>Nl.test(e)))&&r(`variants must be distinct kebab-case names`),n.includes(t)||r(`variant default "${t}" is not one of its values`)}if(e.scoring!==null){let t=e.scoring.modes;Object.hasOwn(t,e.scoring.default)||r(`scoring default "${e.scoring.default}" is not one of its modes`);for(let e of Object.values(t))qe.includes(e)||r(`unknown scoring rule ${e}`)}let i=(e,t)=>{let n=new Set;for(let{name:i}of e)(!Ml.test(i)||i.startsWith(`on`)||b.has(i)||ye.includes(i)||i===`class`||n.has(i))&&r(`attribute "${i}" of ${t} is invalid, reserved or declared twice`),n.add(i)};i(a(e),n);let o=new Set;for(let t of e.children)(!pe.test(t.tag)||o.has(t.tag)||t.tag===n||ve.has(t.tag))&&r(`child tag "${t.tag}" is invalid, reserved or declared twice`),(!Number.isInteger(t.min)||t.min<0||t.max!==null&&t.max<t.min)&&r(`child ${t.tag} has an invalid min / max`),t.place!==void 0&&(t.place!==`lead`||e.content!==`flow`)&&r(`child ${t.tag}: place must be absent, or "lead" in a type with content "flow"`),o.add(t.tag),i(t.attributes,t.tag);for(let n of e.slotKinds){let i=t.get(n);i===void 0?r(`slot kind "${n}" is not registered`):i.graded!==!1!==e.graded&&r(e.graded?`slot kind "${n}" is never graded: only ungraded types (graded: false) produce it`:`slot kind "${n}" is graded: ungraded types produce only ungraded kinds such as open`)}}function Il(e={}){let t={form:e.form??Ye.form,space:e.space??Ye.space,case:e.case??Ye.case,marks:e.marks??Ye.marks,punctuation:e.punctuation??Ye.punctuation,quotes:e.quotes??Ye.quotes};if(!xl(t))throw TypeError(`Engine profile has an unknown value`);return t}function Ll(e){let t=new Map;for(let n of e){let e=String(n?.name);if(!i.test(e))throw TypeError(`Style template "${e}": the name must be lowercase kebab-case`);if(!u(n))throw TypeError(`Style template "${e}" needs a version, scopes, messages and string values`);if(t.has(n.name))throw TypeError(`Style template "${n.name}" is registered twice`);t.set(n.name,n)}return t}function Rl(e){if(typeof e!=`string`&&!(e instanceof Uint8Array))throw TypeError(`Engine secret must be a string or a Uint8Array`);let t=Rs(e);if(t.length<jl)throw TypeError(`Engine secret must be at least ${jl} bytes`);return t}function zl(e){let n=e.secret===void 0?null:Rl(e.secret),r=new Map;for(let t of[...Al,...e.slotKinds??[]]){if(r.has(t.kind))throw TypeError(`Slot kind "${t.kind}" is registered twice`);if(t.graded!==void 0&&typeof t.graded!=`boolean`)throw TypeError(`Slot kind "${t.kind}": graded must be a boolean`);r.set(t.kind,t)}let i=new Map;for(let t of e.components){let e=t.manifest.tag;if(i.has(e))throw TypeError(`Component ${e} is registered twice`);Fl(t.manifest,r),i.set(e,t)}for(let e of i.values())for(let t of e.manifest.children)if(i.has(t.tag))throw TypeError(`Component manifest ${e.manifest.tag}: child ${t.tag} is a component`);let a=c([...i.values()].map(e=>e.manifest));if(a!==null){let[e,t]=a.components;throw TypeError(`Component manifests ${e} and ${t} declare the child ${a.tag} differently: a shared child tag needs the same attributes and visibility`)}let o=Il(e.profile);if(e.urlPolicy!==void 0&&typeof e.urlPolicy!=`function`)throw TypeError(`urlPolicy must be a function`);let s=p(e.urlPolicy??ce),l=n===null?null:zs(n),u=[...i.values()],d=t({catalogs:[...Kc,...u.flatMap(e=>e.messages??[]),...e.catalogs??[]]}),f=Ll(e.styleTemplates??[]),{groundColors:m}=e;if(m!==void 0&&(mt(m.surface)===null||mt(m.ink)===null))throw TypeError(`groundColors must be colours written in hex or rgb()`);let h={definitions:i,urlPolicy:s,profile:o,styleTemplates:f,...m===void 0?{}:{groundColors:m}};return{manifests:u.map(e=>e.manifest),validate(e){let{ok:t,issues:n}=uc(e,h);return{ok:t,issues:n}},async compile(e,t={}){if(l===null)throw TypeError(`Engine secret is missing: compile needs createEngine({ secret }), at least 16 bytes`);let n=uc(e,h);if(!n.ok||n.doc===null)return{ok:!1,issues:n.issues};let i=t.salt??``,a=await Dc(n.doc,{hmac:l,salt:i,profile:o,slotKinds:r,urlPolicy:s});return{ok:!0,issues:n.issues,...a}},grade(e,t,n={}){return Wc(e,t,n,r)},solution(e,t={}){return Gc(e,t,r)},describe(e,t){return d.t(t,e.namespace,e.code,e.params)}}}function G(e,t){return Object.hasOwn(e.attrs,t)?e.attrs[t]??null:null}function Bl(e,t){let n=G(e,t);return n===null||n.trim()===``?null:n}function Vl(e,t){return Object.hasOwn(e.attrs,t)}function Hl(e,t){let n=G(e,t);return n===null?null:rc(n)}function Ul(e,t){let n=G(e,t);return n===null?null:nc(n)}function Wl(e,t,n,r){let i=G(e,t);return i!==null&&n.includes(i)?i:r}function K(e,t){return Re(e,t)}function Gl(e,t){return e.children.flatMap(e=>e.type===`element`?e.tag===t?[e,...Gl(e,t)]:Gl(e,t):[])}function q(e){return Le(e)}function Kl(e){let t=[],n=e=>{if(e.type===`text`)t.push(e.value);else if(e.tag===`img`)t.push(` ${e.attrs.alt??``} `);else for(let t of e.children)n(t)};return n(e),t.join(``).replace(/\s+/gu,` `).trim()}function ql(e){return e.children.some(e=>e.type===`element`&&(e.tag===`img`||ql(e)))}function J(e,t,n){let r=a(t),i={id:n.opaque(),v:String(t.version)};for(let[t,a]of Object.entries(e.attrs)){if(t===`id`||t===`v`)continue;if(b.has(t)){i[t]=a;continue}let e=r.find(e=>e.name===t);e?.visibility===`public`&&(i[t]=e.type===`id`?n.opaque(a):a)}let o=t.content===`flow`,s=e=>e.flatMap(e=>{if(e.type!==`element`)return o?[e]:[];let r=t.children.find(t=>t.tag===e.tag);return r===void 0?o?[D(e.tag,e.attrs,s(e.children))]:[]:r.visibility===`public`?[Jl(e,r,n)]:[]});return D(t.tag,i,s(e.children))}function Jl(e,t,n){let r={};for(let[i,a]of Object.entries(e.attrs)){if(b.has(i)){r[i]=a;continue}let e=t.attributes.find(e=>e.name===i);e?.visibility===`public`&&(r[i]=e.type===`id`?n.opaque(a):a)}return D(e.tag,r,e.children)}var Y=e=>e??C,Yl=S`
  .astl-vh {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    margin: -1px !important;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
    clip-path: inset(50%) !important;
    white-space: nowrap !important;
  }
`,Xl=S`
  [data-verdict='correct'] {
    --astl-verdict-color: var(--astl-success);
    --astl-verdict-soft: var(--astl-success-soft);
    --astl-verdict-border: solid;
  }
  [data-verdict='partial'] {
    --astl-verdict-color: var(--astl-warning);
    --astl-verdict-soft: var(--astl-warning-soft);
    --astl-verdict-border: double;
  }
  [data-verdict='incorrect'] {
    --astl-verdict-color: var(--astl-danger);
    --astl-verdict-soft: var(--astl-danger-soft);
    --astl-verdict-border: dashed;
  }
  [data-verdict='empty'] {
    --astl-verdict-color: var(--astl-ink-muted);
    --astl-verdict-soft: var(--astl-surface);
    --astl-verdict-border: dotted;
  }
  .astl-verdict {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    color: var(--astl-verdict-color);
    font-weight: 600;
  }
  .astl-verdict-icon {
    inline-size: 1.1em;
    block-size: 1.1em;
    flex: none;
  }
`,Zl={correct:w`<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,partial:w`<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>`,incorrect:w`<path d="M5.5 5.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`,empty:w`<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/>`};function X(e){return x`<svg class="astl-verdict-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${Zl[e]}</svg>`}function Ql(e,t,n={}){return x`<span class="astl-verdict" data-verdict=${e} part=${Y(n.part)}
    >${X(e)}<span
      class=${n.hiddenWord?`astl-vh`:`astl-verdict-word`}
      id=${Y(n.id)}
      lang=${Y(n.lang)}
      dir=${Y(n.dir)}
      >${t(`verdict.${e}`)}</span
    ></span
  >`}var $l=new WeakMap;function eu(e,t){clearTimeout($l.get(e)),e.textContent=``,$l.set(e,setTimeout(()=>{e.textContent=t},60))}var tu=null;function nu(){return tu?.isConnected||(tu=document.createElement(`div`),tu.setAttribute(`aria-live`,`polite`),tu.style.cssText=`position:absolute;inline-size:1px;block-size:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap`,document.body.append(tu)),tu}function ru(e,t,n){return new o({type:`urn:astrolabe:problem:${e}`,title:e,status:t,code:e,...n===void 0?{}:{detail:n}})}function iu(e){return e instanceof o?e:ru(A.internal,500,e instanceof Error?e.message:String(e))}var au=class e{policy;pages;viewHash;restored;checker;#e;#t;#n={};#r=0;#i=0;#a;#o=null;#s=null;#c=null;#l=null;#u=null;#d=new Set;#f;constructor(e){this.policy=e.policy,this.checker=e.checker,this.pages=e.pages,this.viewHash=e.viewHash??null,this.#e=e.now??Date.now,this.#f=new Set(this.pages.flatMap(e=>e.slotIds));let t=this.#_(e.snapshot??null);if(this.restored=t!==null,t){for(let[e,n]of Object.entries(t.answers))this.#f.has(e)&&n!==``&&(this.#n[e]=n);this.#r=Math.min(t.page,Math.max(0,this.pages.length-1)),this.#i=t.checks}this.#a=this.policy.maxChecks===null?null:Math.max(0,this.policy.maxChecks-this.#i),this.#t=this.policy.mode===`review`?`review`:t?.submitted?`submitted`:t&&(Object.keys(this.#n).length>0||this.#i>0)?`active`:`ready`}static restorable(e,t){return Xe(e)&&(e.viewHash===null||e.viewHash===t)?e:null}get state(){return this.#t}get answers(){return{...this.#n}}get page(){return this.#r}get pageCount(){return this.pages.length}get checks(){return this.#i}get checksLeft(){return this.#a}get result(){return this.#o}get solution(){return this.#s}get response(){return this.#c}get readOnly(){return this.#t===`review`||this.#t===`submitting`||this.#t===`submitted`}canCheck(){return this.policy.mode===`practice`&&(this.#t===`ready`||this.#t===`active`)&&this.#a!==0}canSubmit(){return this.policy.mode!==`review`&&(this.#t===`ready`||this.#t===`active`)}canGoTo(e){return!Number.isInteger(e)||e<0||e>=this.pages.length?!1:e>=this.#r||this.policy.navigation===`free`||this.readOnly}subscribe(e){return this.#d.add(e),()=>this.#d.delete(e)}start(){this.#t===`ready`&&this.#v(`active`)}setAnswers(e){if(this.readOnly)return{};let t={};for(let[n,r]of Object.entries(e))this.#f.has(n)&&(this.#n[n]??``)!==r&&(r===``?delete this.#n[n]:this.#n[n]=r,t[n]=r);return Object.keys(t).length===0||(this.start(),this.#y({type:`answers`,answers:t})),t}goTo(e){if(e===this.#r||!this.canGoTo(e))return!1;let t=this.#r;return this.#r=e,this.#y({type:`page`,index:e,previous:t}),!0}next(){return this.goTo(this.#r+1)}previous(){return this.goTo(this.#r-1)}check(e){return this.#p(e)}checkElement(e){return this.#p(void 0,e)}#p(e,t){if(this.#l)return this.#l;let n=this.#m(e,t);if(n)return Promise.reject(n);let r=this.#h(e,t).finally(()=>{this.#l=null});return this.#l=r,r}submit(){if(this.#u)return this.#u;if(this.policy.mode===`review`||this.#t===`submitted`)return Promise.reject(ru(A.attemptClosed,409));let e=this.#g().finally(()=>{this.#u=null});return this.#u=e,e}reset(){if(this.#t!==`ready`&&this.#t!==`active`)return!1;this.#n={},this.#o=null,this.#s=null,this.#c=null;let e=this.#r;return this.#r=0,this.#y({type:`reset`}),e!==0&&this.#y({type:`page`,index:0,previous:e}),!0}snapshot(e={}){return{format:1,viewHash:this.viewHash,answers:this.answers,page:this.#r,checks:this.#i,submitted:this.#t===`submitted`,ui:e,savedAt:new Date(this.#e()).toISOString()}}emptySlots(e){return(e===void 0?this.pages:this.pages.slice(e,e+1)).flatMap(e=>e.slotIds).filter(e=>(this.#n[e]??``)===``)}timeLeft(){return this.policy.deadline===null?null:Math.max(0,Date.parse(this.policy.deadline)-this.#e())}#m(e,t){return this.policy.mode!==`practice`||t!==void 0&&s(this.policy).checkScope!==`interaction`?ru(A.checkNotAllowed,403):this.#t===`submitting`||this.#t===`submitted`||this.#t===`review`?ru(A.attemptClosed,409):this.#a===0?ru(A.checksExhausted,403):e!==void 0&&!this.pages.some(t=>t.id===e)?ru(A.notFound,404):null}async#h(e,t){this.start(),this.#v(`checking`);try{let n=this.answers,r=e===void 0?t===void 0?{}:{element:t}:{page:e},i=await this.checker.check({answers:n,...r});return this.#i++,this.#a=i.checksLeft??(this.policy.maxChecks===null?null:Math.max(0,this.policy.maxChecks-this.#i)),t===void 0&&(this.#o=i.result,this.#c=i),this.#v(`active`),this.#y(t===void 0?{type:`result`,response:i}:{type:`element`,id:t,response:i}),i}catch(e){let t=iu(e);throw t.problem.code===A.checksExhausted&&(this.#a=0),this.#v(t.problem.code===A.attemptClosed?`submitted`:`active`),t}}async#g(){if(this.#l&&await this.#l.catch(()=>void 0),this.#t===`submitted`)throw ru(A.attemptClosed,409);this.start(),this.#v(`submitting`);try{let e=await this.checker.submit({answers:this.answers});return this.#c=e,this.#o=e.result,this.#s=e.solution,this.#v(`submitted`),this.#y({type:`result`,response:e}),e}catch(e){let t=iu(e);throw this.#v(t.problem.code===A.attemptClosed?`submitted`:`active`),t}}#_(t){return e.restorable(t,this.viewHash)}#v(e){let t=this.#t;e!==t&&(this.#t=e,this.#y({type:`state`,state:e,previous:t}))}#y(e){for(let t of[...this.#d])t(e)}},ou={400:A.invalidRequest,401:A.unauthorized,403:A.unauthorized,404:A.notFound,405:A.methodNotAllowed,409:A.attemptClosed,413:A.payloadTooLarge};function su(e,t,n){return new o({type:`urn:astrolabe:problem:${e}`,title:e,status:t,code:e,...n===void 0?{}:{detail:n}})}function cu(e){try{return e===``?void 0:JSON.parse(e)}catch{return}}function lu({feedback:e,explanations:t}){let n=e=>typeof e==`object`&&!!e&&!Array.isArray(e);return{...n(e)?{feedback:e}:{},...n(t)?{explanations:t}:{}}}function uu(e){let t=e.endpoint.replace(/\/+$/,``),n=e.fetch??((e,t)=>globalThis.fetch(e,t));async function r(r,i){let a={method:`POST`,headers:{"content-type":He,accept:`${He}, ${Ue}`,...e.headers},body:JSON.stringify(i),...e.credentials===void 0?{}:{credentials:e.credentials}},s,c;try{s=await n(`${t}/${r}`,a),c=await s.text()}catch(e){throw su(A.internal,0,e instanceof Error?e.message:String(e))}let l=cu(c),u=(s.headers.get(`content-type`)??``).includes(Ue);if(!s.ok||u)throw Ge(l)?new o({...l,type:typeof l.type==`string`?l.type:`about:blank`}):su(ou[s.status]??A.internal,s.status);if(typeof l!=`object`||!l||Array.isArray(l))throw su(A.internal,s.status,`response is not a JSON object`);return l}return{async check(e){let t=await r(We.check,e);if(typeof t.result!=`object`||t.result===null)throw su(A.internal,200,`check response without a result`);return{result:t.result,checksLeft:t.checksLeft??null,...lu(t)}},async submit(e){let t=await r(We.submit,e);if(typeof t.submittedAt!=`string`)throw su(A.internal,200,`submit response without submittedAt`);return{result:t.result??null,solution:t.solution??null,passed:t.passed??null,submittedAt:t.submittedAt,...lu(t)}},async hint(e){let t=await r(We.hint,e);if(typeof t.html!=`string`)throw su(A.internal,200,`hint response without html`);return t}}}var du={loading:`Loading the exercise…`,"page.heading":`Page {n}`,"page.counter":`Page {n} of {total}`,"page.counter.spread":`Pages {from}-{to} of {total}`,"progress.label":`Pages`,"progress.item":`Page {n}, {state, select, done {answered} partial {partly answered} other {not answered}}`,"nav.previous":`Back`,"nav.next":`Next`,"action.check":`Check`,"action.reset":`Start over`,"action.submit":`Hand in`,"confirm.empty":`{count, plural, one {You have # empty answer.} other {You have # empty answers.}} Hand in anyway?`,"confirm.submit":`Hand in anyway`,"confirm.cancel":`Back to the answers`,"checks.left":`{count, plural, =0 {No checks left} one {# check left} other {# checks left}}`,"result.title":`Result`,"result.score":`{score} of {max, plural, one {# point} other {# points}}`,"result.count":`{verdict}: {count}`,"result.passed":`Passed`,"result.notPassed":`Not passed yet`,"result.submitted":`Your answers have been handed in.`,"result.later":`You will see your results later.`,"result.teacher.sent":`Your answers were sent to your teacher.`,"result.teacher.count":`{count, plural, =0 {No answer goes to your teacher to mark.} one {# answer goes to your teacher to mark.} other {# answers go to your teacher to mark.}}`,"result.teacher.unchecked":`Answers for your teacher are not checked here.`,"result.practice":`Practice only: nothing here is scored.`,"result.announce":`Result: {score}.`,"result.countAnnounce":`{verdict}: {count}.`,"verdict.correct":`Correct`,"verdict.partial":`Partly correct`,"verdict.incorrect":`Not yet`,"verdict.empty":`No answer`,"timer.label":`Time left`,"timer.minutes":`{minutes, plural, one {# minute left} other {# minutes left}}`,"timer.expired":`Time is up. Your answers are being handed in.`,unsupported:`This part of the exercise does not work in this player.`,"error.invalid_request":`Your answers could not be sent. Try again.`,"error.unauthorized":`We could not confirm who you are. Sign in and try again.`,"error.check_not_allowed":`Checking is turned off in this exercise.`,"error.checks_exhausted":`You have no checks left.`,"error.not_found":`This exercise could not be found.`,"error.method_not_allowed":`The exercise server turned the request down.`,"error.attempt_closed":`These answers have already been handed in.`,"error.payload_too_large":`Your answers are too long to send.`,"error.internal_error":`We could not reach the exercise server. Try again in a moment.`,"error.no_checker":`This exercise cannot be checked here.`,"error.load_failed":`The exercise could not be loaded.`,"error.view_invalid":`The exercise file is damaged.`,"error.integrity_mismatch":`The exercise file did not pass verification, so it was not opened.`,"error.source_needs_compiler":`This exercise needs the full Astrolabe script to run.`,"error.source_invalid":`This exercise is not written correctly, so it cannot be shown.`},fu={loading:`Wczytywanie zadania…`,"page.heading":`Strona {n}`,"page.counter":`Strona {n} z {total}`,"page.counter.spread":`Strony {from}-{to} z {total}`,"progress.label":`Strony`,"progress.item":`Strona {n}, {state, select, done {wszystko uzupełnione} partial {częściowo uzupełniona} other {bez odpowiedzi}}`,"nav.previous":`Wstecz`,"nav.next":`Dalej`,"action.check":`Sprawdź`,"action.reset":`Zacznij od nowa`,"action.submit":`Oddaj`,"confirm.empty":`{count, plural, one {Masz # pustą odpowiedź.} few {Masz # puste odpowiedzi.} many {Masz # pustych odpowiedzi.} other {Masz # pustej odpowiedzi.}} Oddać mimo to?`,"confirm.submit":`Oddaj mimo to`,"confirm.cancel":`Wróć do odpowiedzi`,"checks.left":`{count, plural, =0 {Nie masz już sprawdzeń} one {Zostało # sprawdzenie} few {Zostały # sprawdzenia} many {Zostało # sprawdzeń} other {Zostało # sprawdzenia}}`,"result.title":`Wynik`,"result.score":`{score} z {max, plural, one {# punktu} few {# punktów} many {# punktów} other {# punktu}}`,"result.count":`{verdict}: {count}`,"result.passed":`Zaliczone`,"result.notPassed":`Jeszcze nie zaliczone`,"result.submitted":`Twoje odpowiedzi zostały oddane.`,"result.later":`Wyniki zobaczysz później.`,"result.teacher.sent":`Twoje odpowiedzi trafiły do nauczyciela.`,"result.teacher.count":`{count, plural, =0 {Żadna odpowiedź nie trafia do nauczyciela do oceny.} one {# odpowiedź trafia do nauczyciela do oceny.} few {# odpowiedzi trafiają do nauczyciela do oceny.} many {# odpowiedzi trafia do nauczyciela do oceny.} other {# odpowiedzi trafia do nauczyciela do oceny.}}`,"result.teacher.unchecked":`Odpowiedzi dla nauczyciela nie są tu sprawdzane.`,"result.practice":`Tylko do ćwiczeń: nic tu nie jest oceniane.`,"result.announce":`Wynik: {score}.`,"result.countAnnounce":`{verdict}: {count}.`,"verdict.correct":`Dobrze`,"verdict.partial":`Częściowo dobrze`,"verdict.incorrect":`Jeszcze nie`,"verdict.empty":`Brak odpowiedzi`,"timer.label":`Pozostały czas`,"timer.minutes":`{minutes, plural, one {Została # minuta} few {Zostały # minuty} many {Zostało # minut} other {Zostało # minuty}}`,"timer.expired":`Czas minął. Oddajemy twoje odpowiedzi.`,unsupported:`Ta część zadania nie działa w tym odtwarzaczu.`,"error.invalid_request":`Nie udało się wysłać odpowiedzi. Spróbuj jeszcze raz.`,"error.unauthorized":`Nie udało się potwierdzić, kim jesteś. Zaloguj się i spróbuj jeszcze raz.`,"error.check_not_allowed":`W tym zadaniu nie można sprawdzać odpowiedzi.`,"error.checks_exhausted":`Nie masz już sprawdzeń.`,"error.not_found":`Nie znaleziono tego zadania.`,"error.method_not_allowed":`Serwer zadania odrzucił prośbę.`,"error.attempt_closed":`Te odpowiedzi zostały już oddane.`,"error.payload_too_large":`Odpowiedzi są za długie, żeby je wysłać.`,"error.internal_error":`Nie udało się połączyć z serwerem zadania. Spróbuj za chwilę.`,"error.no_checker":`Tego zadania nie można tu sprawdzić.`,"error.load_failed":`Nie udało się wczytać zadania.`,"error.view_invalid":`Plik zadania jest uszkodzony.`,"error.integrity_mismatch":`Plik zadania nie przeszedł weryfikacji, więc nie został otwarty.`,"error.source_needs_compiler":`To zadanie wymaga pełnej wersji skryptu Astrolabe.`,"error.source_invalid":`To zadanie nie jest poprawnie zapisane, więc nie da się go wyświetlić.`},pu=`astl.player`,mu=[{namespace:pu,locale:`en`,messages:du},{namespace:pu,locale:`pl`,messages:fu}];function hu(e,t,n){return(r,i)=>{let a=e.t(t,n,r,i);return a!==r||n===`astl.player`?a:e.t(t,pu,r,i)}}function gu(e){return typeof e.load==`function`}var Z={elements:new Map,lazy:new Map,loading:new Map,catalogs:[],styleTemplates:new Map,compileSource:null,urlPolicy:ce,version:0};function _u(e){let t=Z.lazy.get(e);if(t===void 0||Z.elements.has(e))return Promise.resolve();let n=Z.loading.get(e);return n===void 0&&(n=Promise.resolve().then(()=>t.load()).then(n=>{let r=n?.manifest?.tag;if(r!==e)throw Error(`The lazy element for <${e}> loaded <${String(r)}>`);let i=t.registry.get(e);if(i===void 0)t.registry.define(e,n.element);else if(i!==n.element)throw Error(`<${e}> is already defined by another class`);Z.elements.set(e,n),Z.version++}).finally(()=>Z.loading.delete(e)),Z.loading.set(e,n)),n}async function vu(e){await Promise.all(Array.from(new Set(e),_u))}var yu={"playful.label":`Playful`,"playful.description":`Rounder shapes, bolder lines and brighter colours, still calm enough to read.`,"notebook.label":`Notebook`,"notebook.description":`Cream paper, ink-blue text and small corners, like a school notebook.`},bu={"playful.label":`Zabawny`,"playful.description":`Bardziej zaokrąglone kształty, grubsze linie i żywsze kolory, a tekst nadal czyta się spokojnie.`,"notebook.label":`Zeszyt`,"notebook.description":`Kremowy papier, granatowy tekst i małe zaokrąglenia, jak w szkolnym zeszycie.`};function xu(e){let t=De.themes[e];return Object.fromEntries(Oe.flatMap(e=>[[e,t[e]],[`${e}-soft`,t[`${e}-soft`]]]))}function Su(e){let t=(t,n)=>({namespace:`astl.style.${e}`,locale:t,messages:{label:n[`${e}.label`]??``,description:n[`${e}.description`]??``}});return[t(`en`,yu),t(`pl`,bu)]}var Cu=`ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Nunito, "Varela Round", system-ui, sans-serif`,wu=`ui-rounded, "Arial Rounded MT Bold", "SF Pro Rounded", Nunito, "Varela Round", system-ui, sans-serif`,Tu=`"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`,Eu=[`astl-categorise`,`astl-choice`,`astl-crossword`,`astl-hotspot`,`astl-image-drop`,`astl-image-label`,`astl-long-answer`,`astl-mark-words`,`astl-match`,`astl-memory`,`astl-order`,`astl-true-false`,`astl-word-search`],Du=[{name:`playful`,version:1,scopes:[`document`,`component`],messages:`astl.style.playful`,catalogs:Su(`playful`),tokens:{"font-body":Cu,"font-display":wu,"radius-s":`6px`,"radius-m":`16px`,"radius-l":`24px`,"outline-width":`3px`},light:{canvas:`#f5f0ff`,surface:`#ffffff`,"surface-raised":`#ffffff`,ink:`#1f1830`,"ink-muted":`#544a6b`,line:`#d8ccf3`,outline:`#7556b8`,accent:`#7428c9`,"on-accent":`#ffffff`,"accent-soft":`#f0e6ff`,focus:`#b3136a`,success:`#17733f`,"success-soft":`#e3f5ea`,"on-success":`#ffffff`,danger:`#b3261e`,"danger-soft":`#fdebea`,warning:`#8a4b00`,"warning-soft":`#fff0db`,selected:`#1f5bc6`,"selected-soft":`#e8effc`,...xu(`light`)},dark:{canvas:`#150f1f`,surface:`#211830`,"surface-raised":`#2a1f3d`,ink:`#f3eeff`,"ink-muted":`#c3b6de`,line:`#45385e`,outline:`#a492cf`,accent:`#c7a2ff`,"on-accent":`#1c0b36`,"accent-soft":`#33214f`,focus:`#ff8fd0`,success:`#70d498`,"success-soft":`#15301f`,"on-success":`#06200f`,danger:`#ff8f85`,"danger-soft":`#3d1716`,warning:`#f6bf66`,"warning-soft":`#3a290d`,selected:`#8fb8ff`,"selected-soft":`#16284a`,...xu(`dark`)},parts:{...Object.fromEntries([`astl-choice`,`astl-true-false`,`astl-match`].map(e=>[e,{option:{"box-shadow":`0 3px 0 var(--astl-line)`}}])),"astl-select":{listbox:{"box-shadow":`0 3px 0 var(--astl-line)`},"option-active":{"border-radius":`var(--astl-radius-s)`}}}},{name:`notebook`,version:1,scopes:[`document`,`component`],messages:`astl.style.notebook`,catalogs:Su(`notebook`),tokens:{"font-display":Tu,"radius-s":`2px`,"radius-m":`3px`,"radius-l":`4px`,"radius-pill":`4px`,"separator-display":`inline`},light:{canvas:`#ece5d4`,surface:`#fffdf5`,"surface-raised":`#fffbee`,ink:`#1c2333`,"ink-muted":`#485166`,line:`#b4cbea`,outline:`#5c6c8c`,accent:`#1c4ba3`,"on-accent":`#ffffff`,"accent-soft":`#e5edfa`,focus:`#2152b0`,success:`#1d6b3a`,"success-soft":`#e6f2e6`,"on-success":`#ffffff`,danger:`#ad2a22`,"danger-soft":`#fbe9e4`,warning:`#844b00`,"warning-soft":`#fbeed6`,selected:`#6c3796`,"selected-soft":`#f2e9f8`,...xu(`light`)},dark:{canvas:`#12151b`,surface:`#1b1f27`,"surface-raised":`#232833`,ink:`#e8ecf4`,"ink-muted":`#adb5c6`,line:`#384760`,outline:`#8491a8`,accent:`#9bbfff`,"on-accent":`#0c1a33`,"accent-soft":`#1d2a43`,focus:`#a9c8ff`,success:`#76cf92`,"success-soft":`#15301e`,"on-success":`#06200f`,danger:`#ff8f85`,"danger-soft":`#3b1816`,warning:`#f0be66`,"warning-soft":`#382a10`,selected:`#d4abf2`,"selected-soft":`#2d2340`,...xu(`dark`)},parts:Object.fromEntries(Eu.map(e=>[e,{prompt:{"font-family":`var(--astl-font-display)`}}]))}];function Ou(e,t){if(e===`:host`)return`:host(${t})`;let n=/^:host\((.*)\)$/.exec(e);return n?`:host(${n[1]}${t})`:`${e}${t}`}function ku(e){return Object.entries(e).map(([e,t])=>`  --astl-${e}: ${t};\n`).join(``)}function Au(e,t){return`${e} {\n${t}}\n`}function ju(e,t,n){return`  color-scheme: ${t};\n${ku(n)}${ku(De.themeScale[e])}`}function Mu(e){let t=e.split(`,`).map(e=>e.trim()).filter(e=>e!==``),n=t.join(`, `),r=e=>t.map(t=>Ou(t,`[data-theme="${e}"]`)).join(`, `),i=`${n}, ${t.map(e=>Ou(e,`[data-theme]`)).join(`, `)}`,{light:a,dark:o,hc:s}=De.themes;return[Au(n,`${ku(De.scale)}${ju(`light`,`light`,a)}`),Au(r(`dark`),ju(`dark`,`dark`,o)),Au(r(`hc`),ju(`hc`,`light`,s)),`@media (prefers-color-scheme: dark) {\n${Au(r(`auto`),ju(`dark`,`dark`,o))}}\n`,`@media (forced-colors: active) {\n${Au(i,ku(De.forced))}}\n`,`@media (prefers-reduced-motion: reduce) {\n${Au(i,`  --astl-duration-fast: 0ms;
  --astl-duration-normal: 0ms;
`)}}\n`].join(``)}var Nu=new Set([`border-radius`,`border-start-start-radius`,`border-start-end-radius`,`border-end-start-radius`,`border-end-end-radius`,`box-shadow`,`padding`,`padding-block`,`padding-block-start`,`padding-block-end`,`padding-inline`,`padding-inline-start`,`padding-inline-end`,`gap`,`row-gap`,`column-gap`,`font-family`,`font-style`,`letter-spacing`,`line-height`]);function Pu(e){if(typeof e!=`string`||e.trim()===``||/[{};<>\\\n\r\f]|\/\*/.test(e))return!1;let t=[],n=null;for(let r of e)if(n!==null)r===n&&(n=null);else if(r===`"`||r===`'`)n=r;else if(r===`(`||r===`[`)t.push(r===`(`?`)`:`]`);else if((r===`)`||r===`]`)&&t.pop()!==r)return!1;return n===null&&t.length===0}var Fu=[Te(Mu(`:host`)),Yl,Xl,S`
    :host {
      display: block;
      color: var(--astl-ink);
    }
    :host([hidden]) {
      display: none;
    }
    .root {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      padding: var(--astl-space-4);
      background: var(--astl-canvas);
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    .root > * {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 760px;
      margin-inline: auto;
    }
    .status {
      margin-block: 0;
      color: var(--astl-ink-muted);
    }
    .problem {
      margin-block: 0;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-danger);
      border-radius: var(--astl-radius-m);
      background: var(--astl-danger-soft);
      color: var(--astl-ink);
    }
  `,S`
    .problem-details {
      margin-block: 0;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3) var(--astl-space-5);
    }
    .counter {
      margin-block: 0;
      font-weight: 600;
    }
    .progress {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .segment {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--astl-space-1);
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding-inline: var(--astl-space-2);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      text-decoration: none;
    }
    button.segment {
      cursor: pointer;
    }
  `,S`
    .segment-icon {
      flex: none;
      inline-size: 0.875em;
      block-size: 0.875em;
    }
  `,S`
    .segment[aria-current='step'] {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
    .timer {
      margin-block: 0;
      margin-inline-start: auto;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .timer-label {
      color: var(--astl-ink-muted);
      font-weight: 400;
    }
  `,S`
    .canvas {
      border: var(--astl-outline-width) solid var(--astl-line);
      padding: var(--astl-space-5);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font-size: var(--astl-size-content);
      line-height: var(--astl-line-height-content);
      overflow-wrap: break-word;
    }
    .canvas[hidden],
    astl-page[hidden] {
      display: none;
    }
    astl-doc,
    astl-page {
      display: block;
    }
    .canvas :where(p, ul, ol, blockquote) {
      margin-block: 0 var(--astl-space-4);
    }
    .canvas :where(h2, h3, h4) {
      margin-block: var(--astl-space-5) var(--astl-space-3);
      font-family: var(--astl-font-display);
      line-height: 1.25;
    }
  `,S`
    .canvas astl-page > :first-child {
      margin-block-start: 0;
    }
    .canvas astl-page > :last-child {
      margin-block-end: 0;
    }
  `,S`
    .canvas .astl-page-heading {
      margin-block: 0 var(--astl-space-4);
      font-size: 1.3em;
    }
    .canvas :where(ul, ol) {
      padding-inline-start: var(--astl-space-5);
    }
  `,S`
    .canvas a[href] {
      color: var(--astl-accent);
    }
    .canvas code {
      font-family: var(--astl-font-mono);
      font-size: 0.9em;
    }
    .canvas mark {
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .canvas blockquote {
      margin-inline: 0;
      padding-inline-start: var(--astl-space-4);
      border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    }
  `,S`
    .canvas img {
      display: var(--astl-picture-display, inline);
      max-inline-size: 100%;
      block-size: auto;
      vertical-align: middle;
    }
    .canvas figure {
      margin-block: 0 var(--astl-space-4);
      margin-inline: 0;
    }
    .canvas figure img {
      display: block;
    }
    .canvas figcaption {
      margin-block-start: var(--astl-space-2);
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .astl-notice {
      display: inline-block;
      margin-block: var(--astl-space-1);
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) solid var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
      font-size: var(--astl-size-small);
      line-height: 1.4;
    }

    .result {
      padding-block: var(--astl-space-4);
      padding-inline: var(--astl-space-5);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
    }
    .result-title {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.125rem;
    }
    .score {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.25rem;
      font-weight: 700;
    }
    .counts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-2) var(--astl-space-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .passed,
    .teacher,
    .practice {
      margin-block: var(--astl-space-2) 0;
      font-weight: 600;
    }

    .footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
    }
    .nav,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-2);
    }
    .actions {
      margin-inline-start: auto;
    }
    .hint {
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .button {
      box-sizing: border-box;
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--astl-duration-fast);
    }
    .button:hover {
      background: var(--astl-accent-soft);
    }
    .button.primary {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
    .button.primary:hover {
      text-decoration: underline;
    }
  `,S`
    .button:disabled,
    .button[aria-disabled='true'] {
      border-color: var(--astl-line);
      border-style: dashed;
      background: transparent;
      color: var(--astl-ink-muted);
      text-decoration: none;
      cursor: not-allowed;
    }
    .practice-only {
      margin-block: 0;
      color: var(--astl-ink-muted);
    }
    .confirm {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
      inline-size: 100%;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .confirm p {
      margin-block: 0;
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
  `,S`
    @media (forced-colors: active) {
      .button.primary,
      .segment[aria-current='step'] {
        forced-color-adjust: none;
      }
    }
  `],Iu=`data-style-template`,Lu=/^[a-z][a-z0-9-]*$/,Ru=/^[a-z][a-z0-9]*-[a-z0-9-]*$/,zu=`:not([data-theme="hc"])`;function Bu(e){return Object.entries(e??{}).filter(([e,t])=>Lu.test(e)&&Pu(t)).map(([e,t])=>`  --astl-${e}: ${t};\n`).join(``)}function Vu(e){return Object.entries(e).filter(([e,t])=>Nu.has(e)&&Pu(t)).map(([e,t])=>`  ${e}: ${t};\n`).join(``)}var Hu=(e,t)=>t===``?``:`${e.join(`,
`)} {\n${t}}\n`;function Uu(e,t,n,r){let i=e=>`:host(${t}${e}) ${n}`,a=(e,t)=>t===``?``:`@media ${e} {\n${Hu([i(`[data-theme="auto"]`)],t)}}\n`,o=Bu(e.light),s=Bu(e.dark),c=[Hu([i(zu)],Bu(e.tokens)),Hu([i(`:not([data-theme])`),i(`[data-theme="light"]`)],o),a(`not all and (prefers-color-scheme: dark)`,o),Hu([i(`[data-theme="dark"]`)],s),a(`(prefers-color-scheme: dark)`,s)];for(let[n,i]of Object.entries(e.parts??{})){let e=Ru.test(n)?r(n):null;if(e!==null)for(let[n,r]of Object.entries(i))Lu.test(n)&&c.push(Hu([`:host(${t}${zu}) ${e}::part(${n})`],Vu(r)))}return c.join(``)}function Wu(e,t){let n=e.filter(e=>Lu.test(e.name)),r=n.filter(e=>e.scopes.includes(`document`)),i=n.filter(e=>e.scopes.includes(`component`)),a=e=>`[${Iu}="${e}"]`,o=r.length===0?`.root`:`.root:not(${r.map(e=>a(e.name)).join(`, `)})`,s=r.map(e=>Uu(e,`[style-template="${e.name}"]`,o,e=>`${o} ${e}`)),c=r.map(e=>{let t=`.root${a(e.name)}`;return Uu(e,``,t,e=>`${t} ${e}`)}),l=i.flatMap(e=>{let n=(e.components??t).filter(e=>Ru.test(e)),r=t=>`.canvas ${t}[style-template="${e.name}"]`;return n.map(t=>Uu(e,``,r(t),e=>e===t?r(t):null))}),u=(e,t)=>`@layer ${e} {\n${t.join(``)}}\n`;return[`@layer astl-default, astl-document, astl-component;
`,`@media (forced-colors: none) {
`,u(`astl-default`,s),u(`astl-document`,c),u(`astl-component`,l),`}
`,`@media (prefers-reduced-motion: reduce) {
`,`.root,
.canvas [style-template] {
  --astl-duration-fast: 0ms;
  --astl-duration-normal: 0ms;
}
`,`}
`].join(``)}var Gu=null,Ku=-1;function qu(){return Gu??=new CSSStyleSheet,Ku!==Z.version&&(Gu.replaceSync(Wu([...Z.styleTemplates.values()],[...Z.elements.keys()])),Ku=Z.version),Gu}function Ju(){Gu!==null&&qu()}var Yu=class extends Error{code;constructor(e){super(e),this.name=`LoadError`,this.code=e}};async function Xu(e){let t=globalThis.crypto?.subtle;if(t===void 0)return null;let n=await t.digest(`SHA-256`,new TextEncoder().encode(e));return Array.from(new Uint8Array(n),e=>e.toString(16).padStart(2,`0`)).join(``)}function Zu(e){return Array.from(e.querySelectorAll(`[id]`)).filter(e=>e.localName.includes(`-`)).every(e=>ue(e.id))}var Qu=[`id`,`v`,`lang`,`dir`],$u=new Set,ed=/^[1-9]\d*$/;function td(e,t,n=ce,r=$u){let i=new Set(t),a=e.localName;for(let{name:t,value:o}of Array.from(e.attributes)){let s=r.has(t)&&!n(o,{tag:a,attribute:t});(t===`style`||!i.has(t)||s)&&e.removeAttribute(t)}}function nd(e,t){td(e,[...b,..._.img??[]],t,new Set([`src`]));for(let t of[`width`,`height`])ed.test(e.getAttribute(t)??`1`)||e.removeAttribute(t);return!e.getAttribute(`src`)||!e.hasAttribute(`alt`)?(e.remove(),!1):(e.replaceChildren(),e.setAttribute(`loading`,`lazy`),e.setAttribute(`decoding`,`async`),e.setAttribute(`referrerpolicy`,`no-referrer`),!0)}function rd(e,t,n){td(e,b);for(let r of Array.from(e.childNodes)){if(r.nodeType===Node.TEXT_NODE)continue;let e=r;r.nodeType===Node.ELEMENT_NODE?e.localName===`img`?nd(e,t.urlPolicy):e.localName===`figcaption`?(td(e,b),id(e,t,!0,n)):e.remove():r.remove()}}function id(e,t,n,r=!n,i){let{manifests:a,urlPolicy:o}=t;for(let s of Array.from(e.childNodes)){if(s.nodeType===Node.TEXT_NODE)continue;if(s.nodeType!==Node.ELEMENT_NODE){s.remove();continue}let e=s,c=e.localName,l=i&&ad(i,c);if(te.has(c))e.remove();else if(c===`astl-page`&&r&&!n)td(e,[...re,...ye]),id(e,t,!1);else if((c===`astl-columns`||c===`astl-column`)&&r&&!n)td(e,b),id(e,t,!1);else if(c===`img`)nd(e,o);else if(c===`figure`&&!n)rd(e,t,r);else if(g.has(c)||ae.has(c)&&!n){let a=d[c];td(e,[...b,..._[c]??[]],o,a===void 0?$u:new Set([a])),id(e,t,n,r,i)}else l?sd(e,l,t):r&&a.has(c)&&(!n||a.get(c).display===`inline`)?cd(e,a.get(c),t):c.includes(`-`)&&c!==`astl-doc`&&c!==`astl-page`?(td(e,Qu),e.replaceChildren()):(id(e,t,n,r,i),e.replaceWith(...Array.from(e.childNodes)))}}var ad=(e,t)=>e.children.find(e=>e.tag===t&&e.visibility===`public`);function od(e,t,n,r=[]){let i=t.filter(e=>e.visibility!==`private`);td(e,[...b,...i.map(e=>e.name),...r],n.urlPolicy,new Set(i.filter(e=>e.type===`url`).map(e=>e.name)))}function sd(e,t,n){od(e,t.attributes,n),t.content===`text`?e.textContent=e.textContent??``:id(e,n,!0)}function cd(e,t,n){if(od(e,a(t),n,t.graded?ye:[]),t.content===`flow`)id(e,n,!1,!1,t);else for(let r of Array.from(e.childNodes)){if(r.nodeType===Node.TEXT_NODE)continue;let e=ad(t,r.localName);r.nodeType!==Node.ELEMENT_NODE||e===void 0?r.remove():sd(r,e,n)}}function ld(e){let t=document.createElement(`template`);t.innerHTML=se(e);let n=Array.from(t.content.children),r=n[0];if(n.length!==1||r===void 0||r.localName!==`astl-doc`)throw new Yu(`view_invalid`);for(let e of Array.from(t.content.childNodes))e!==r&&e.remove();return t.content}function ud(e){return new Set(Array.from(e.querySelectorAll(`*`),e=>e.localName).filter(e=>e.includes(`-`)&&e!==`astl-columns`&&e!==`astl-column`))}function dd(e){return e.querySelector(ye.map(e=>`[${e}]`).join())!==null}function fd(e){return e.firstElementChild?.getAttribute(`kind`)===`book`}function pd(e){return e.querySelector(`[${h}],${ee}`)!==null}function md(e,t,n=ce){let r=e.firstElementChild;return td(r,m),id(r,{manifests:t,urlPolicy:n},!1),e}var hd=`astl:snapshot:`,gd=300,_d=[`correct`,`partial`,`incorrect`,`empty`],vd=[5,1],yd=[`light`,`dark`,`hc`,`auto`],bd={done:x`<svg class="segment-icon" data-icon="done" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <circle cx="10" cy="10" r="7" fill="currentColor" stroke="currentColor" stroke-width="2.5" />
  </svg>`,partial:x`<svg class="segment-icon" data-icon="partial" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2.5" />
    <path d="M3 10a7 7 0 0 0 14 0z" fill="currentColor" />
  </svg>`,none:C};function xd(e,t){let n={};for(let r of t){let t=e[r];t!==void 0&&(n[r]=t)}return n}function Sd(e,t){if(e instanceof o)return e.problem.code;if(e instanceof Yu)return e.code;let n=e?.code;return typeof n==`string`&&n!==``?n:t}function Cd(e){let t=Math.ceil(e/1e3),n=e=>String(e).padStart(2,`0`);return`${n(Math.floor(t/60))}:${n(t%60)}`}var wd=class extends T{static properties={view:{attribute:!1},policy:{attribute:!1},checker:{attribute:!1},snapshot:{attribute:!1},locale:{},src:{},integrity:{},endpoint:{},theme:{},styleTemplate:{attribute:e,reflect:!0},persist:{type:Boolean}};static styles=Fu;#e=`loading`;#t=0;#n=null;#r=null;#i=null;#a=null;#o=null;#s=null;#c=null;#l=[];#u=[];#d=null;#f=null;#p=!1;#m=null;#h=[];#g=null;#_=null;#v=null;#y=null;#b=null;#x=!1;#S;#C;#w=new Set;#T=!1;#E=null;#D={check:e=>this.#he().check(e),submit:e=>this.#he().submit(e)};constructor(){super(),this.view=``,this.policy=l,this.checker=null,this.snapshot=null,this.locale=null,this.src=null,this.integrity=null,this.endpoint=null,this.theme=`auto`,this.styleTemplate=null,this.persist=!1}get state(){return this.#e}get viewHash(){return this.#r}get page(){return this.#o?.page??0}async load(e){e.policy!==void 0&&(this.policy=e.policy),e.checker!==void 0&&(this.checker=e.checker),e.snapshot!==void 0&&(this.snapshot=e.snapshot),this.view=e.view,await this.#G(e.view)}async check(e){let t=this.#o;if(t===null)return null;if(this.#b=null,this.#me()===null)return this.#re(`no_checker`),null;try{return await(e===void 0?t.check():t.checkElement(e))}catch(e){return this.#re(Sd(e,`internal_error`)),null}}async submit(){let e=this.#o;if(e===null)return null;if(this.#b=null,this.#x=!1,this.#me()===null)return this.#re(`no_checker`),null;try{let t=await e.submit();return await this.updateComplete,this.#Se(`.result`)?.focus(),t}catch(e){return this.#re(Sd(e,`internal_error`)),null}}goTo(e){return this.#o?.goTo(e)??!1}next(){return this.#o?.goTo(this.#$(1))??!1}previous(){return this.#o?.goTo(this.#$(-1))??!1}reset(){return this.#o?.reset()??!1}getAnswers(){return this.#o?.answers??{}}setAnswers(e){let t=this.#o;if(t===null||t.readOnly)return;let n={},r=[];for(let{element:t}of this.#l){let i=xd(e,t.slotIds);if(Object.keys(i).length===0)continue;t.setAnswers(i);let a=t.getAnswers();for(let e of t.slotIds)n[e]=a[e]??``;r.push(t)}let i=t.setAnswers(n);for(let e of r)e.slotIds.some(e=>e in i)&&(e.feedback=null);this.requestUpdate()}getSnapshot(){return this.#o?.snapshot(this.#ie())??null}connectedCallback(){super.connectedCallback(),this.#fe(),this.#m?.observe(this),this.#H()}createRenderRoot(){let e=super.createRenderRoot();return xe&&e instanceof ShadowRoot&&(e.adoptedStyleSheets=[...e.adoptedStyleSheets,qu()]),e}disconnectedCallback(){super.disconnectedCallback(),this.#oe(),this.#fe(),this.#m?.disconnect()}firstUpdated(){this.#Se(`.canvas`)?.addEventListener(Ve.change,e=>{let t=e.detail;t?.answers&&this.#o?.setAnswers(t.answers),this.requestUpdate()})}updated(e){if(e.has(`theme`)&&(this.dataset.theme=this.#be()),e.has(`view`)&&this.view!==``&&this.view!==this.#n){this.#G(this.view).catch(()=>void 0);return}if(e.has(`src`)&&e.get(`src`)!==void 0&&this.src&&this.view===``){this.#W(this.src).catch(()=>void 0);return}let t=this.#o,n=e.has(`policy`)&&t!==null&&t.policy!==this.policy,r=e.has(`locale`)&&t!==null&&this.#a!==this.#ye();(n||r)&&this.#n!==null&&this.#G(this.#n,this.getSnapshot(),this.#g).catch(()=>void 0)}render(){let e=this.#ye(),t=this.#ve().translator(e,pu),n=this.#o;return x`<div
      class="root"
      part="player"
      lang=${e}
      dir=${ge(e)}
      data-style-template=${this.#i??C}
      ?data-spread=${this.#p}
      aria-busy=${this.#e===`loading`?`true`:`false`}
    >
      ${this.#e===`loading`?x`<p class="status">${t(`loading`)}</p>`:C}
      ${this.#v===null?C:x`<p class="problem">${this.#V(t,this.#v)}</p>`}
      ${this.#y===null?C:x`<div class="problem-details" part="problem-details" role="alert">${this.#y}</div>`}
      ${n===null?C:this.#O(n,t)}
      <div class="canvas" part="canvas" tabindex="-1" ?hidden=${n===null}></div>
      ${n===null?C:this.#j(n,t)}
      ${this.#b===null?C:x`<p class="problem">${this.#V(t,this.#b)}</p>`}
      ${n===null?C:this.#F(n,t)}
      <div class="astl-vh live" aria-live="polite"></div>
    </div>`}#O(e,t){let n=e.pageCount>1,r=e.readOnly?null:e.timeLeft();return!n&&r===null?C:x`<div class="header" part="header">
      ${n?x`<p class="counter">${this.#k(e,t)}</p>
              <nav aria-label=${t(`progress.label`)}>
                <ol class="progress">
                  ${e.pages.map((n,r)=>this.#A(e,t,r))}
                </ol>
              </nav>`:C}
      ${r===null?C:x`<p class="timer">
              <span class="timer-label" id="timer-label">${t(`timer.label`)}</span>
              <span role="timer" aria-labelledby="timer-label">${Cd(r)}</span>
            </p>`}
    </div>`}#k(e,t){let[n,r]=this.#Q(e.page);return r>n?t(`page.counter.spread`,{from:n+1,to:r+1,total:e.pageCount}):t(`page.counter`,{n:n+1,total:e.pageCount})}#A(e,t,n){let r=this.#_e(n),[i,a]=this.#Q(e.page),o=n>=i&&n<=a?`step`:C,s=x`<span aria-hidden="true">${n+1}</span>${bd[r]}<span class="astl-vh"
        >${t(`progress.item`,{n:n+1,state:r})}</span
      >`,c=e.policy.navigation===`linear`&&!e.readOnly;return x`<li>
      ${c?x`<span class="segment" data-state=${r} aria-current=${o}>${s}</span>`:x`<button
              type="button"
              class="segment"
              data-state=${r}
              aria-current=${o}
              @click=${()=>this.goTo(n)}
            >
              ${s}
            </button>`}
    </li>`}#j(e,t){let n=e.response;if(n===null)return C;let r=n.result,i=`passed`in n?n.passed:null,a=r!==null&&this.#M(r),o=this.#N(t,n),s=r!==null&&!a&&o===null;return x`<section class="result" part="result" tabindex="-1" aria-labelledby="result-title">
      <h2 class="result-title" id="result-title">${t(`result.title`)}</h2>
      ${r===null?x`<p>${t(`result.submitted`)} ${t(`result.later`)}</p>`:x`${a?x`<p class="score">${this.#z(t,r)}</p>
                    <ul class="counts">
                      ${_d.filter(e=>r.counts[e]>0).map(e=>x`<li class="astl-verdict" data-verdict=${e}>
                            ${X(e)}<span>${t(`result.count`,{verdict:t(`verdict.${e}`),count:r.counts[e]})}</span>
                          </li>`)}
                    </ul>`:C}
              ${o===null?C:x`<p class="teacher">${o}</p>`}
              ${s?x`<p class="practice">${t(`result.practice`)}</p>`:C}
              ${i===null||!a?C:x`<p class="passed">${t(i?`result.passed`:`result.notPassed`)}</p>`}`}
    </section>`}#M(e){return e.max>0}#N(e,t){let n=this.#P();return n.slots===0||t.result===null?null:`submittedAt`in t?t.result.max===0?e(`result.teacher.sent`):e(`result.teacher.count`,{count:n.answered}):e(`result.teacher.unchecked`)}#P(){let e=this.#o?.answers??{},t=0,n=0;for(let{element:r,manifest:i}of this.#l){if(i.graded)continue;let a=i.slotKinds[0]??`open`;for(let i of r.slotIds){t++;let r=e[i]??``;r!==``&&Pe(r,a)&&n++}}return{slots:t,answered:n}}#F(e,t){let n=e.pageCount>1,r=this.#I(e,t);if(!n&&r===C)return C;let i=e.policy.navigation===`linear`&&!e.readOnly;return x`<div class="footer" part="footer">
      ${n?x`<div class="nav">
              ${i?C:x`<button
                      type="button"
                      class="button"
                      ?disabled=${!e.canGoTo(this.#$(-1))}
                      @click=${()=>this.previous()}
                    >
                      ${t(`nav.previous`)}
                    </button>`}
              <button type="button" class="button" ?disabled=${!e.canGoTo(this.#$(1))} @click=${()=>this.next()}>
                ${t(`nav.next`)}
              </button>
            </div>`:C}
      ${r}
    </div>`}#I(e,t){if(e.readOnly)return C;if(this.#x)return x`<div
        class="confirm"
        role="group"
        tabindex="-1"
        aria-labelledby="confirm-text"
        @keydown=${e=>{e.key===`Escape`&&this.#R()}}
      >
        <p id="confirm-text">${t(`confirm.empty`,{count:this.#ge()})}</p>
        <div class="actions">
          <button type="button" class="button" @click=${()=>this.#R()}>${t(`confirm.cancel`)}</button>
          <button type="button" class="button primary" @click=${()=>void this.submit()}>
            ${t(`confirm.submit`)}
          </button>
        </div>
      </div>`;if(e.policy.mode===`practice`){if(!this.#l.some(({element:e})=>e.slotIds.length>0))return e.result===null?x`<p class="practice-only">${t(`result.practice`)}</p>`:C;let n=e.checksLeft;return x`<div class="actions">
        ${n===null?C:x`<span class="hint">${t(`checks.left`,{count:n})}</span>`}
        ${e.result===null?C:x`<button type="button" class="button" @click=${()=>this.reset()}>${t(`action.reset`)}</button>`}
        <button
          type="button"
          class="button primary"
          aria-disabled=${e.canCheck()?C:`true`}
          @click=${()=>{e.canCheck()&&this.check()}}
        >
          ${t(`action.check`)}
        </button>
      </div>`}return e.policy.mode===`test`?x`<div class="actions">
        <button
          type="button"
          class="button primary"
          aria-disabled=${e.canSubmit()?C:`true`}
          @click=${()=>this.#L()}
        >
          ${t(`action.submit`)}
        </button>
      </div>`:C}#L(){this.#o?.canSubmit()&&(this.#ge()===0?this.submit():(this.#x=!0,this.requestUpdate(),this.updateComplete.then(()=>this.#Se(`.confirm`)?.focus())))}#R(){this.#x=!1,this.requestUpdate(),this.updateComplete.then(()=>this.#Se(`.actions .primary`)?.focus())}#z(e,t){return e(`result.score`,{score:Ke(t.score),max:Ke(t.max)})}#B(e){let t=this.#o?.response??null;if(t===null)return null;let n=t.result;if(n===null)return`${e(`result.submitted`)} ${e(`result.later`)}`;let r=this.#M(n),i=r?[e(`result.announce`,{score:this.#z(e,n)})]:[];for(let t of _d){let r=n.counts[t];r>0&&i.push(e(`result.countAnnounce`,{verdict:e(`verdict.${t}`),count:r}))}let a=this.#N(e,t);a===null?r||i.push(e(`result.practice`)):i.push(a);let o=`passed`in t?t.passed:null;return o!==null&&r&&i.push(e(o?`result.passed`:`result.notPassed`)),i.join(` `)}#V(e,t){let n=`error.${t}`,r=e(n);return r===n?e(`error.internal_error`):r}async#H(){if(document.readyState===`loading`&&await new Promise(e=>document.addEventListener(`DOMContentLoaded`,e,{once:!0})),await this.updateComplete,this.#t>0||this.view!==``)return;let e=this.querySelector(`astl-doc`);e===null?this.src&&await this.#W(this.src).catch(()=>void 0):await this.#U(e).catch(()=>void 0)}async#U(e){if(Zu(e))return this.#G(e.outerHTML);let t=this.#K(),n=Z.compileSource;if(n===null)throw this.#ne(`source_needs_compiler`);let r=e.getAttribute(`lang`)||e.parentElement?.closest(`[lang]`)?.getAttribute(`lang`)||document.documentElement.lang||``,i=document.createElement(`template`);i.innerHTML=e.outerHTML;let a=i.content.firstElementChild;r!==``&&a!==null&&!a.getAttribute(`lang`)&&a.setAttribute(`lang`,r);let o;try{o=await n(i.innerHTML,{lang:r,locale:this.#ye()})}catch(e){let n=e instanceof Error?e.message:typeof e==`string`?e:``;if(t===this.#t)throw this.#ne(Sd(e,`source_invalid`),n.trim()||null);return}t===this.#t&&await this.#G(o.view,void 0,o.checker)}async#W(e){let t=this.#K(),n;try{let t=await fetch(e);if(!t.ok)throw new Yu(`load_failed`);n=await t.text()}catch{if(t===this.#t)throw this.#ne(`load_failed`);return}if(t===this.#t){if(this.integrity!==null){let e=await Xu(n).catch(()=>null);if(t!==this.#t)return;if(e===null||e!==this.integrity.trim().toLowerCase())throw this.#ne(`integrity_mismatch`)}await this.#G(n)}}async#G(e,t,n){let r=this.#K();this.#n=e,this.#g=n??null;try{await this.#q(e,r,t)}catch(e){if(r===this.#t)throw this.#ne(Sd(e,`view_invalid`))}}#K(){return this.#oe(),this.#s?.(),this.#s=null,this.#c?.destroy(),this.#c=null,this.#o=null,this.#l=[],this.#u=[],this.#d=null,this.#f=null,this.#p=!1,this.#m?.disconnect(),this.#m=null,this.#h=[],this.#n=null,this.#r=null,this.#i=null,this.#v=null,this.#y=null,this.#b=null,this.#x=!1,this.#w.clear(),this.#T=!1,this.#Se(`.canvas`)?.replaceChildren(),this.#fe(),this.#te(`loading`),++this.#t}async#q(t,n,r){await this.updateComplete;let i=ld(t),a=pd(i)?Ee(()=>import(`./styled.DkMaTZxF.js`),__vite__mapDeps([0,1,2,3])).catch(e=>(console.error(e),null)):null,o=dd(i)?Ee(()=>import(`./help.Cw2t5D5t.js`),__vite__mapDeps([4,5,1,6,2])).catch(e=>(console.error(e),null)):null,s=fd(i)?Ee(()=>import(`./book.CY3Ijfan.js`),__vite__mapDeps([7,2])).catch(e=>(console.error(e),null)):null;try{await vu(ud(i))}catch(e){throw console.error(e),new Yu(`load_failed`)}let c=await a;if(n!==this.#t)return;Ju();let l=c?.takeStyles(i);c?.adoptStyledSheet(this.renderRoot),md(i,new Map([...Z.elements].map(([e,t])=>[e,t.manifest])),Z.urlPolicy);let u=await Xu(t).catch(()=>null);if(n!==this.#t)return;let d=this.#ye(),f=this.#ve(),p=f.translator(d,pu),m=document.importNode(i,!0);l!==void 0&&c?.applyStyles(l,i,m),customElements.upgrade(m);let h=m.firstElementChild;h.dir||=ge(h.lang||d);let g=Array.from(h.children).filter(e=>e.localName===`astl-page`);g.length===0&&g.push(h);let _=[];this.#J(h,_,()=>{let e=document.createElement(`span`);return e.className=`astl-notice`,e.setAttribute(`role`,`note`),e.lang=d,e.dir=ge(d),e.textContent=p(`unsupported`),e});let v=g.map((e,t)=>{if(g.length===1&&!e.getAttribute(`label`))return null;let n=document.createElement(`h2`);n.className=`astl-page-heading`,n.tabIndex=-1;let r=e.getAttribute(`label`);if(r)n.textContent=r;else{n.lang=d,n.classList.add(`astl-vh`);let e=document.createElement(`bdi`);e.textContent=p(`page.heading`,{n:t+1}),n.append(e)}return e.prepend(n),n}),ee=0,y=_.map(({element:e,manifest:t})=>{e.attach({locale:d,t:hu(f,d,t.messages),announce:e=>this.#xe(e),number:t.display===`inline`?++ee:0,seed:this.policy.seed});let n=g.findIndex(t=>t.contains(e));return{element:e,manifest:t,page:Math.max(0,n)}}),te=this.#Se(`.canvas`);if(te===null)throw new Yu(`view_invalid`);te.replaceChildren(m);let ne=r===void 0?this.snapshot??this.#le(u):r,b=au.restorable(ne,u);if(b!==null){let e={};for(let{element:t}of y){let n=xd(b.answers,t.slotIds);Object.keys(n).length>0&&t.setAnswers(n),Object.assign(e,xd(t.getAnswers(),t.slotIds))}b={...b,answers:e}}let re=new au({policy:this.policy,checker:this.#D,pages:g.map((e,t)=>({id:e.id||`page-${t+1}`,slotIds:y.filter(e=>e.page===t).flatMap(e=>[...e.element.slotIds])})),snapshot:b,viewHash:u});this.#o=re,this.#l=y,this.#u=g,this.#d=h,this.#h=v,this.#r=u,this.#i=h.getAttribute(e),this.#a=d;for(let{element:e}of y){let t=re.restored?b?.ui[e.id]:void 0;t!==void 0&&e.setUiState?.(t),e.disabled=re.readOnly}this.#s=re.subscribe(e=>this.#Y(e));let ie=await o;if(n!==this.#t)return;this.#c=ie?.mountHelp({controller:re,mounted:y,pages:g,locale:d,urlPolicy:Z.urlPolicy,root:this.renderRoot,checker:()=>this.#me(),check:e=>this.check(e),announce:e=>this.#xe(e)})??null;let ae=g.length>1?await s:null;if(n!==this.#t||(ae&&(this.#f=ae,ae.adoptBookSheet(this.renderRoot),this.#m=ae.watchSpread(this,e=>this.#ee(e))),this.#Z(re.page,!1),this.#te(re.state),this.#fe(),this.requestUpdate(),await this.updateComplete,await Promise.all(y.map(({element:e})=>e.updateComplete)),n!==this.#t))return;let oe={viewHash:u??``,pages:g.length,slots:y.reduce((e,{element:t})=>e+t.slotIds.length,0)};this.#Ce(Ve.ready,oe)}#J(e,t,n){for(let r of Array.from(e.children)){let e=r.localName;if(e===`astl-page`||e===`astl-columns`||e===`astl-column`||!e.includes(`-`)){this.#J(r,t,n);continue}let i=Z.elements.get(e),a=Number.parseInt(r.getAttribute(`v`)??`1`,10);i&&r instanceof i.element&&!(a>i.manifest.version)?t.push({element:r,manifest:i.manifest}):r.replaceWith(n())}}#Y(e){switch(e.type){case`state`:this.#te(e.state);for(let{element:e}of this.#l)e.disabled=this.#o?.readOnly??!0;this.#fe();break;case`answers`:this.#ae();break;case`page`:this.#Z(e.index,!0,e.previous),this.#Ce(Ve.page,{index:e.index,count:this.#u.length,id:this.#o?.pages[e.index]?.id??``}),this.#ae();break;case`result`:this.#X(),this.#Ce(Ve.result,e.response),this.#ae();break;case`element`:this.#X(e.id,e.response),this.#ae();break;case`reset`:for(let{element:e}of this.#l)e.setAnswers(Object.fromEntries(e.slotIds.map(e=>[e,``]))),e.feedback=null,e.solution=null;this.#de(),this.#Z(0,!0),this.#ae()}this.requestUpdate()}#X(e,t){let n=this.#o;if(n===null)return;let r=t??n.response,i=r?.result??null,a=n.solution,o=new Map(i?.groups.map(e=>[e.id,e.verdict])??[]);for(let{element:t}of this.#l)if(e===void 0||t.id===e){if(i===null)t.feedback=null;else{let e={};for(let n of t.slotIds){let t=i.slots[n];t!==void 0&&(e[n]=t)}let n=o.get(t.id)??null,a=t.groupIds?.flatMap(e=>{let t=o.get(e);return t===void 0?[]:[[e,t]]}),s={message:r?.feedback?.[t.id]??null,explanation:r?.explanations?.[t.id]??null};t.feedback=a===void 0?{slots:e,group:n,...s}:{slots:e,group:n,groups:Object.fromEntries(a),...s}}e===void 0&&(t.solution=a===null?null:xd(a,t.slotIds),t.disabled=n.readOnly)}let s=e===void 0?this.#B(this.#ve().translator(this.#ye(),pu)):null;s!==null&&this.#xe(s)}#Z(e,t,n){let[r,i]=this.#Q(e);this.#u.forEach((e,t)=>{e.localName===`astl-page`&&(e.hidden=t<r||t>i)}),n!==void 0&&this.#p&&this.#Q(n)[0]!==r&&this.#f?.turn(this.#u.slice(r,i+1),n<e?1:-1,this.#d?.dir===`rtl`),t&&(this.#h[e]??this.#Se(`.canvas`))?.focus()}#Q(e){if(!this.#p)return[e,e];let t=e-e%2;return[t,Math.min(t+1,this.#u.length-1)]}#$(e){let t=this.#o?.page??0;return this.#p?this.#Q(t)[0]+2*e:t+e}#ee(e){e!==this.#p&&(this.#p=e,this.#Z(this.#o?.page??0,!1),this.requestUpdate())}#te(e){let t=this.#e;e!==t&&(this.#e=e,this.#Ce(Ve.state,{state:e,previous:t}),this.requestUpdate())}#ne(e,t=null){this.#v=e,this.#y=t,this.#te(`error`);let n=this.#V(this.#ve().translator(this.#ye(),pu),e);return this.#xe(n),this.#Ce(Ve.error,{code:e,message:n}),new Yu(e)}#re(e){this.#b=e;let t=this.#V(this.#ve().translator(this.#ye(),pu),e);this.#xe(t),this.#Ce(Ve.error,{code:e,message:t}),this.requestUpdate()}#ie(){let e={};for(let{element:t}of this.#l){let n=t.getUiState?.();n!==void 0&&(e[t.id]=n)}return e}#ae(){clearTimeout(this.#S),this.#S=setTimeout(()=>this.#se(),gd)}#oe(){this.#S!==void 0&&(clearTimeout(this.#S),this.#se())}#se(){this.#S=void 0;let e=this.getSnapshot();e!==null&&(this.#ue(e),this.#Ce(Ve.snapshot,e))}#ce(e){return this.persist&&e!==null?`${hd}${e}`:null}#le(e){let t=this.#ce(e);if(t===null)return null;try{let n=localStorage.getItem(t),r=n===null?null:JSON.parse(n);return Xe(r)&&r.viewHash===e?r:null}catch{return null}}#ue(e){let t=this.#ce(e.viewHash);if(t===null)return;let n=Object.keys(e.answers).length===0&&e.page===0&&!e.submitted;try{n?localStorage.removeItem(t):localStorage.setItem(t,JSON.stringify(e))}catch{}}#de(){let e=this.#ce(this.#r);if(e!==null)try{localStorage.removeItem(e)}catch{}}#fe(){let e=this.#e,t=this.isConnected&&this.#o?.policy.deadline!=null&&(e===`ready`||e===`active`||e===`checking`);t&&this.#C===void 0&&(this.#C=setInterval(()=>this.#pe(),1e3)),!t&&this.#C!==void 0&&(clearInterval(this.#C),this.#C=void 0)}#pe(){let e=this.#o,t=e?.timeLeft()??null;if(e===null||t===null)return;let n=this.#ve().translator(this.#ye(),pu),r=vd.filter(e=>t<=e*6e4);if(t>0&&r.length>0&&!this.#w.has(Math.min(...r))){for(let e of r)this.#w.add(e);this.#xe(n(`timer.minutes`,{minutes:Math.ceil(t/6e4)}))}t===0&&!this.#T&&e.canSubmit()&&(this.#T=!0,this.#xe(n(`timer.expired`)),this.submit()),this.requestUpdate()}#me(){return this.#g===null?this.checker===null?this.endpoint?(this.#_?.endpoint!==this.endpoint&&(this.#_={endpoint:this.endpoint,checker:uu({endpoint:this.endpoint})}),this.#_.checker):null:this.checker:this.#g}#he(){let e=this.#me();if(e===null)throw new Yu(`no_checker`);return e}#ge(){let e=0;for(let{element:t,manifest:n}of this.#l){if(!n.graded)continue;let r=t.units();e+=Math.max(0,r.total-r.answered)}return e}#_e(e){let t=0,n=0;for(let{element:r,page:i}of this.#l){if(i!==e)continue;let a=r.units();t+=a.answered,n+=a.total}return t>=n?`done`:t===0?`none`:`partial`}#ve(){if(this.#E?.version!==Z.version){let e=[...mu,...[...Z.elements.values()].flatMap(e=>e.messages),...Z.catalogs];this.#E={version:Z.version,i18n:t({catalogs:e})}}return this.#E.i18n}#ye(){let e=this.locale?[this.locale]:this.lang?[this.lang]:[...navigator.languages??[],navigator.language].filter(e=>!!e);return n(e,this.#ve().locales(pu),`en`)}#be(){let e=this.theme;return e!==null&&yd.includes(e)?e:`auto`}#xe(e){let t=this.#Se(`.live`);t!==null&&eu(t,e)}#Se(e){return this.renderRoot?.querySelector(e)??null}#Ce(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t,bubbles:!0,composed:!0}))}},Td=`astl-player`;function Ed(e){let t=e.registry??customElements,n=new Map,r=(e,r)=>{let i=n.get(e)??t.get(e);if(i!==void 0&&i!==r)throw Error(`<${e}> is already defined by another class`);n.set(e,r)},a=e=>Error(`<${e}> is already registered by another entry`);r(Td,wd);let o=[],s=new Map;for(let t of e.elements)if(gu(t)){let e=String(t.tag);if(!pe.test(e)||e===Td)throw TypeError(`Lazy element <${e}>: the tag must be a lowercase custom element name`);let r=s.get(e)??Z.lazy.get(e)?.load;if(r===t.load)continue;if(r!==void 0||n.has(e)||Z.elements.has(e))throw a(e);s.set(e,t.load)}else{let e=t.manifest.tag;if(s.has(e)||Z.lazy.has(e))throw a(e);r(e,t.element),o.push(t)}let c=new Map;for(let t of e.styleTemplates??[]){let e=String(t?.name);if(!i.test(e))throw TypeError(`Style template "${e}": the name must be lowercase kebab-case`);if(!u(t))throw TypeError(`Style template "${e}" needs a version, scopes, messages and string values`);let n=c.get(t.name)??Z.styleTemplates.get(t.name);if(n!==void 0&&n!==t)throw Error(`Style template "${t.name}" is already registered`);c.set(t.name,t)}if(e.urlPolicy!==void 0&&typeof e.urlPolicy!=`function`)throw TypeError(`urlPolicy must be a function`);for(let[e,r]of n)t.get(e)===void 0&&t.define(e,r);for(let e of o)Z.elements.set(e.manifest.tag,e);for(let[e,n]of s)Z.lazy.set(e,{load:n,registry:t});for(let[e,t]of c)Z.styleTemplates.set(e,t);e.catalogs&&Z.catalogs.push(...e.catalogs),e.compileSource&&(Z.compileSource=e.compileSource),e.urlPolicy&&(Z.urlPolicy=p(e.urlPolicy)),Z.version++,Ju()}function Dd(e){return{locale:`en`,t:hu(t({catalogs:[...mu,...e.messages]}),`en`,e.manifest?.messages??`astl.player`),announce:e=>eu(nu(),e),number:0,seed:null}}function Od(e){let t=2166136261;for(let n=0;n<e.length;n++)t^=e.charCodeAt(n),t=Math.imul(t,16777619);return t>>>0}function kd(e){let t=e;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Ad(e,t){let n=kd(Od(t)),r=[...e];for(let e=r.length-1;e>0;e--){let t=Math.floor(n()*(e+1));[r[e],r[t]]=[r[t],r[e]]}return r}var Q=class extends T{static manifest=null;static messages=[];static properties={feedback:{attribute:!1},solution:{attribute:!1},disabled:{type:Boolean}};#e=null;#t=(e,t)=>this.t(e,t);constructor(){super(),this.feedback=null,this.solution=null,this.disabled=!1,this.addController({hostUpdated:()=>this.#n()})}connectedCallback(){this.closest(`astl-player`)===null&&super.connectedCallback()}get context(){return this.#e??=Dd(this.constructor),this.#e}attach(e){this.#e=e,this.requestUpdate()}t(e,t){return this.context.t(e,t)}announce(e){this.context.announce(e)}get uiLanguage(){let e=this.context.locale;return{lang:e,dir:ge(e)}}get contentLang(){return this.closest(`[lang]`)?.getAttribute(`lang`)??``}emitChange(e){let t=this.feedback;if(t){let n={...t.slots};for(let t of Object.keys(e))delete n[t];this.feedback={slots:n,group:null}}this.dispatchEvent(new CustomEvent(Ve.change,{detail:{answers:e},bubbles:!0,composed:!0}))}slotVerdict(e){return this.feedback?.slots[e]??null}get groupVerdict(){return this.feedback?.group??null}renderVerdict(e,t={}){return e===null?C:Ql(e,this.#t,{part:`verdict`,...this.uiLanguage,...t})}renderGroupVerdict(e=this.groupVerdict){return e===null?C:x`<p class="group-verdict" part="verdict" data-verdict=${e}>
          ${Ql(e,this.#t,this.uiLanguage)}
        </p>`}childElements(e){return Array.from(this.children).filter(t=>t.localName===e&&t.id!==``)}#n(){let e=this.shadowRoot;if(e?.slotAssignment!==`manual`)return;let t=Array.from(this.children);for(let n of e.querySelectorAll(`slot`)){let{tag:e,...r}=n.dataset,[i]=Object.values(r),a=t.find(t=>e===void 0?i!==``&&t.id===i:t.localName===e);n.assign(...a===void 0?[]:[a])}}shuffled(e){let t=this.context.seed;return t===null?e:Ad(e,`${t}:${this.id}`)}attributeSpec(e){let t=this.constructor.manifest;return t?a(t).find(t=>t.name===e):void 0}stringAttribute(e){let t=this.attributeSpec(e),n=this.getAttribute(e),r=t?.default===void 0?null:String(t.default);return n===null||t?.type===`enum`&&!(t.values??[]).includes(n)?r:n}numberAttribute(e){let t=this.attributeSpec(e),n=typeof t?.default==`number`?t.default:null,r=this.getAttribute(e);if(r===null||r.trim()===``)return n;let i=Number(r);return!Number.isFinite(i)||t?.type===`integer`&&!Number.isInteger(i)||t?.min!==void 0&&i<t.min||t?.max!==void 0&&i>t.max?n:i}booleanAttribute(e){return this.hasAttribute(e)}},jd=class extends Q{static properties={value:{state:!0}};constructor(){super(),this.value=``}get slotIds(){return this.id===``?[]:[this.id]}getAnswers(){return this.id===``||this.value===``?{}:{[this.id]:this.value}}setAnswers(e){let t=e[this.id];t!==void 0&&(this.value=t)}units(){return{answered:this.value.trim()===``?0:1,total:1}}updateValue(e){e!==this.value&&(this.value=e,this.emitChange({[this.id]:e}))}get verdict(){return this.slotVerdict(this.id)??this.groupVerdict}get solutionValue(){return this.solution?.[this.id]??null}},Md={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Nd=e=>(...t)=>({_$litDirective$:e,values:t}),Pd=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}},{I:Fd}=Ce,Id=e=>e,Ld=e=>e.strings===void 0,Rd=()=>document.createComment(``),zd=(e,t,n)=>{let r=e._$AA.parentNode,i=t===void 0?e._$AB:t._$AA;if(n===void 0)n=new Fd(r.insertBefore(Rd(),i),r.insertBefore(Rd(),i),e,e.options);else{let t=n._$AB.nextSibling,a=n._$AM,o=a!==e;if(o){let t;n._$AQ?.(e),n._$AM=e,n._$AP!==void 0&&(t=e._$AU)!==a._$AU&&n._$AP(t)}if(t!==i||o){let e=n._$AA;for(;e!==t;){let t=Id(e).nextSibling;Id(r).insertBefore(e,i),e=t}}}return n},Bd=(e,t,n=e)=>(e._$AI(t,n),e),Vd={},Hd=(e,t=Vd)=>e._$AH=t,Ud=e=>e._$AH,Wd=e=>{e._$AR(),e._$AA.remove()},Gd=Nd(class extends Pd{constructor(e){if(super(e),e.type!==Md.PROPERTY&&e.type!==Md.ATTRIBUTE&&e.type!==Md.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Ld(e))throw Error("`live` bindings can only contain a single expression")}render(e){return e}update(e,[t]){if(t===Se||t===C)return t;let n=e.element,r=e.name;if(e.type===Md.PROPERTY){if(t===n[r])return Se}else if(e.type===Md.BOOLEAN_ATTRIBUTE){if(!!t===n.hasAttribute(r))return Se}else if(e.type===Md.ATTRIBUTE&&n.getAttribute(r)===t+``)return Se;return Hd(e),t}});function Kd(e,t,n){let r=e.key;return t!==`inline`&&(r===`ArrowDown`||r===`ArrowUp`)?r===`ArrowDown`?1:-1:t===`block`||r!==`ArrowRight`&&r!==`ArrowLeft`?0:r===`ArrowRight`==(getComputedStyle(n).direction!==`rtl`)?1:-1}var qd=class{#e;#t;#n=null;#r=null;#i=null;#a=null;#o=null;#s=null;#c=!1;#l=!1;constructor(e,t){this.#e=e,this.#t=t,e.addController(this)}get picked(){return this.#n}get target(){return this.#r}get dragging(){return this.#a}get over(){return this.#o}touchmove={handleEvent:e=>{this.#s?.dragging&&e.cancelable&&e.preventDefault()},passive:!1};hostDisconnected(){this.reset(),this.#h()}hostUpdate(){this.#e.disabled&&(this.#n!==null||this.#s!==null)&&this.reset()}pick(e){let t=this.#t.current(e);this.#n=e,this.#r=null,this.#i=t,this.#C(`pick`,e,t,t),this.#w(e)}put(e){let t=this.#n;t===null||this.#e.disabled||(this.#t.preview!==`live`&&e===this.#t.current(t)?this.cancel():this.#y(t,e))}cancel(){this.#b(!0)}reset(){this.#S(),this.#n=null,this.#r=null,this.#T()}click(e,t,n){if(!this.tap(e)||this.#e.disabled)return;let r=this.#n;r===null?this.pick(t):n===void 0?r===t?this.put(this.#r??this.#t.current(t)):this.pick(t):this.put(n)}tap(e){return!this.#c||e.detail===0||(this.#h(),!1)}keydown(e,t){if(this.#e.disabled)return!1;if(e.repeat&&(e.key===`Enter`||e.key===` `))return e.preventDefault(),!0;if(e.altKey||e.ctrlKey||e.metaKey||this.#n!==t)return!1;let n=this.#t,r=n.destinations(t),i=r.length,a=Math.max(0,r.indexOf(this.#r??n.current(t))),o=Kd(e,n.axis??`both`,this.#e),s;if(o!==0)s=n.wrap?(a+o+i)%i:Math.min(Math.max(a+o,0),i-1);else if(e.key===`Home`)s=0;else if(e.key===`End`)s=i-1;else return!1;e.preventDefault();let c=r[s];if(s!==a&&c!==void 0){let e=this.#i??c;this.#r=c,this.#i=c,this.#C(`target`,t,c,e),this.#w(t)}return!0}pointerdown(e,t){this.#S(),this.#h();let n=this.#t,r=e.pointerType===`touch`,i=n.handle;if(this.#e.disabled||!e.isPrimary||e.button!==0||r&&i&&!e.composedPath().some(e=>e instanceof Element&&e.matches(i)))return;let a=e.currentTarget,o={item:t,pointer:e.pointerId,x:e.clientX,y:e.clientY,box:n.box?a.closest(n.box):null,armed:!r||!n.hold,dragging:!1};if(this.#s=o,this.#D(`addEventListener`),!o.armed)o.timer=setTimeout(()=>{this.#s===o&&!this.#e.disabled&&this.#v(o)},n.hold);else if(!r)try{a.setPointerCapture(e.pointerId)}catch{}}#u=e=>{let t=this.#s;if(t===null||e.pointerId!==t.pointer)return;if(!(e.buttons&1)){this.#f(e);return}let n=e.clientX-t.x,r=e.clientY-t.y,i=Math.hypot(n,r)>=6;if(!t.armed){i&&this.#S();return}if(!t.dragging){if(!i)return;this.#v(t)}e.preventDefault(),t.box!==null&&(t.box.style.translate=`${n}px ${r}px`);let a=this.#t.at(e.clientX,e.clientY,t.item);a!==this.#o&&(this.#o=a,this.#e.requestUpdate()),this.#t.preview===`live`&&a!==null&&a!==this.#r&&(this.#r=a,this.#w(t.item))};#d=e=>{let t=this.#s;if(t===null||e.pointerId!==t.pointer)return;let n=this.#o;if(this.#S(),!t.dragging)return;let r=t.item,i=this.#t.current(r);this.#t.preview===`live`?this.#y(r,this.#r??i):n!==null&&n!==i?this.#y(r,n):this.#b(!1)};#f=e=>{let t=this.#s;t!==null&&e.pointerId===t.pointer&&(this.#S(),t.dragging&&this.#t.preview===`live`&&this.#b(!0))};#p=e=>{this.#s!==null&&e.preventDefault()};#m=e=>{!this.#s?.dragging&&!this.#O(e.composedPath())&&this.#x()};#h=()=>{this.#c=!1,document.removeEventListener(`pointerdown`,this.#h,!0)};#g=e=>{this.#O(e.composedPath())||this.#x()};#_=e=>{e.key===`Escape`&&(e.preventDefault(),e.stopPropagation(),this.#S(),this.#b(!0))};#v(e){e.armed=!0,e.dragging=!0,this.#a=e.item,this.#t.preview===`live`&&this.#n!==e.item&&(this.#b(!1),this.#n=e.item,this.#r=null,this.#i=this.#t.current(e.item)),this.#w(e.item)}#y(e,t){let n=(e===this.#n?this.#i:null)??this.#t.current(e);this.#n=null,this.#r=null,this.#t.commit(e,t),this.#C(`put`,e,t,n),this.#w(e)}#b(e){let t=this.#n;if(t===null)return;let n=this.#t.current(t),r=this.#i??n;this.#n=null,this.#r=null,e&&this.#C(`cancel`,t,n,r),this.#w(t)}#x(){let e=this.#n,t=this.#r;e!==null&&(this.#t.leave===`drop`&&t!==null&&t!==this.#t.current(e)?this.#y(e,t):this.#b(!1))}#S(){let e=this.#s;e!==null&&(clearTimeout(e.timer),e.box?.style.removeProperty(`translate`),this.#D(`removeEventListener`),e.dragging&&(this.#c=!0,document.addEventListener(`pointerdown`,this.#h,!0)),this.#s=null,this.#a=null,this.#o=null,this.#T())}#C(e,t,n,r){this.#e.context.announce(this.#t.say(e,t,n,r))}#w(e){this.#t.changed?.(e),this.#T()}#T(){this.#E(),this.#e.requestUpdate()}#E(){let e=this.#e.isConnected&&(this.#n!==null||this.#a!==null);if(e===this.#l)return;this.#l=e;let t=e?`addEventListener`:`removeEventListener`;document[t](`pointerdown`,this.#g,!0),document[t](`keydown`,this.#_,!0),document[t](`focusin`,this.#m,!0)}#D(e){document[e](`pointermove`,this.#u),document[e](`pointerup`,this.#d),document[e](`pointercancel`,this.#f),document[e](`lostpointercapture`,this.#f),document[e](`contextmenu`,this.#p)}#O(e){return[this.#e,...this.#t.parts?.()??[]].some(t=>e.includes(t))}},Jd=class{#e;#t;#n=0;#r=!1;#i=!1;constructor(e,t){this.#e=e,this.#t=t,e.addController(this),e.addEventListener(`pointerdown`,()=>{this.#i=!0},{capture:!0}),e.addEventListener(`keydown`,()=>{this.#i=!1},{capture:!0})}get active(){return this.#n}tabIndex(e){return e===this.#n?0:-1}focus(e){let t=this.#e,n=t.shadowRoot;this.#n=e,this.#r=n?n.activeElement!==null:t.contains(document.activeElement),t.requestUpdate()}keydown(e,t=this.#n){let n=this.#t,r=n.count(),i=e.key,a=n.axis===`grid`&&(i===`Home`||i===`End`);if(r===0||e.altKey||e.metaKey||e.ctrlKey&&!a)return!1;let o=null;if(n.axis!==`grid`){let a=Kd(e,n.axis,this.#e);a===0?i===`Home`?o=0:i===`End`&&(o=r-1):o=n.wrap?(t+a+r)%r:Math.min(Math.max(t+a,0),r-1)}else{let a=Math.max(1,n.columns??1),s=t%a,c=t-s,l=Math.min(c+a,r)-1,u=s+Math.floor((r-1-s)/a)*a,d=Kd(e,`inline`,this.#e),f=Kd(e,`block`,this.#e),p=(i===`PageDown`?1:i===`PageUp`?-1:0)*(n.page??5);if(d!==0)o=n.wrap?(t+d+r)%r:Math.min(Math.max(t+d,c),l);else if(f!==0){let e=t+f*a;o=e>=0&&e<r?e:n.wrap?f>0?s:u:t}else p===0?i===`Home`?o=e.ctrlKey?0:c:i===`End`&&(o=e.ctrlKey?r-1:l):o=Math.min(Math.max(t+p*a,s),u)}return o!==null&&(e.preventDefault(),this.focus(o),!0)}hostUpdate(){this.#n=Math.max(0,Math.min(this.#n,this.#t.count()-1))}hostUpdated(){if(!this.#r)return;this.#r=!1;let e=this.#t.item(this.#n);e!==null&&(this.#e.shadowRoot??document).activeElement!==e&&(e.focus(),this.#i||e.scrollIntoView({block:`nearest`,inline:`nearest`}))}},Yd={tag:`astl-audio`,version:1,display:`block`,graded:!1,attributes:[{name:`label`,type:`string`,visibility:`public`},{name:`src`,type:`url`,visibility:`public`,required:!0}],children:[{tag:`astl-transcript`,visibility:`public`,content:`text`,min:0,max:1,attributes:[]}],scoring:null,variants:null,slotKinds:[],issues:[`AUDIO_TRANSCRIPT_EMPTY`],messages:`astl.audio`,a11y:{pattern:`the browser's audio player, labelled by the title; the transcript is a native disclosure (details and summary)`,keys:[`Tab`,`Enter`,`Space`]},cssParts:[`audio`,`title`,`player`,`transcript`]},Xd={AUDIO_TRANSCRIPT_EMPTY:`Audio {id} has an empty transcript. Write what is said, or remove the transcript.`,"editor.label":`Audio`,"editor.title":`Title (optional)`,"editor.titleHelp":`Shown above the player. It also names the player for screen readers.`,"editor.src":`Sound file`,"editor.srcHelp":`An mp3 file plays in every browser.`,"editor.transcript":`Transcript`,"editor.transcriptHelp":`What is said, as plain text: each line stays a line. Students open it under the player.`,"template.label":`Title of the recording`,"template.transcript":`Type what is said in the recording.`},Zd={AUDIO_TRANSCRIPT_EMPTY:`Nagranie {id} ma pustą transkrypcję. Wpisz, co słychać w nagraniu, albo usuń transkrypcję.`,"editor.label":`Nagranie`,"editor.title":`Tytuł (opcjonalnie)`,"editor.titleHelp":`Widoczny nad odtwarzaczem. Nazywa też odtwarzacz dla czytników ekranu.`,"editor.src":`Plik dźwiękowy`,"editor.srcHelp":`Plik mp3 odtwarza się w każdej przeglądarce.`,"editor.transcript":`Transkrypcja`,"editor.transcriptHelp":`To, co słychać, jako zwykły tekst: każdy wiersz zostaje wierszem. Uczniowie otwierają ją pod odtwarzaczem.`,"template.label":`Tytuł nagrania`,"template.transcript":`Wpisz, co słychać w nagraniu.`},Qd={"ui.transcript":`Transcript`},$d={"ui.transcript":`Transkrypcja`},ef=`astl.audio`,tf=[{namespace:ef,locale:`en`,messages:{...Qd,...Xd}},{namespace:ef,locale:`pl`,messages:{...$d,...Zd}}],nf=E({audioDefinition:()=>sf}),rf=`astl-transcript`;function af(e,t){let n=G(e,`id`)??``;for(let r of K(e,rf))q(r).trim()===``&&t.report(`AUDIO_TRANSCRIPT_EMPTY`,{id:n},{child:r})}var of=e=>e.split(`
`).map(e=>e.trim()).join(`
`).trim(),sf={manifest:Yd,messages:tf,validate:af,slots:()=>[],toView(e,t){let n=J(e,Yd,t),r=n.children.map(e=>e.type===`element`&&e.tag===rf?D(e.tag,e.attrs,[Ie(of(q(e)))]):e);return D(n.tag,n.attrs,r)}},cf={tag:`astl-callout`,version:1,display:`block`,graded:!1,attributes:[{name:`kind`,type:`enum`,values:[`tip`,`info`,`warning`],default:`info`,visibility:`public`}],content:`flow`,children:[],scoring:null,variants:null,slotKinds:[],issues:[`CALLOUT_EMPTY`],messages:`astl.callout`,a11y:{pattern:`a note (role="note") named by its kind, which it shows as a label next to its icon; nothing to operate`,keys:[]},cssParts:[`callout`,`icon`,`label`,`body`]},lf={CALLOUT_EMPTY:`Callout {id} is empty: write its text, or remove it.`,"editor.label":`Callout`,"editor.kind":`Kind`,"editor.value.kind.tip":`Tip`,"editor.value.kind.info":`Information`,"editor.value.kind.warning":`Warning`,"template.text":`Write a tip for the students here.`},uf={CALLOUT_EMPTY:`Ramka {id} jest pusta: wpisz jej tekst albo ją usuń.`,"editor.label":`Ramka`,"editor.kind":`Rodzaj`,"editor.value.kind.tip":`Wskazówka`,"editor.value.kind.info":`Informacja`,"editor.value.kind.warning":`Uwaga`,"template.text":`Tu wpisz wskazówkę dla uczniów.`},df={"ui.kind.tip":`Tip`,"ui.kind.info":`Information`,"ui.kind.warning":`Warning`},ff={"ui.kind.tip":`Wskazówka`,"ui.kind.info":`Informacja`,"ui.kind.warning":`Uwaga`},pf=`astl.callout`,mf=[{namespace:pf,locale:`en`,messages:{...df,...lf}},{namespace:pf,locale:`pl`,messages:{...ff,...uf}}],hf=E({calloutDefinition:()=>gf}),gf={manifest:cf,messages:mf,validate(e,t){Kl(e)===``&&t.report(`CALLOUT_EMPTY`,{id:G(e,`id`)??``},{severity:`warning`})},slots:()=>[],toView:(e,t)=>J(e,cf,t)},_f={tag:`astl-categorise`,version:1,display:`block`,graded:!0,attributes:[],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-category`,visibility:`public`,content:`inline`,min:2,max:6,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`palette`,type:`integer`,min:1,max:8,visibility:`public`}]},{tag:`astl-card`,visibility:`public`,content:`inline`,min:2,max:24,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`category`,type:`string`,visibility:`private`,required:!0}]}],scoring:{default:`per-card`,modes:{all:`all-correct`,"per-card":`proportional`}},variants:null,slotKinds:[`choice`],issues:[`CATEGORISE_CATEGORY_EMPTY`,`CATEGORISE_CATEGORY_DUPLICATE`,`CATEGORISE_CATEGORY_UNUSED`,`CATEGORISE_CARD_CATEGORY_UNKNOWN`,`CATEGORISE_CARD_EMPTY`,`CATEGORISE_CARD_ALT_EMPTY`,`CATEGORISE_CARD_DUPLICATE`,`CATEGORISE_CARD_AMBIGUOUS`,`CATEGORISE_CARD_LINK`,`CATEGORISE_PROMPT_EMPTY`],messages:`astl.categorise`,a11y:{pattern:`group of toggle buttons with keyboard pick and place: Space or Enter picks a card, the arrow keys choose a group, Enter puts the card there, Escape cancels; or drag (with touch after a long press), or tap a card and then "Put here" in a group`,keys:[`Tab`,`Space`,`Enter`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Escape`]},cssParts:[`categorise`,`prompt`,`unsorted`,`group`,`label`,`card`,`drop`,`verdict`,`solution`]},vf={CATEGORISE_CATEGORY_EMPTY:`Sorting task {id}: group {category} has no name.`,CATEGORISE_CATEGORY_DUPLICATE:`Sorting task {id}: two groups are called “{text}”, so students cannot tell them apart.`,CATEGORISE_CATEGORY_UNUSED:`Sorting task {id}: no card belongs to the group “{category}”.`,CATEGORISE_CARD_CATEGORY_UNKNOWN:`Sorting task {id}: the card “{card}” belongs to “{category}”, but no group has that id.`,CATEGORISE_CARD_EMPTY:`Sorting task {id}: card {card} is empty.`,CATEGORISE_CARD_ALT_EMPTY:`Sorting task {id}: card {card} shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell what the card shows.`,CATEGORISE_CARD_DUPLICATE:`Sorting task {id}: two cards say “{text}”.`,CATEGORISE_CARD_AMBIGUOUS:`Sorting task {id}: two cards say “{text}” but belong to different groups, so students cannot tell where each goes.`,CATEGORISE_CARD_LINK:`Sorting task {id}: the card “{card}” contains a link. Cards are buttons, so a link inside one cannot work. Remove the link.`,CATEGORISE_PROMPT_EMPTY:`Sorting task {id} has an empty task text.`,"editor.label":`Sort into groups`,"editor.cardCategories":`Group of each card`,"editor.cardCategoriesHelp":`Each card belongs to exactly one group.`,"editor.groups":`Groups`,"editor.groupsHelp":`The colour of each group is a number in the group palette, 1 to 8. Without one, a group takes the next free colour.`,"editor.palette":`Colour`,"editor.scoring":`Scoring`,"editor.scoringHelp":`With points for each card, every card in its group counts.`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-card":`Points for each card`,"editor.points":`Points`,"template.prompt":`Sort the cards into the groups.`,"template.categoryA":`Group A`,"template.categoryB":`Group B`,"template.cardA1":`First card for group A`,"template.cardA2":`Second card for group A`,"template.cardB1":`First card for group B`,"template.cardB2":`Second card for group B`,"template.sort.label":`Sort into groups`,"template.sort.heading":`Fruit and vegetables`,"template.sort.instruction":`Put each card in the group it belongs to.`,"template.sort.prompt":`Fruit or vegetable?`,"template.sort.groupA":`Fruit`,"template.sort.groupB":`Vegetables`,"template.sort.card1":`Apple`,"template.sort.card2":`Carrot`,"template.sort.card3":`Pear`,"template.sort.card4":`Potato`},yf={CATEGORISE_CATEGORY_EMPTY:`Sortowanie {id}: grupa {category} nie ma nazwy.`,CATEGORISE_CATEGORY_DUPLICATE:`Sortowanie {id}: dwie grupy nazywają się „{text}”, więc uczniowie ich nie odróżnią.`,CATEGORISE_CATEGORY_UNUSED:`Sortowanie {id}: żadna karta nie należy do grupy „{category}”.`,CATEGORISE_CARD_CATEGORY_UNKNOWN:`Sortowanie {id}: karta „{card}” należy do „{category}”, ale żadna grupa nie ma takiego identyfikatora.`,CATEGORISE_CARD_EMPTY:`Sortowanie {id}: karta {card} jest pusta.`,CATEGORISE_CARD_ALT_EMPTY:`Sortowanie {id}: karta {card} to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń wiedział, co jest na karcie.`,CATEGORISE_CARD_DUPLICATE:`Sortowanie {id}: dwie karty brzmią „{text}”.`,CATEGORISE_CARD_AMBIGUOUS:`Sortowanie {id}: dwie karty brzmią „{text}”, ale należą do różnych grup, więc uczniowie nie wiedzą, gdzie położyć każdą z nich.`,CATEGORISE_CARD_LINK:`Sortowanie {id}: karta „{card}” zawiera link. Karty są przyciskami, więc link w karcie nie zadziała. Usuń link.`,CATEGORISE_PROMPT_EMPTY:`Sortowanie {id} ma pusty tekst polecenia.`,"editor.label":`Sortowanie do grup`,"editor.cardCategories":`Grupa każdej karty`,"editor.cardCategoriesHelp":`Każda karta należy do dokładnie jednej grupy.`,"editor.groups":`Grupy`,"editor.groupsHelp":`Kolor każdej grupy to numer w palecie grup, od 1 do 8. Bez numeru grupa dostaje następny wolny kolor.`,"editor.palette":`Kolor`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Przy punktach za każdą kartę liczy się każda karta we właściwej grupie.`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-card":`Punkty za każdą kartę`,"editor.points":`Punkty`,"template.prompt":`Przyporządkuj karty do grup.`,"template.categoryA":`Grupa A`,"template.categoryB":`Grupa B`,"template.cardA1":`Pierwsza karta do grupy A`,"template.cardA2":`Druga karta do grupy A`,"template.cardB1":`Pierwsza karta do grupy B`,"template.cardB2":`Druga karta do grupy B`,"template.sort.label":`Posortuj do grup`,"template.sort.heading":`Owoce i warzywa`,"template.sort.instruction":`Włóż każdą kartę do grupy, do której pasuje.`,"template.sort.prompt":`Owoc czy warzywo?`,"template.sort.groupA":`Owoce`,"template.sort.groupB":`Warzywa`,"template.sort.card1":`Jabłko`,"template.sort.card2":`Marchewka`,"template.sort.card3":`Gruszka`,"template.sort.card4":`Ziemniak`},bf={"ui.hint":`Put each card in its group.`,"ui.instructions":`Press Space to pick up the card. Then choose a group with the arrow keys and press Enter, or use the “Put here” button of a group. Escape cancels.`,"ui.unsorted":`Cards to sort`,"ui.allSorted":`Every card is in a group.`,"ui.emptyGroup":`No cards yet`,"ui.drop":`Put here`,"ui.dropLabel":`Put here: {group}`,"ui.solution":`Correct group:`,"ui.announce.pick":`Picked up “{card}”. Choose a group with the arrow keys and press Enter, or use a “Put here” button.`,"ui.announce.target":`“{group}”, {count, plural, =0 {no cards} one {# card} other {# cards}}`,"ui.announce.drop":`Placed “{card}” in “{group}”, {placed} of {total}`,"ui.announce.unsort":`Put “{card}” back with the cards to sort, {placed} of {total}`,"ui.announce.cancel":`“{card}” stays where it was.`},xf={"ui.hint":`Umieść każdą kartę we właściwej grupie.`,"ui.instructions":`Naciśnij spację, aby podnieść kartę. Potem wybierz grupę strzałkami i naciśnij Enter albo użyj przycisku „Połóż tutaj” w grupie. Escape anuluje.`,"ui.unsorted":`Karty do posortowania`,"ui.allSorted":`Każda karta jest już w grupie.`,"ui.emptyGroup":`Na razie brak kart`,"ui.drop":`Połóż tutaj`,"ui.dropLabel":`Połóż tutaj: {group}`,"ui.solution":`Poprawna grupa:`,"ui.announce.pick":`Podniesiono „{card}”. Wybierz grupę strzałkami i naciśnij Enter albo użyj przycisku „Połóż tutaj”.`,"ui.announce.target":`„{group}”, {count, plural, =0 {brak kart} one {# karta} few {# karty} many {# kart} other {# karty}}`,"ui.announce.drop":`Umieszczono „{card}” w grupie „{group}”, {placed} z {total}`,"ui.announce.unsort":`Odłożono „{card}” z powrotem do kart do posortowania, {placed} z {total}`,"ui.announce.cancel":`„{card}” zostaje na swoim miejscu.`},Sf=`astl.categorise`,Cf=[{namespace:Sf,locale:`en`,messages:{...bf,...vf}},{namespace:Sf,locale:`pl`,messages:{...xf,...yf}}],wf=E({categoriseDefinition:()=>Nf}),Tf=`cards`,Ef=e=>G(e,`id`)??``,Df=e=>G(e,`category`)??``,Of=e=>e.children.some(e=>O(e)&&(e.tag===`a`||Of(e)));function kf(e,t){return t.permute(e,{salt:Tf,avoidOriginal:!0})}function Af(e,t){let n=G(e,`id`)??``,r=K(e,`astl-category`),i=new Set(r.map(Ef)),a=e=>al(e,t.profile,t.lang),o=new Set;for(let e of r){let r=Kl(e);r===``?t.report(`CATEGORISE_CATEGORY_EMPTY`,{id:n,category:Ef(e)},{child:e}):(o.has(a(r))&&t.report(`CATEGORISE_CATEGORY_DUPLICATE`,{id:n,text:r},{child:e}),o.add(a(r)))}let s=new Set,c=new Map;for(let r of K(e,`astl-card`)){let e=Kl(r),o=Df(r);if(i.has(o))s.add(o);else{let i={id:n,card:e===``?Ef(r):e,category:o};t.report(`CATEGORISE_CARD_CATEGORY_UNKNOWN`,i,{child:r})}if(Of(r)&&t.report(`CATEGORISE_CARD_LINK`,{id:n,card:e||Ef(r)},{child:r}),e===``){ql(r)?t.report(`CATEGORISE_CARD_ALT_EMPTY`,{id:n,card:Ef(r)},{child:r}):t.report(`CATEGORISE_CARD_EMPTY`,{id:n,card:Ef(r)},{child:r});continue}let l=c.get(a(e));l===void 0?c.set(a(e),o):l===o?t.report(`CATEGORISE_CARD_DUPLICATE`,{id:n,text:e},{severity:`warning`,child:r}):t.report(`CATEGORISE_CARD_AMBIGUOUS`,{id:n,text:e},{child:r})}for(let e of r){if(s.has(Ef(e)))continue;let r=Kl(e)||Ef(e);t.report(`CATEGORISE_CATEGORY_UNUSED`,{id:n,category:r},{severity:`warning`,child:e})}for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`CATEGORISE_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function jf(e,t){return kf(K(e,`astl-card`),t).map(e=>({id:t.opaque(Ef(e)),kind:`choice`,key:{correct:t.opaque(Df(e))}}))}function Mf(e,t){let n=J(e,_f,t),r=e=>n.children.filter(t=>O(t,e));return{...n,children:[...r(`astl-prompt`),...r(`astl-category`),...kf(r(`astl-card`),t)]}}var Nf={manifest:_f,messages:Cf,validate:Af,slots:jf,toView:Mf},Pf={tag:`astl-choice`,version:1,display:`block`,graded:!0,attributes:[{name:`multiple`,type:`boolean`,default:!1,visibility:`public`},{name:`shuffle`,type:`boolean`,default:!1,visibility:`public`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-option`,visibility:`public`,content:`inline`,min:2,max:12,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`correct`,type:`boolean`,default:!1,visibility:`private`}]}],scoring:{default:`all`,modes:{all:`all-correct`,"per-option":`proportional`}},variants:{default:`list`,values:[`list`,`cards`]},slotKinds:[`choice`,`flag`],issues:[`CHOICE_CORRECT_MISSING`,`CHOICE_SINGLE_MANY_CORRECT`,`CHOICE_ALL_CORRECT`,`CHOICE_OPTION_EMPTY`,`CHOICE_OPTION_ALT_EMPTY`,`CHOICE_OPTION_DUPLICATE`,`CHOICE_PROMPT_EMPTY`],messages:`astl.choice`,a11y:{pattern:`radiogroup | group of checkboxes`,keys:[`Tab`,`ArrowUp`,`ArrowDown`,`Space`]},cssParts:[`choice`,`prompt`,`option`,`control`,`verdict`,`solution`]},Ff={CHOICE_CORRECT_MISSING:`Question {id} has no correct answer.`,CHOICE_SINGLE_MANY_CORRECT:`Question {id} takes one answer, but {count} options are marked correct. Mark one, or allow several answers.`,CHOICE_ALL_CORRECT:`Question {id}: every option is marked correct.`,CHOICE_OPTION_EMPTY:`Question {id}: option {option} is empty.`,CHOICE_OPTION_ALT_EMPTY:`Question {id}: option {option} shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell the options apart.`,CHOICE_OPTION_DUPLICATE:`Question {id}: two options say “{text}”.`,CHOICE_PROMPT_EMPTY:`Question {id} has an empty question text.`,"editor.label":`Closed question`,"editor.correctOptions":`Correct answers`,"editor.multiple":`Several answers can be correct`,"editor.shuffle":`Shuffle the answers`,"editor.variant":`Layout`,"editor.value.variant.list":`List`,"editor.value.variant.cards":`Cards`,"editor.scoring":`Scoring`,"editor.scoringHelp":`Partial points only count with several correct answers.`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-option":`Points for each answer`,"editor.points":`Points`,"template.prompt":`Type the question`,"template.option1":`Correct answer`,"template.option2":`Wrong answer`,"template.option3":`Another wrong answer`,"template.choice.label":`Multiple choice`,"template.choice.heading":`The Solar System`,"template.choice.instruction":`Read the question and choose the right answer.`,"template.choice.prompt":`Which planet is closest to the Sun?`,"template.choice.option1":`Venus`,"template.choice.option2":`Mercury`,"template.choice.option3":`Mars`},If={CHOICE_CORRECT_MISSING:`Pytanie {id} nie ma poprawnej odpowiedzi.`,CHOICE_SINGLE_MANY_CORRECT:`Pytanie {id} przyjmuje jedną odpowiedź, a poprawnych jest {count}. Zaznacz jedną albo pozwól na kilka odpowiedzi.`,CHOICE_ALL_CORRECT:`Pytanie {id}: wszystkie odpowiedzi są oznaczone jako poprawne.`,CHOICE_OPTION_EMPTY:`Pytanie {id}: odpowiedź {option} jest pusta.`,CHOICE_OPTION_ALT_EMPTY:`Pytanie {id}: odpowiedź {option} to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń odróżnił odpowiedzi.`,CHOICE_OPTION_DUPLICATE:`Pytanie {id}: dwie odpowiedzi brzmią „{text}”.`,CHOICE_PROMPT_EMPTY:`Pytanie {id} ma pustą treść.`,"editor.label":`Pytanie zamknięte`,"editor.correctOptions":`Poprawne odpowiedzi`,"editor.multiple":`Kilka odpowiedzi może być poprawnych`,"editor.shuffle":`Mieszaj kolejność odpowiedzi`,"editor.variant":`Układ`,"editor.value.variant.list":`Lista`,"editor.value.variant.cards":`Karty`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Punkty częściowe działają tylko przy kilku poprawnych odpowiedziach.`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-option":`Punkty za każdą odpowiedź`,"editor.points":`Punkty`,"template.prompt":`Wpisz pytanie`,"template.option1":`Poprawna odpowiedź`,"template.option2":`Błędna odpowiedź`,"template.option3":`Inna błędna odpowiedź`,"template.choice.label":`Test wyboru`,"template.choice.heading":`Układ Słoneczny`,"template.choice.instruction":`Przeczytaj pytanie i wybierz poprawną odpowiedź.`,"template.choice.prompt":`Która planeta jest najbliżej Słońca?`,"template.choice.option1":`Wenus`,"template.choice.option2":`Merkury`,"template.choice.option3":`Mars`},Lf={"ui.single":`Choose one answer.`,"ui.multiple":`Choose all correct answers.`,"ui.solutionMark":`Correct answer`},Rf={"ui.single":`Wybierz jedną odpowiedź.`,"ui.multiple":`Wybierz wszystkie poprawne odpowiedzi.`,"ui.solutionMark":`Poprawna odpowiedź`},zf=`astl.choice`,Bf=[{namespace:zf,locale:`en`,messages:{...Lf,...Ff}},{namespace:zf,locale:`pl`,messages:{...Rf,...If}}],Vf=E({choiceDefinition:()=>Yf}),Hf=`options`;function Uf(e){return G(e,`id`)??``}function Wf(e){return Vl(e,`correct`)}function Gf(e,t){let n=K(e,`astl-option`);return Vl(e,`shuffle`)?t.permute(n,{salt:Hf}):n}function Kf(e,t){let n=G(e,`id`)??``,r=K(e,`astl-option`),i=r.filter(Wf).length,a=Vl(e,`multiple`);i===0?t.report(`CHOICE_CORRECT_MISSING`,{id:n}):!a&&i>1?t.report(`CHOICE_SINGLE_MANY_CORRECT`,{id:n,count:i}):a&&i===r.length&&t.report(`CHOICE_ALL_CORRECT`,{id:n},{severity:`warning`});let o=new Set;for(let e of r){let r=Kl(e);if(r===``){ql(e)?t.report(`CHOICE_OPTION_ALT_EMPTY`,{id:n,option:Uf(e)},{child:e}):t.report(`CHOICE_OPTION_EMPTY`,{id:n,option:Uf(e)},{child:e});continue}let i=al(r,t.profile,t.lang);o.has(i)&&t.report(`CHOICE_OPTION_DUPLICATE`,{id:n,text:r},{severity:`warning`,child:e}),o.add(i)}for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`CHOICE_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function qf(e,t){let n=Gf(e,t);if(Vl(e,`multiple`))return n.map(e=>({id:t.opaque(Uf(e)),kind:`flag`,key:{correct:Wf(e)}}));let r=n.find(Wf);if(r===void 0)throw Error(`astl-choice: slots() called without a correct option`);return[{id:t.opaque(),kind:`choice`,key:{correct:t.opaque(Uf(r))}}]}function Jf(e,t){let n=J(e,Pf,t);if(!Vl(e,`shuffle`))return n;let r=e=>O(e,`astl-option`),i=t.permute(n.children.filter(r),{salt:Hf}),a=0;return{...n,children:n.children.map(e=>r(e)?i[a++]??e:e)}}var Yf={manifest:Pf,messages:Bf,validate:Kf,slots:qf,toView:Jf};function Xf(e){return Array.from({length:e.length},(t,n)=>e.direction===`across`?[e.row,e.column+n]:[e.row+n,e.column])}var Zf=(e,t)=>`${e}-${t}`,Qf={tag:`astl-crossword`,version:1,display:`block`,graded:!0,attributes:[{name:`rows`,type:`integer`,visibility:`public`,required:!0,min:2,max:30},{name:`columns`,type:`integer`,visibility:`public`,required:!0,min:2,max:30},{name:`cells`,type:`string`,visibility:`derived`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-crossword-word`,visibility:`public`,content:`inline`,min:1,max:null,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`answer`,type:`string`,visibility:`private`,required:!0},{name:`row`,type:`integer`,visibility:`public`,required:!0,min:0,max:29},{name:`column`,type:`integer`,visibility:`public`,required:!0,min:0,max:29},{name:`direction`,type:`enum`,visibility:`public`,required:!0,values:[`across`,`down`]},{name:`number`,type:`integer`,visibility:`derived`},{name:`length`,type:`integer`,visibility:`derived`}]}],scoring:{default:`word`,modes:{word:`all-correct`,letter:`per-slot`,whole:`all-correct`}},variants:null,slotKinds:[`letter`],issues:[`CROSSWORD_ANSWER_LETTERS`,`CROSSWORD_ANSWER_SHORT`,`CROSSWORD_OUTSIDE`,`CROSSWORD_OVERLAP`,`CROSSWORD_CROSSING`,`CROSSWORD_CLUE_EMPTY`,`CROSSWORD_CLUE_LINK`,`CROSSWORD_PROMPT_EMPTY`],messages:`astl.crossword`,a11y:{pattern:`a group of text fields, one per square: a letter fills the square and moves along the word; the arrow keys move to the nearest square, the first press turning to the other direction where two words cross; Space turns; Tab or Enter goes to the next clue, Shift back, and Tab leaves the grid after the last clue; Backspace clears the square or the one before; the clue list is one more tab stop: the arrow keys move, Enter goes to the word`,keys:[`Tab`,`Enter`,`Space`,`Backspace`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`]},cssParts:[`crossword`,`prompt`,`current`,`grid`,`cell`,`number`,`clues`,`clue`,`verdict`,`solution`]},$f={CROSSWORD_ANSWER_LETTERS:`Crossword {id}: “{word}” may contain letters only.`,CROSSWORD_ANSWER_SHORT:`Crossword {id}: “{word}” needs at least 2 letters.`,CROSSWORD_OUTSIDE:`Crossword {id}: “{word}” runs out of the grid of {rows} rows and {columns} columns. Rows and columns count from 0.`,CROSSWORD_OVERLAP:`Crossword {id}: “{word}” runs over “{other}” in the same direction.`,CROSSWORD_CROSSING:`Crossword {id}: “{word}” and “{other}” cross where one has “{letter}” and the other “{otherLetter}”.`,CROSSWORD_CLUE_EMPTY:`Crossword {id}: “{word}” has no clue.`,CROSSWORD_CLUE_LINK:`Crossword {id}: remove the link from the clue “{clue}”, which students press.`,CROSSWORD_PROMPT_EMPTY:`Crossword {id} has an empty task text.`,"editor.label":`Crossword`,"editor.rows":`Rows`,"editor.columns":`Columns`,"editor.words":`Words`,"editor.wordsHelp":`Each word starts in a row and a column counted from 0 and runs across or down. Write its clue in the exercise.`,"editor.answer":`Answer`,"editor.row":`Row`,"editor.column":`Column`,"editor.direction":`Direction`,"editor.value.direction.across":`Across`,"editor.value.direction.down":`Down`,"editor.scoring":`Scoring`,"editor.value.scoring.word":`Points for each word`,"editor.value.scoring.letter":`Points for each letter`,"editor.value.scoring.whole":`All or nothing`,"editor.points":`Points`,"template.crossword":`Crossword`,"template.crossword.heading":`Pond animals`,"template.crossword.prompt":`Read the clues and write the answers in the squares.`,"template.crossword.across":`FROG`,"template.crossword.acrossClue":`It is green, jumps and croaks.`,"template.crossword.down":`FISH`,"template.crossword.downClue":`It swims and breathes under water.`},ep={CROSSWORD_ANSWER_LETTERS:`Krzyżówka {id}: „{word}” może mieć tylko litery.`,CROSSWORD_ANSWER_SHORT:`Krzyżówka {id}: „{word}” musi mieć co najmniej 2 litery.`,CROSSWORD_OUTSIDE:`Krzyżówka {id}: „{word}” wychodzi poza siatkę (wiersze: {rows}, kolumny: {columns}). Wiersze i kolumny liczymy od 0.`,CROSSWORD_OVERLAP:`Krzyżówka {id}: „{word}” biegnie w tę samą stronę co „{other}” i na nie zachodzi.`,CROSSWORD_CROSSING:`Krzyżówka {id}: „{word}” i „{other}” krzyżują się w kratce, w której jedno ma „{letter}”, a drugie „{otherLetter}”.`,CROSSWORD_CLUE_EMPTY:`Krzyżówka {id}: „{word}” nie ma wskazówki.`,CROSSWORD_CLUE_LINK:`Krzyżówka {id}: usuń link ze wskazówki „{clue}”, którą uczniowie naciskają.`,CROSSWORD_PROMPT_EMPTY:`Krzyżówka {id} ma pusty tekst polecenia.`,"editor.label":`Krzyżówka`,"editor.rows":`Wiersze`,"editor.columns":`Kolumny`,"editor.words":`Hasła`,"editor.wordsHelp":`Każde hasło zaczyna się w wierszu i kolumnie liczonych od 0 i biegnie poziomo albo pionowo. Wskazówkę napisz w ćwiczeniu.`,"editor.answer":`Hasło`,"editor.row":`Wiersz`,"editor.column":`Kolumna`,"editor.direction":`Kierunek`,"editor.value.direction.across":`Poziomo`,"editor.value.direction.down":`Pionowo`,"editor.scoring":`Punktacja`,"editor.value.scoring.word":`Punkty za każde hasło`,"editor.value.scoring.letter":`Punkty za każdą literę`,"editor.value.scoring.whole":`Wszystko albo nic`,"editor.points":`Punkty`,"template.crossword":`Krzyżówka`,"template.crossword.heading":`Zwierzęta znad stawu`,"template.crossword.prompt":`Przeczytaj wskazówki i wpisz hasła w kratki.`,"template.crossword.across":`ŻABA`,"template.crossword.acrossClue":`Jest zielona, skacze i rechocze.`,"template.crossword.down":`ŻÓŁW`,"template.crossword.downClue":`Nosi swój dom na plecach.`},tp={"ui.hint":`Write one letter in each square. Press a clue to go to its word.`,"ui.instructions":`A letter moves on along the word. The arrow keys move, Space turns to the other direction, Tab or Enter goes to the next clue.`,"ui.grid":`Crossword, {rows, plural, one {# row} other {# rows}}, {columns, plural, one {# column} other {# columns}}`,"ui.cell":`{number} {direction, select, across {across} other {down}}, letter {position} of {length}`,"ui.current":`{number} {direction, select, across {across} other {down}}, {length, plural, one {# letter} other {# letters}}: {clue}`,"ui.clues":`Clues`,"ui.across":`Across`,"ui.down":`Down`,"ui.length":`({length, plural, one {# letter} other {# letters}})`,"ui.crossing":`crosses the current word`,"ui.solution":`Correct answer:`},np={"ui.hint":`Wpisz po jednej literze w każdą kratkę. Naciśnij wskazówkę, aby przejść do jej hasła.`,"ui.instructions":`Po wpisaniu litery kursor przechodzi dalej wzdłuż hasła. Strzałki przesuwają, spacja zmienia kierunek, Tab albo Enter przechodzi do następnej wskazówki.`,"ui.grid":`Krzyżówka, {rows, plural, one {# wiersz} few {# wiersze} many {# wierszy} other {# wiersza}}, {columns, plural, one {# kolumna} few {# kolumny} many {# kolumn} other {# kolumny}}`,"ui.cell":`{number} {direction, select, across {poziomo} other {pionowo}}, litera {position} z {length}`,"ui.current":`{number} {direction, select, across {poziomo} other {pionowo}}, {length, plural, one {# litera} few {# litery} many {# liter} other {# litery}}: {clue}`,"ui.clues":`Wskazówki`,"ui.across":`Poziomo`,"ui.down":`Pionowo`,"ui.length":`({length, plural, one {# litera} few {# litery} many {# liter} other {# litery}})`,"ui.crossing":`krzyżuje się z bieżącym hasłem`,"ui.solution":`Poprawna odpowiedź:`},rp=`astl.crossword`,ip=[{namespace:rp,locale:`en`,messages:{...tp,...$f}},{namespace:rp,locale:`pl`,messages:{...np,...ep}}],ap=E({crosswordDefinition:()=>xp}),op=`astl-crossword-word`,sp=/^\p{L}$/u,cp=e=>G(e,`id`)??``,lp=e=>e.children.some(e=>O(e)&&(e.tag===`a`||lp(e)));function up(e,t){try{return e.toLocaleUpperCase(t)}catch{return e.toUpperCase()}}function dp(e,t){return[...up(e.normalize(`NFC`),t).normalize(`NFC`).replace(/\s+/gu,``)]}function fp(e,t){return K(e,op).map(e=>{let n=dp(G(e,`answer`)??``,t);return{child:e,id:cp(e),letters:n,row:Ul(e,`row`)??0,column:Ul(e,`column`)??0,direction:Wl(e,`direction`,[`across`,`down`],`across`),length:n.length}})}var pp=(e,t)=>e*30+t;function mp(e,t){let n=fp(e,t),r=[...new Set(n.map(e=>pp(e.row,e.column)))].sort((e,t)=>e-t);return n.map(e=>({word:e,number:r.indexOf(pp(e.row,e.column))+1})).sort((e,t)=>Number(e.word.direction===`down`)-Number(t.word.direction===`down`)||e.number-t.number)}function hp(e,t){let n=new Map;for(let r of fp(e,t))for(let[e,[t,i]]of Xf(r).entries())n.set(pp(t,i),{id:Zf(t,i),letter:r.letters[e]??``});return[...n].sort(([e],[t])=>e-t).map(([,e])=>e)}function gp(e,t){let n=cp(e),r=Ul(e,`rows`)??0,i=Ul(e,`columns`)??0,a=e=>(G(e.child,`answer`)??``).trim()||Kl(e.child)||e.id,o=[];for(let s of fp(e,t.lang)){let e=Kl(s.child),c=a(s);lp(s.child)&&t.report(`CROSSWORD_CLUE_LINK`,{id:n,clue:e||s.id},{child:s.child}),e===``&&t.report(`CROSSWORD_CLUE_EMPTY`,{id:n,word:c},{child:s.child});let[l,u]=Xf(s).at(-1)??[s.row,s.column];s.letters.every(e=>sp.test(e))?s.length<2?t.report(`CROSSWORD_ANSWER_SHORT`,{id:n,word:c},{child:s.child}):l>=r||u>=i?t.report(`CROSSWORD_OUTSIDE`,{id:n,word:c,rows:r,columns:i},{child:s.child}):o.push(s):t.report(`CROSSWORD_ANSWER_LETTERS`,{id:n,word:c},{child:s.child})}let s=new Map,c=new Set;for(let e of o)Xf(e).forEach(([r,i],o)=>{let l=e.letters[o]??``,u=s.get(Zf(r,i));if(u===void 0){s.set(Zf(r,i),{letter:l,first:e,[e.direction]:e});return}let d=u[e.direction];if(d!==void 0)c.has(e)||t.report(`CROSSWORD_OVERLAP`,{id:n,word:a(e),other:a(d)},{child:e.child}),c.add(e);else if(u.letter!==l){let r={id:n,word:a(u.first),letter:u.letter,other:a(e),otherLetter:l};t.report(`CROSSWORD_CROSSING`,r,{child:e.child})}u[e.direction]??=e});for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`CROSSWORD_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function _p(e){return hp(e,``).map(e=>e.id)}function vp(e,t){return hp(e,t.lang).map(({id:e,letter:n})=>({id:t.opaque(e),kind:`letter`,key:{letter:n,lang:t.lang}}))}function yp(e,t){return(G(e,`scoring`)??Qf.scoring?.default)===`word`?mp(e,t.lang).map(({word:e})=>({id:t.opaque(e.id),slots:Xf(e).map(([e,n])=>t.opaque(Zf(e,n)))})):null}function bp(e,t){let n=J(e,Qf,t),r=K(e,op),i=n.children.filter(e=>O(e,op)),a=mp(e,t.lang).map(({word:e,number:t})=>{let n=i[r.indexOf(e.child)];return{...n,attrs:{...n.attrs,number:String(t),length:String(e.length)}}}),o=hp(e,t.lang).map(e=>t.opaque(e.id));return{...n,attrs:{...n.attrs,cells:o.join(` `)},children:[...n.children.filter(e=>O(e,`astl-prompt`)),...a]}}var xp={manifest:Qf,messages:ip,validate:gp,localIds:_p,slots:vp,groups:yp,toView:bp},Sp={tag:`astl-drop`,version:1,display:`inline`,graded:!0,attributes:[{name:`answer`,type:`string`,visibility:`private`,required:!0},{name:`bank`,type:`string`,visibility:`public`,required:!0}],children:[],scoring:{default:`all`,modes:{all:`all-correct`}},variants:null,slotKinds:[`choice`],issues:[`DROP_BANK_UNKNOWN`,`DROP_ANSWER_UNKNOWN`,`DROP_ANSWER_DISTRACTOR`],messages:`astl.drop`,a11y:{pattern:`button: Enter or Space puts the picked word here; with no word picked it takes its word out (back in the bank, picked to move it), or, empty, waits for a word: the arrow keys choose one and Enter puts it here; Escape cancels`,keys:[`Tab`,`Enter`,`Space`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`Escape`]},cssParts:[`drop`,`word`,`verdict`,`solution`]},Cp={DROP_BANK_UNKNOWN:`Gap {id} takes its words from the bank “{bank}”, but this page has no word bank with that id.`,DROP_ANSWER_UNKNOWN:`Gap {id} expects the word “{answer}”, but the word bank “{bank}” has no word with that id.`,DROP_ANSWER_DISTRACTOR:`Gap {id} expects “{word}”, which the word bank “{bank}” marks as a distractor.`,"editor.label":`Word gap`,"editor.answer":`Correct word`,"editor.answerHelp":`The word of its word bank that goes here. Without the bank: the id of the word, for example “a”.`,"editor.bank":`Word bank`,"editor.bankHelp":`The id of a word bank on the same page.`,"editor.points":`Points`},wp={DROP_BANK_UNKNOWN:`Luka {id} bierze słowa z banku „{bank}”, ale na tej stronie nie ma banku słów o takim identyfikatorze.`,DROP_ANSWER_UNKNOWN:`Luka {id} oczekuje słowa „{answer}”, ale bank słów „{bank}” nie ma słowa o takim identyfikatorze.`,DROP_ANSWER_DISTRACTOR:`Luka {id} oczekuje słowa „{word}”, które bank słów „{bank}” oznacza jako dystraktor.`,"editor.label":`Luka na słowo`,"editor.answer":`Poprawne słowo`,"editor.answerHelp":`Słowo z banku słów, które pasuje w to miejsce. Bez banku: identyfikator słowa, na przykład „a”.`,"editor.bank":`Bank słów`,"editor.bankHelp":`Identyfikator banku słów na tej samej stronie.`,"editor.points":`Punkty`},Tp={"ui.name":`Gap {n}`,"ui.namePlain":`Gap`,"ui.label":`{name}: {word}`,"ui.labelEmpty":`{name}, empty`,"ui.solution":`Correct answer: {answer}`},Ep={"ui.name":`Luka {n}`,"ui.namePlain":`Luka`,"ui.label":`{name}: {word}`,"ui.labelEmpty":`{name}, pusta`,"ui.solution":`Poprawna odpowiedź: {answer}`},Dp=`astl.drop`,Op=[{namespace:Dp,locale:`en`,messages:{...Tp,...Cp}},{namespace:Dp,locale:`pl`,messages:{...Ep,...wp}}],kp=E({dropDefinition:()=>Ip}),Ap=`astl-word-bank`,jp=`astl-word`,Mp=(e,t)=>G(e,t)??``;function Np(e,t){let n=Mp(e,`id`),r=Mp(e,`bank`),i=Mp(e,`answer`),a=t.find(r);if(a?.tag!==Ap){t.report(`DROP_BANK_UNKNOWN`,{id:n,bank:r});return}let o=K(a,jp).find(e=>Mp(e,`id`)===i);if(o===void 0)t.report(`DROP_ANSWER_UNKNOWN`,{id:n,bank:r,answer:i});else if(Vl(o,`distractor`)){let e=q(o).replace(/\s+/gu,` `).trim()||i;t.report(`DROP_ANSWER_DISTRACTOR`,{id:n,bank:r,word:e},{severity:`warning`})}}function Pp(e,t){return[{id:t.opaque(),kind:`choice`,key:{correct:t.opaqueOf(Mp(e,`bank`),Mp(e,`answer`))}}]}function Fp(e,t){let n=J(e,Sp,t);return{...n,attrs:{...n.attrs,bank:t.opaqueOf(Mp(e,`bank`))}}}var Ip={manifest:Sp,messages:Op,validate:Np,slots:Pp,toView:Fp},Lp={tag:`astl-flash-cards`,version:1,display:`block`,graded:!1,attributes:[],children:[{tag:`astl-front`,visibility:`public`,content:`inline`,min:1,max:50,attributes:[]},{tag:`astl-back`,visibility:`public`,content:`text`,min:1,max:50,attributes:[]}],scoring:null,variants:null,slotKinds:[],issues:[`FLASH_CARDS_UNPAIRED`,`FLASH_CARDS_FRONT_EMPTY`,`FLASH_CARDS_FRONT_LINK`,`FLASH_CARDS_BACK_EMPTY`],messages:`astl.flash-cards`,a11y:{pattern:`one card at a time: a button named by its position, side and text turns it over; previous and next buttons, or the arrow keys, move between cards`,keys:[`Tab`,`Enter`,`Space`,`ArrowLeft`,`ArrowRight`]},cssParts:[`flash-cards`,`card`,`side`,`nav`,`previous`,`next`]},Rp={FLASH_CARDS_UNPAIRED:`Flash cards {id} have {fronts, plural, one {# front} other {# fronts}} and {backs, plural, one {# back} other {# backs}}: every card needs a front and a back.`,FLASH_CARDS_FRONT_EMPTY:`Flash cards {id}: the front of card {card} is empty. Write a text or add a picture with an alt text.`,FLASH_CARDS_FRONT_LINK:`Flash cards {id}: the front of card {card} contains a link. A card is a button, so a link inside it cannot work. Remove the link.`,FLASH_CARDS_BACK_EMPTY:`Flash cards {id}: the back of card {card} is empty.`,"editor.label":`Flash cards`,"editor.backs":`Back of card`,"editor.backsHelp":`In card order: the first back belongs to the first card.`,"editor.template.cards":`Flash cards`,"template.front":`Type the front of the card`,"template.back":`Type the back of the card`,"template.cards.title":`In the sky`,"template.cards.instruction":`What is on each card? Think of the answer, then turn the card over to check.`,"template.cards.sun":`A yellow sun with rays`,"template.cards.sunBack":`the Sun`,"template.cards.moon":`A thin crescent moon`,"template.cards.moonBack":`the Moon`,"template.cards.mars":`the red planet, fourth from the Sun`,"template.cards.marsBack":`Mars`,"template.cards.saturn":`the planet with the brightest rings`,"template.cards.saturnBack":`Saturn`},zp={FLASH_CARDS_UNPAIRED:`Fiszki {id} mają {fronts, plural, one {# przód} few {# przody} many {# przodów} other {# przodu}} i {backs, plural, one {# tył} few {# tyły} many {# tyłów} other {# tyłu}}, a każda karta potrzebuje przodu i tyłu.`,FLASH_CARDS_FRONT_EMPTY:`Fiszki {id}: przód karty {card} jest pusty. Wpisz tekst albo dodaj obrazek z tekstem alternatywnym.`,FLASH_CARDS_FRONT_LINK:`Fiszki {id}: przód karty {card} zawiera link. Karta jest przyciskiem, więc link w niej nie zadziała. Usuń link.`,FLASH_CARDS_BACK_EMPTY:`Fiszki {id}: tył karty {card} jest pusty.`,"editor.label":`Fiszki`,"editor.backs":`Tył karty`,"editor.backsHelp":`W kolejności kart: pierwszy tył należy do pierwszej karty.`,"editor.template.cards":`Fiszki`,"template.front":`Wpisz przód karty`,"template.back":`Wpisz tył karty`,"template.cards.title":`Na niebie`,"template.cards.instruction":`Co jest na każdej karcie? Pomyśl o odpowiedzi, a potem odwróć kartę i sprawdź.`,"template.cards.sun":`Żółte słońce z promieniami`,"template.cards.sunBack":`Słońce`,"template.cards.moon":`Wąski sierp Księżyca`,"template.cards.moonBack":`Księżyc`,"template.cards.mars":`czerwona planeta, czwarta od Słońca`,"template.cards.marsBack":`Mars`,"template.cards.saturn":`planeta z najjaśniejszymi pierścieniami`,"template.cards.saturnBack":`Saturn`},Bp={"ui.card":`Card {n} of {total}, {side, select, back {back} other {front}}`,"ui.name":`{card}: {text}`,"ui.hint":`{total, plural, one {Press the card to turn it over.} other {Press the card to turn it over. The arrow keys move to the next or previous card.}}`,"ui.previous":`Previous card`,"ui.next":`Next card`},Vp={"ui.card":`Karta {n} z {total}, {side, select, back {tył} other {przód}}`,"ui.name":`{card}: {text}`,"ui.hint":`{total, plural, one {Naciśnij kartę, aby ją odwrócić.} few {Naciśnij kartę, aby ją odwrócić. Strzałki przechodzą do następnej lub poprzedniej karty.} many {Naciśnij kartę, aby ją odwrócić. Strzałki przechodzą do następnej lub poprzedniej karty.} other {Naciśnij kartę, aby ją odwrócić. Strzałki przechodzą do następnej lub poprzedniej karty.}}`,"ui.previous":`Poprzednia karta`,"ui.next":`Następna karta`},Hp=`astl.flash-cards`,Up=[{namespace:Hp,locale:`en`,messages:{...Bp,...Rp}},{namespace:Hp,locale:`pl`,messages:{...Vp,...zp}}],Wp=E({flashCardsDefinition:()=>Jp}),Gp=e=>e.some(e=>e.type===`text`?e.value.trim()!==``:e.tag===`img`?!!e.attrs.alt?.trim():Gp(e.children)),Kp=e=>e.some(e=>e.type===`element`&&(e.tag===`a`||Kp(e.children)));function qp(e,t){let n=G(e,`id`)??``,r=K(e,`astl-front`),i=K(e,`astl-back`);r.length!==i.length&&t.report(`FLASH_CARDS_UNPAIRED`,{id:n,fronts:r.length,backs:i.length}),r.forEach((e,r)=>{Gp(e.children)||t.report(`FLASH_CARDS_FRONT_EMPTY`,{id:n,card:r+1},{child:e}),Kp(e.children)&&t.report(`FLASH_CARDS_FRONT_LINK`,{id:n,card:r+1},{child:e})}),i.forEach((e,r)=>{q(e).trim()===``&&t.report(`FLASH_CARDS_BACK_EMPTY`,{id:n,card:r+1},{child:e})})}var Jp={manifest:Lp,messages:Up,validate:qp,slots:()=>[],toView:(e,t)=>J(e,Lp,t)},Yp={tag:`astl-gap`,version:1,display:`inline`,graded:!0,attributes:[{name:`answer`,type:`string`,visibility:`private`,required:!0},{name:`type`,type:`enum`,values:[`text`,`number`],default:`text`,visibility:`public`},{name:`case`,type:`enum`,values:[`insensitive`,`sensitive`],default:`insensitive`,visibility:`private`},{name:`marks`,type:`enum`,values:[`strict`,`fold`],default:`strict`,visibility:`private`},{name:`tolerance`,type:`number`,min:0,visibility:`private`},{name:`width`,type:`integer`,min:1,max:40,visibility:`private`},{name:`size`,type:`integer`,min:1,max:40,visibility:`derived`}],children:[{tag:`astl-alt`,visibility:`private`,content:`text`,min:0,max:20,attributes:[]}],scoring:{default:`all`,modes:{all:`all-correct`}},variants:{default:`inline`,values:[`inline`,`resizable`]},slotKinds:[`text`,`number`],issues:[`GAP_ANSWER_MISSING`,`GAP_ANSWER_TOO_LONG`,`GAP_NUMBER_INVALID`,`GAP_ALT_EMPTY`,`GAP_ALT_DUPLICATE`,`GAP_TOLERANCE_TEXT`],messages:`astl.gap`,a11y:{pattern:`textbox`,keys:[`Tab`]},cssParts:[`gap`,`input`,`verdict`,`solution`]},Xp={GAP_ANSWER_MISSING:`Gap {id} has no answer.`,GAP_ANSWER_TOO_LONG:`Gap {id} accepts an answer longer than {max, plural, one {# character} other {# characters}}, which students cannot type. Shorten it.`,GAP_NUMBER_INVALID:`Gap {id}: “{value}” is not a number.`,GAP_ALT_EMPTY:`Gap {id} has an empty alternative answer.`,GAP_ALT_DUPLICATE:`Gap {id} accepts “{value}” twice.`,GAP_TOLERANCE_TEXT:`Gap {id}: tolerance only works for number gaps.`,"editor.label":`Gap`,"editor.answer":`Answer`,"editor.alternatives":`Also accept`,"editor.alternativesHelp":`Other spellings or synonyms that count as correct.`,"editor.type":`Answer type`,"editor.value.type.text":`Text`,"editor.value.type.number":`Number`,"editor.case":`Capital letters`,"editor.value.case.insensitive":`Do not matter`,"editor.value.case.sensitive":`Must match`,"editor.marks":`Accents and diacritics`,"editor.marksHelp":`For example ą, é, ł, ü.`,"editor.value.marks.strict":`Must match`,"editor.value.marks.fold":`Do not matter`,"editor.tolerance":`Tolerance (±)`,"editor.width":`Width in characters`,"editor.variant":`Field`,"editor.value.variant.inline":`Word-sized, grows up to 40 characters`,"editor.value.variant.resizable":`Grows with the answer up to the whole line`,"editor.points":`Points`,"template.fill.label":`Fill the gaps`,"template.fill.heading":`Spiders and insects`,"template.fill.instruction":`Type the missing words.`,"template.fill.start":`A spider has`,"template.fill.answer1":`eight`,"template.fill.middle":`legs, and an insect has`,"template.fill.answer2":`six`,"template.fill.end":`.`},Zp={GAP_ANSWER_MISSING:`Luka {id} nie ma odpowiedzi.`,GAP_ANSWER_TOO_LONG:`Luka {id} akceptuje odpowiedź dłuższą niż {max, plural, one {# znak} few {# znaki} many {# znaków} other {# znaku}}, a uczeń nie wpisze tak długiej odpowiedzi. Skróć ją.`,GAP_NUMBER_INVALID:`Luka {id}: „{value}” nie jest liczbą.`,GAP_ALT_EMPTY:`Luka {id} ma pustą odpowiedź alternatywną.`,GAP_ALT_DUPLICATE:`Luka {id} akceptuje „{value}” dwa razy.`,GAP_TOLERANCE_TEXT:`Luka {id}: tolerancja działa tylko w lukach liczbowych.`,"editor.label":`Luka`,"editor.answer":`Odpowiedź`,"editor.alternatives":`Akceptuj też`,"editor.alternativesHelp":`Inne zapisy lub synonimy, które też są poprawne.`,"editor.type":`Typ odpowiedzi`,"editor.value.type.text":`Tekst`,"editor.value.type.number":`Liczba`,"editor.case":`Wielkie litery`,"editor.value.case.insensitive":`Nie mają znaczenia`,"editor.value.case.sensitive":`Muszą się zgadzać`,"editor.marks":`Znaki diakrytyczne`,"editor.marksHelp":`Na przykład ą, ę, ł, ż.`,"editor.value.marks.strict":`Muszą się zgadzać`,"editor.value.marks.fold":`Nie mają znaczenia`,"editor.tolerance":`Tolerancja (±)`,"editor.width":`Szerokość w znakach`,"editor.variant":`Pole`,"editor.value.variant.inline":`Na słowo, rośnie do 40 znaków`,"editor.value.variant.resizable":`Rośnie z odpowiedzią do całej linii`,"editor.points":`Punkty`,"template.fill.label":`Uzupełnij luki`,"template.fill.heading":`Pająki i owady`,"template.fill.instruction":`Wpisz brakujące słowa.`,"template.fill.start":`Pająk ma`,"template.fill.answer1":`osiem`,"template.fill.middle":`nóg, a owad ma`,"template.fill.answer2":`sześć`,"template.fill.end":`.`},Qp={"ui.label":`Gap {n}`,"ui.labelPlain":`Gap`,"ui.solution":`Correct answer: {answer}`},$p={"ui.label":`Luka {n}`,"ui.labelPlain":`Luka`,"ui.solution":`Poprawna odpowiedź: {answer}`},em=`astl.gap`,tm=[{namespace:em,locale:`en`,messages:{...Qp,...Xp}},{namespace:em,locale:`pl`,messages:{...$p,...Zp}}],nm=E({gapDefinition:()=>um}),rm=[4,8,12,20,40];function im(e){return Wl(e,`type`,[`text`,`number`],`text`)===`number`}function am(e){return[G(e,`answer`)??``,...K(e,`astl-alt`).map(q)]}function om(e,t){return{...t,case:Wl(e,`case`,[`insensitive`,`sensitive`],t.case),marks:Wl(e,`marks`,[`strict`,`fold`],t.marks)}}function sm(e,t){let n=G(e,`id`)??``,r=im(e),i=G(e,`answer`)??``,a=om(e,t.profile),o=e=>{if(!r)return al(e,a,t.lang);let n=_l(e,t.lang);return n===null?null:String(n)},s=new Set,c={id:n,max:500};if(i.trim()===``)t.report(`GAP_ANSWER_MISSING`,{id:n});else if(i.length>500)t.report(`GAP_ANSWER_TOO_LONG`,c);else{let e=o(i);e===null?t.report(`GAP_NUMBER_INVALID`,{id:n,value:i}):s.add(e)}for(let r of K(e,`astl-alt`)){let e=q(r);if(e.length>500){t.report(`GAP_ANSWER_TOO_LONG`,c,{child:r});continue}let i=e.trim()===``?void 0:o(e);i===void 0?t.report(`GAP_ALT_EMPTY`,{id:n},{child:r}):i===null?t.report(`GAP_NUMBER_INVALID`,{id:n,value:e},{child:r}):s.has(i)?t.report(`GAP_ALT_DUPLICATE`,{id:n,value:e},{severity:`warning`,child:r}):s.add(i)}!r&&G(e,`tolerance`)!==null&&t.report(`GAP_TOLERANCE_TEXT`,{id:n},{severity:`warning`})}function cm(e,t){let n=t.opaque(),r=am(e);return im(e)?[{id:n,kind:`number`,key:{values:r.map(e=>_l(e,t.lang)).filter(e=>e!==null),tolerance:Hl(e,`tolerance`)??0,lang:t.lang}}]:[{id:n,kind:`text`,key:{accept:r,profile:{...om(e,t.profile)},lang:t.lang}}]}function lm(e,t){let n=J(e,Yp,t),r=Math.max(...am(e).map(e=>[...e.trim()].length)),i=Ul(e,`width`)??rm.find(e=>e>=r)??40;return{...n,attrs:{...n.attrs,size:String(i)}}}var um={manifest:Yp,messages:tm,validate:sm,slots:cm,toView:lm},dm=/^-?(\d+(\.\d+)?|\.\d+)$/,fm=1e-9,pm=e=>e!==null&&dm.test(e.trim())?Number(e):null;function mm(e){let t=(e??``).trim().split(/\s+/).filter(Boolean),n=[];for(let e of t){let[t=null,r=null,i]=e.split(`,`).map(e=>pm(e));if(t===null||r===null||i!==void 0)return null;n.push([t,r])}return n}var hm=e=>{let t=e(`shape`);return t===`circle`||t===`polygon`?t:`rect`};function gm(e){let t=t=>pm(e(t))??0;return{shape:hm(e),x:t(`x`),y:t(`y`),width:t(`width`),height:t(`height`),r:t(`r`),points:mm(e(`points`))??[]}}function _m(e){let t=0;return e.forEach(([n,r],i)=>{let[a,o]=e[(i+1)%e.length]??[n,r];t+=n*o-a*r}),t}function vm(e){let t=hm(e),n=(...t)=>t.every(t=>pm(e(t))!==null);if(t===`polygon`){let t=mm(e(`points`));return t===null||t.length<3||t.length>64?`points`:t.some(([e,t])=>e<0||e>100||t<0||t>100)?`outside`:Math.abs(_m(t))>fm?null:`empty`}let{x:r,y:i,width:a,height:o,r:s}=gm(e);return t===`circle`?n(`x`,`y`,`r`)?r-s<-1e-9||r+s>100.000000001||i<0||i>100?`outside`:s>0?null:`empty`:`incomplete`:n(`x`,`y`,`width`,`height`)?r<0||i<0||r+a>100.000000001||i+o>100.000000001?`outside`:a>0&&o>0?null:`empty`:`incomplete`}function ym(e,t){let{shape:n,x:r,y:i,width:a,height:o,r:s,points:c}=e;if(n===`circle`)return{left:r-s,top:i-s*t,right:r+s,bottom:i+s*t};if(n===`rect`)return{left:r,top:i,right:r+a,bottom:i+o};let l={left:100,top:100,right:0,bottom:0};for(let[e,t]of c)l.left=Math.min(l.left,e),l.top=Math.min(l.top,t),l.right=Math.max(l.right,e),l.bottom=Math.max(l.bottom,t);return l}function bm(e){if(e.shape===`circle`)return[e.x,e.y];let t=ym(e,1);return[(t.left+t.right)/2,(t.top+t.bottom)/2]}function xm(e,t){return e.shape===`circle`?Math.PI*e.r*e.r*t:e.shape===`rect`?e.width*e.height:Math.abs(_m(e.points))/2}function Sm(e,t){return e.map((e,n)=>({item:e,index:n,at:t(e)})).sort((e,t)=>e.at[1]-t.at[1]||e.at[0]-t.at[0]||e.index-t.index).map(({item:e})=>e)}var Cm={tag:`astl-hotspot`,version:1,display:`block`,graded:!0,attributes:[{name:`src`,type:`url`,visibility:`public`,required:!0},{name:`alt`,type:`string`,visibility:`public`,required:!0},{name:`width`,type:`integer`,visibility:`public`,min:1},{name:`height`,type:`integer`,visibility:`public`,min:1},{name:`multiple`,type:`boolean`,visibility:`public`,default:!1},{name:`outline`,type:`boolean`,visibility:`public`,default:!1}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-hotspot-region`,visibility:`public`,content:`text`,min:2,max:30,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`shape`,type:`enum`,visibility:`public`,values:[`rect`,`circle`,`polygon`],default:`rect`},{name:`x`,type:`number`,visibility:`public`,min:0,max:100},{name:`y`,type:`number`,visibility:`public`,min:0,max:100},{name:`width`,type:`number`,visibility:`public`,min:0,max:100},{name:`height`,type:`number`,visibility:`public`,min:0,max:100},{name:`r`,type:`number`,visibility:`public`,min:0,max:50},{name:`points`,type:`string`,visibility:`public`},{name:`label`,type:`string`,visibility:`public`},{name:`correct`,type:`boolean`,visibility:`private`,default:!1}]}],scoring:{default:`all`,modes:{all:`all-correct`,"per-region":`proportional`}},variants:null,slotKinds:[`flag`],issues:[`HOTSPOT_ALT_EMPTY`,`HOTSPOT_REGION_INCOMPLETE`,`HOTSPOT_REGION_POINTS`,`HOTSPOT_REGION_OUTSIDE`,`HOTSPOT_REGION_EMPTY`,`HOTSPOT_CORRECT_MISSING`,`HOTSPOT_SINGLE_MANY_CORRECT`,`HOTSPOT_ALL_CORRECT`,`HOTSPOT_PROMPT_EMPTY`],messages:`astl.hotspot`,a11y:{pattern:`a group of native radio buttons (one right place) or checkboxes (several), named by the alt text: Tab reaches the areas, Space picks one and picks it again to undo; in a radio group the arrow keys pick the next area`,keys:[`Tab`,`Space`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`]},cssParts:[`hotspot`,`prompt`,`picture`,`region`,`marker`,`verdict`,`solution`]},wm={HOTSPOT_ALT_EMPTY:`Find it in the picture {id}: the alt text is empty. Describe the picture: students who cannot see it hear the alt text, and it names the places to pick.`,HOTSPOT_REGION_INCOMPLETE:`Find it in the picture {id}: place {region} lacks a value of its shape ({shape, select, circle {the centre and the radius} other {the position, the width and the height}}).`,HOTSPOT_REGION_POINTS:`Find it in the picture {id}: the polygon {region} needs 3 to 64 points, written as x,y pairs.`,HOTSPOT_REGION_OUTSIDE:`Find it in the picture {id}: place {region} reaches outside the picture.`,HOTSPOT_REGION_EMPTY:`Find it in the picture {id}: place {region} has no size.`,HOTSPOT_CORRECT_MISSING:`Find it in the picture {id}: no place is marked as right.`,HOTSPOT_SINGLE_MANY_CORRECT:`Find it in the picture {id}: {count} places are right, but students pick only one. Mark one, or let students pick several.`,HOTSPOT_ALL_CORRECT:`Find it in the picture {id}: every place is right, so picking them all is the answer. Add places that are not right.`,HOTSPOT_PROMPT_EMPTY:`Find it in the picture {id} has an empty task text.`,"editor.label":`Find it in the picture`,"editor.regions":`Places to pick`,"editor.regionsHelp":`Draw every place students can pick, right and wrong ones. A place's label is its name for screen readers: say what it shows, never whether it is right.`,"editor.alt":`Alt text`,"editor.altHelp":`What the picture shows, for students who cannot see it. Do not give the answer away.`,"editor.correct":`Right places`,"editor.correctHelp":`Students pick these. Every other place is a wrong one.`,"editor.multiple":`Several places can be right`,"editor.outline":`Outline the places under the pointer`,"editor.scoring":`Scoring`,"editor.scoringHelp":`With points for each place, every place picked or left as it should be counts.`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-region":`Points for each place`,"editor.points":`Points`,"template.prompt":`Where is it? Pick the place.`,"template.place1":`The left half`,"template.place2":`The right half`,"template.find.label":`Find it in the picture`,"template.find.heading":`Corners and centre`,"template.find.instruction":`Look at the picture carefully.`,"template.find.prompt":`Pick every place that matches the task.`,"template.find.topLeft":`Top left corner`,"template.find.topRight":`Top right corner`,"template.find.centre":`Centre`,"template.find.bottomLeft":`Bottom left corner`,"template.find.bottomRight":`Bottom right corner`},Tm={HOTSPOT_ALT_EMPTY:`Znajdź na obrazku {id}: tekst alternatywny jest pusty. Opisz obrazek: uczniowie, którzy go nie widzą, słyszą tekst alternatywny, a on nazywa miejsca do wskazania.`,HOTSPOT_REGION_INCOMPLETE:`Znajdź na obrazku {id}: miejscu {region} brakuje wartości jego kształtu ({shape, select, circle {środka i promienia} other {położenia, szerokości i wysokości}}).`,HOTSPOT_REGION_POINTS:`Znajdź na obrazku {id}: wielokąt {region} potrzebuje od 3 do 64 punktów zapisanych jako pary x,y.`,HOTSPOT_REGION_OUTSIDE:`Znajdź na obrazku {id}: miejsce {region} wychodzi poza obrazek.`,HOTSPOT_REGION_EMPTY:`Znajdź na obrazku {id}: miejsce {region} nie ma rozmiaru.`,HOTSPOT_CORRECT_MISSING:`Znajdź na obrazku {id}: żadne miejsce nie jest oznaczone jako właściwe.`,HOTSPOT_SINGLE_MANY_CORRECT:`Znajdź na obrazku {id}: właściwych miejsc jest {count}, a uczeń wskazuje tylko jedno. Oznacz jedno albo pozwól wskazać kilka.`,HOTSPOT_ALL_CORRECT:`Znajdź na obrazku {id}: wszystkie miejsca są właściwe, więc wystarczy wskazać wszystkie. Dodaj miejsca, które nie są właściwe.`,HOTSPOT_PROMPT_EMPTY:`Znajdź na obrazku {id} ma pustą treść zadania.`,"editor.label":`Znajdź na obrazku`,"editor.regions":`Miejsca do wskazania`,"editor.regionsHelp":`Narysuj wszystkie miejsca, które uczeń może wskazać, właściwe i niewłaściwe. Etykieta miejsca to jego nazwa dla czytników ekranu: powiedz, co pokazuje, nigdy czy jest właściwe.`,"editor.alt":`Tekst alternatywny`,"editor.altHelp":`Co pokazuje obrazek, dla uczniów, którzy go nie widzą. Nie zdradzaj odpowiedzi.`,"editor.correct":`Właściwe miejsca`,"editor.correctHelp":`Te miejsca uczeń ma wskazać. Każde inne jest niewłaściwe.`,"editor.multiple":`Kilka miejsc może być właściwych`,"editor.outline":`Obrysuj miejsce pod wskaźnikiem`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Przy punktach za każde miejsce liczy się każde miejsce wskazane albo pominięte tak, jak powinno.`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-region":`Punkty za każde miejsce`,"editor.points":`Punkty`,"template.prompt":`Gdzie to jest? Wskaż miejsce.`,"template.place1":`Lewa połowa`,"template.place2":`Prawa połowa`,"template.find.label":`Znajdź na obrazku`,"template.find.heading":`Rogi i środek`,"template.find.instruction":`Przyjrzyj się uważnie obrazkowi.`,"template.find.prompt":`Wskaż wszystkie miejsca, które pasują do zadania.`,"template.find.topLeft":`Lewy górny róg`,"template.find.topRight":`Prawy górny róg`,"template.find.centre":`Środek`,"template.find.bottomLeft":`Lewy dolny róg`,"template.find.bottomRight":`Prawy dolny róg`},Em={"ui.single":`Pick the right place in the picture.`,"ui.multiple":`Pick every right place in the picture.`,"ui.instructions":`Space picks a place, and picks it again to undo.`,"ui.area":`Area {n}`,"ui.solution":`Right place`,"ui.missed":`missed`},Dm={"ui.single":`Wskaż właściwe miejsce na obrazku.`,"ui.multiple":`Wskaż wszystkie właściwe miejsca na obrazku.`,"ui.instructions":`Spacja zaznacza miejsce, a ponowne naciśnięcie cofa wybór.`,"ui.area":`Obszar {n}`,"ui.solution":`Właściwe miejsce`,"ui.missed":`pominięte`},Om=`astl.hotspot`,km=[{namespace:Om,locale:`en`,messages:{...Em,...wm}},{namespace:Om,locale:`pl`,messages:{...Dm,...Tm}}],Am=E({hotspotDefinition:()=>zm}),jm=`astl-hotspot-region`,Mm=e=>G(e,`id`)??``,Nm=e=>t=>G(e,t),Pm=e=>Vl(e,`correct`),Fm=e=>Sm(e,e=>bm(gm(Nm(e))));function Im(e,t){let n=Mm(e);(G(e,`alt`)??``).trim()===``&&t.report(`HOTSPOT_ALT_EMPTY`,{id:n});let r=K(e,jm);for(let e of r){let r={id:n,region:Mm(e)},i=vm(Nm(e));if(i===`incomplete`){let n=gm(Nm(e)).shape;t.report(`HOTSPOT_REGION_INCOMPLETE`,{...r,shape:n},{child:e})}else i===`points`?t.report(`HOTSPOT_REGION_POINTS`,r,{child:e}):i===`outside`?t.report(`HOTSPOT_REGION_OUTSIDE`,r,{child:e}):i===`empty`&&t.report(`HOTSPOT_REGION_EMPTY`,r,{child:e})}let i=r.filter(Pm).length,a=Vl(e,`multiple`);i===0?t.report(`HOTSPOT_CORRECT_MISSING`,{id:n}):!a&&i>1?t.report(`HOTSPOT_SINGLE_MANY_CORRECT`,{id:n,count:i}):i===r.length&&t.report(`HOTSPOT_ALL_CORRECT`,{id:n},{severity:`warning`});for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`HOTSPOT_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function Lm(e,t){return Fm(K(e,jm)).map(e=>({id:t.opaque(Mm(e)),kind:`flag`,key:{correct:Pm(e)}}))}function Rm(e,t){let n=J(e,Cm,t),r=e=>n.children.filter(t=>O(t,e)),i=r(jm).map(e=>({...e,children:[]}));return{...n,children:[...r(`astl-prompt`),...Fm(i)]}}var zm={manifest:Cm,messages:km,validate:Im,slots:Lm,toView:Rm},Bm={tag:`astl-image-drop`,version:1,display:`block`,graded:!0,attributes:[{name:`src`,type:`url`,visibility:`public`,required:!0},{name:`alt`,type:`string`,visibility:`public`,required:!0},{name:`width`,type:`integer`,visibility:`public`,min:1},{name:`height`,type:`integer`,visibility:`public`,min:1}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-image-drop-zone`,visibility:`public`,content:`text`,min:1,max:20,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`x`,type:`number`,visibility:`public`,min:0,max:100},{name:`y`,type:`number`,visibility:`public`,min:0,max:100},{name:`width`,type:`number`,visibility:`public`,min:0,max:100},{name:`height`,type:`number`,visibility:`public`,min:0,max:100},{name:`label`,type:`string`,visibility:`public`},{name:`answer`,type:`string`,visibility:`private`,required:!0}]},{tag:`astl-image-drop-label`,visibility:`public`,content:`inline`,min:1,max:30,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0}]}],scoring:{default:`per-zone`,modes:{"per-zone":`proportional`,all:`all-correct`}},variants:null,slotKinds:[`choice`],issues:[`IMAGE_DROP_ALT_EMPTY`,`IMAGE_DROP_ZONE_INCOMPLETE`,`IMAGE_DROP_ZONE_OUTSIDE`,`IMAGE_DROP_ZONE_EMPTY`,`IMAGE_DROP_ANSWER_UNKNOWN`,`IMAGE_DROP_LABEL_TWICE`,`IMAGE_DROP_LABEL_EMPTY`,`IMAGE_DROP_LABEL_ALT_EMPTY`,`IMAGE_DROP_LABEL_DUPLICATE`,`IMAGE_DROP_LABEL_LINK`,`IMAGE_DROP_PROMPT_EMPTY`],messages:`astl.image-drop`,a11y:{pattern:`toggle buttons with pick and place: Space or Enter picks a label, the arrow keys choose a zone (or Tab to a zone) and Enter puts it there; Enter on a filled zone sends its label back, on an empty one waits for a label the arrow keys choose; Escape cancels; or drag a label onto a zone (with touch after a long press), or tap a label and then a zone`,keys:[`Tab`,`Space`,`Enter`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`Escape`]},cssParts:[`image-drop`,`prompt`,`tray`,`label`,`picture`,`zone`,`drop`,`verdict`,`solution`]},Vm={IMAGE_DROP_ALT_EMPTY:`Labels on a picture {id}: the alt text is empty. Describe the picture: students who cannot see it hear the alt text, and it names the zones.`,IMAGE_DROP_ZONE_INCOMPLETE:`Labels on a picture {id}: zone {zone} lacks its position, width or height.`,IMAGE_DROP_ZONE_OUTSIDE:`Labels on a picture {id}: zone {zone} reaches outside the picture.`,IMAGE_DROP_ZONE_EMPTY:`Labels on a picture {id}: zone {zone} has no size.`,IMAGE_DROP_ANSWER_UNKNOWN:`Labels on a picture {id}: the right label of zone {zone} is “{answer}”, but no label has that id.`,IMAGE_DROP_LABEL_TWICE:`Labels on a picture {id}: the label “{label}” is the right one for two zones, but a label goes on one zone only.`,IMAGE_DROP_LABEL_EMPTY:`Labels on a picture {id}: label {label} is empty.`,IMAGE_DROP_LABEL_ALT_EMPTY:`Labels on a picture {id}: label {label} shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell the labels apart.`,IMAGE_DROP_LABEL_DUPLICATE:`Labels on a picture {id}: two labels say “{text}”, so students cannot tell them apart.`,IMAGE_DROP_LABEL_LINK:`Labels on a picture {id}: the label “{label}” contains a link. Labels are buttons, so a link inside one cannot work. Remove the link.`,IMAGE_DROP_PROMPT_EMPTY:`Labels on a picture {id} has an empty task text.`,"editor.label":`Labels on a picture`,"editor.zones":`Zones`,"editor.zonesHelp":`Draw a zone for every label that belongs on the picture. A zone's label is its name for screen readers, never the answer.`,"editor.alt":`Alt text`,"editor.altHelp":`What the picture shows, for students who cannot see it. Do not give the answers away.`,"editor.answers":`Right label of each zone`,"editor.answersHelp":`A label goes on one zone only; labels no zone takes are extra ones.`,"editor.scoring":`Scoring`,"editor.scoringHelp":`With points for each zone, every zone with its right label counts.`,"editor.value.scoring.per-zone":`Points for each zone`,"editor.value.scoring.all":`All or nothing`,"editor.points":`Points`,"template.prompt":`Put each label on its place in the picture.`,"template.label1":`First label`,"template.label2":`Second label`,"template.drag.label":`Drag labels onto the picture`,"template.drag.heading":`Top, middle and bottom`,"template.drag.instruction":`Look at the picture and the labels below it.`,"template.drag.prompt":`Put each label on the right zone.`,"template.drag.label1":`Top`,"template.drag.label2":`Middle`,"template.drag.label3":`Bottom`,"template.drag.label4":`Extra label`},Hm={IMAGE_DROP_ALT_EMPTY:`Podpisy na obrazku {id}: tekst alternatywny jest pusty. Opisz obrazek: uczniowie, którzy go nie widzą, słyszą tekst alternatywny, a on nazywa strefy.`,IMAGE_DROP_ZONE_INCOMPLETE:`Podpisy na obrazku {id}: strefie {zone} brakuje położenia, szerokości albo wysokości.`,IMAGE_DROP_ZONE_OUTSIDE:`Podpisy na obrazku {id}: strefa {zone} wychodzi poza obrazek.`,IMAGE_DROP_ZONE_EMPTY:`Podpisy na obrazku {id}: strefa {zone} nie ma rozmiaru.`,IMAGE_DROP_ANSWER_UNKNOWN:`Podpisy na obrazku {id}: właściwy podpis strefy {zone} to „{answer}”, ale żaden podpis nie ma takiego identyfikatora.`,IMAGE_DROP_LABEL_TWICE:`Podpisy na obrazku {id}: podpis „{label}” jest właściwy dla dwóch stref, a podpis trafia tylko do jednej.`,IMAGE_DROP_LABEL_EMPTY:`Podpisy na obrazku {id}: podpis {label} jest pusty.`,IMAGE_DROP_LABEL_ALT_EMPTY:`Podpisy na obrazku {id}: podpis {label} to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń odróżnił podpisy.`,IMAGE_DROP_LABEL_DUPLICATE:`Podpisy na obrazku {id}: dwa podpisy brzmią „{text}”, więc uczniowie nie odróżnią ich od siebie.`,IMAGE_DROP_LABEL_LINK:`Podpisy na obrazku {id}: podpis „{label}” zawiera link. Podpisy są przyciskami, więc link w nich nie zadziała. Usuń link.`,IMAGE_DROP_PROMPT_EMPTY:`Podpisy na obrazku {id} mają pustą treść zadania.`,"editor.label":`Podpisy na obrazku`,"editor.zones":`Strefy`,"editor.zonesHelp":`Narysuj strefę dla każdego podpisu, który należy do obrazka. Etykieta strefy to jej nazwa dla czytników ekranu, nigdy odpowiedź.`,"editor.alt":`Tekst alternatywny`,"editor.altHelp":`Co pokazuje obrazek, dla uczniów, którzy go nie widzą. Nie zdradzaj odpowiedzi.`,"editor.answers":`Właściwy podpis każdej strefy`,"editor.answersHelp":`Podpis trafia tylko do jednej strefy; podpisy, których nie wybrała żadna strefa, są dodatkowe.`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Przy punktach za każdą strefę liczy się każda strefa z właściwym podpisem.`,"editor.value.scoring.per-zone":`Punkty za każdą strefę`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.points":`Punkty`,"template.prompt":`Umieść każdy podpis we właściwym miejscu obrazka.`,"template.label1":`Pierwszy podpis`,"template.label2":`Drugi podpis`,"template.drag.label":`Przeciągnij podpisy na obrazek`,"template.drag.heading":`Góra, środek i dół`,"template.drag.instruction":`Przyjrzyj się obrazkowi i podpisom pod nim.`,"template.drag.prompt":`Umieść każdy podpis we właściwej strefie.`,"template.drag.label1":`Góra`,"template.drag.label2":`Środek`,"template.drag.label3":`Dół`,"template.drag.label4":`Dodatkowy podpis`},Um={"ui.hint":`Put each label on its zone of the picture.`,"ui.instructions":`Press Space to pick up a label. Then choose a zone with the arrow keys and press Enter, or press a zone. Escape cancels.`,"ui.tray":`Labels`,"ui.allPlaced":`Every label is on the picture.`,"ui.zone":`Zone {n}`,"ui.zoneNamed":`Zone {n}, {name}`,"ui.zoneHolds":`Zone {n}: {label}`,"ui.zoneHoldsNamed":`Zone {n}: {label}, {name}`,"ui.zoneEmpty":`Zone {n}: empty`,"ui.zoneEmptyNamed":`Zone {n}, {name}: empty`,"ui.solution":`Right label:`,"ui.announce.pick":`Picked up “{label}”. Choose a zone with the arrow keys and press Enter, or press a zone.`,"ui.announce.tray":`Back to the labels`,"ui.announce.put":`Put “{label}” on {zone}, {placed} of {total} zones filled`,"ui.announce.swap":`Put “{label}” on {zone}; “{old}” went back to the labels`,"ui.announce.back":`“{label}” went back to the labels`,"ui.announce.cancel":`“{label}” stays where it was.`,"ui.announce.wait":`{zone} waits for a label: choose one with the arrow keys and press Enter.`,"ui.announce.label":`“{label}”`,"ui.announce.labelOn":`“{label}”, on {zone}`,"ui.announce.stayEmpty":`{zone} stays as it was.`},Wm={"ui.hint":`Umieść każdy podpis w jego strefie na obrazku.`,"ui.instructions":`Naciśnij spację, aby podnieść podpis. Potem wybierz strefę strzałkami i naciśnij Enter albo naciśnij strefę. Escape anuluje.`,"ui.tray":`Podpisy`,"ui.allPlaced":`Wszystkie podpisy są na obrazku.`,"ui.zone":`Strefa {n}`,"ui.zoneNamed":`Strefa {n}, {name}`,"ui.zoneHolds":`Strefa {n}: {label}`,"ui.zoneHoldsNamed":`Strefa {n}: {label}, {name}`,"ui.zoneEmpty":`Strefa {n}: pusta`,"ui.zoneEmptyNamed":`Strefa {n}, {name}: pusta`,"ui.solution":`Właściwy podpis:`,"ui.announce.pick":`Podniesiono „{label}”. Wybierz strefę strzałkami i naciśnij Enter albo naciśnij strefę.`,"ui.announce.tray":`Z powrotem do podpisów`,"ui.announce.put":`Umieszczono „{label}”: {zone}, wypełnione strefy: {placed} z {total}`,"ui.announce.swap":`Umieszczono „{label}”: {zone}; „{old}” wrócił do podpisów`,"ui.announce.back":`„{label}” wrócił do podpisów`,"ui.announce.cancel":`„{label}” zostaje na miejscu.`,"ui.announce.wait":`{zone} czeka na podpis: wybierz go strzałkami i naciśnij Enter.`,"ui.announce.label":`„{label}”`,"ui.announce.labelOn":`„{label}”, jest w: {zone}`,"ui.announce.stayEmpty":`{zone} zostaje bez zmian.`},Gm=`astl.image-drop`,Km=[{namespace:Gm,locale:`en`,messages:{...Um,...Vm}},{namespace:Gm,locale:`pl`,messages:{...Wm,...Hm}}],qm=E({imageDropDefinition:()=>rh}),Jm=`astl-image-drop-zone`,Ym=`astl-image-drop-label`,Xm=`labels`,Zm=e=>G(e,`id`)??``,Qm=e=>G(e,`answer`)??``,$m=e=>e.children.some(e=>O(e)&&(e.tag===`a`||$m(e)));function eh(e,t){let n=Zm(e);(G(e,`alt`)??``).trim()===``&&t.report(`IMAGE_DROP_ALT_EMPTY`,{id:n});let r=K(e,Ym),i=new Set(r.map(Zm)),a=new Set;for(let o of K(e,Jm)){let e={id:n,zone:Zm(o)},s=vm(e=>G(o,e));s===`incomplete`?t.report(`IMAGE_DROP_ZONE_INCOMPLETE`,e,{child:o}):s===`outside`?t.report(`IMAGE_DROP_ZONE_OUTSIDE`,e,{child:o}):s===`empty`&&t.report(`IMAGE_DROP_ZONE_EMPTY`,e,{child:o});let c=Qm(o);if(!i.has(c))t.report(`IMAGE_DROP_ANSWER_UNKNOWN`,{...e,answer:c},{child:o});else if(a.has(c)){let e=r.find(e=>Zm(e)===c),i=(e===void 0?``:Kl(e))||c;t.report(`IMAGE_DROP_LABEL_TWICE`,{id:n,label:i},{child:o})}a.add(c)}let o=new Set;for(let e of r){let r=Kl(e);if($m(e)&&t.report(`IMAGE_DROP_LABEL_LINK`,{id:n,label:r||Zm(e)},{child:e}),r===``){ql(e)?t.report(`IMAGE_DROP_LABEL_ALT_EMPTY`,{id:n,label:Zm(e)},{child:e}):t.report(`IMAGE_DROP_LABEL_EMPTY`,{id:n,label:Zm(e)},{child:e});continue}let i=al(r,t.profile,t.lang);o.has(i)&&t.report(`IMAGE_DROP_LABEL_DUPLICATE`,{id:n,text:r},{child:e}),o.add(i)}for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`IMAGE_DROP_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function th(e,t){return K(e,Jm).map(e=>({id:t.opaque(Zm(e)),kind:`choice`,key:{correct:t.opaque(Qm(e))}}))}function nh(e,t){let n=J(e,Bm,t),r=e=>n.children.filter(t=>O(t,e)),i=r(Jm).map(e=>({...e,children:[]})),a=t.permute(r(Ym),{salt:Xm,avoidOriginal:!0});return{...n,children:[...r(`astl-prompt`),...i,...a]}}var rh={manifest:Bm,messages:Km,validate:eh,slots:th,toView:nh},ih={tag:`astl-image-label`,version:1,display:`block`,graded:!0,attributes:[{name:`src`,type:`url`,visibility:`public`,required:!0},{name:`alt`,type:`string`,visibility:`public`,required:!0},{name:`width`,type:`integer`,visibility:`public`,min:1},{name:`height`,type:`integer`,visibility:`public`,min:1},{name:`case`,type:`enum`,visibility:`private`,values:[`insensitive`,`sensitive`],default:`insensitive`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-image-label-pin`,visibility:`public`,content:`text`,min:1,max:20,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`x`,type:`number`,visibility:`public`,required:!0,min:0,max:100},{name:`y`,type:`number`,visibility:`public`,required:!0,min:0,max:100},{name:`label`,type:`string`,visibility:`private`,required:!0},{name:`alternatives`,type:`string`,visibility:`private`}]}],scoring:{default:`per-pin`,modes:{"per-pin":`proportional`,all:`all-correct`}},variants:null,slotKinds:[`text`],issues:[`IMAGE_LABEL_ALT_EMPTY`,`IMAGE_LABEL_ANSWER_EMPTY`,`IMAGE_LABEL_ANSWER_TOO_LONG`,`IMAGE_LABEL_ANSWER_DUPLICATE`,`IMAGE_LABEL_PROMPT_EMPTY`],messages:`astl.image-label`,a11y:{pattern:`native text fields named by their number; focusing one highlights its pin on the picture, and pressing a pin focuses its field (pins are for the pointer only, hidden from assistive technology)`,keys:[`Tab`]},cssParts:[`image-label`,`prompt`,`picture`,`pin`,`answers`,`input`,`verdict`,`solution`]},ah={IMAGE_LABEL_ALT_EMPTY:`Label the picture {id}: the alt text is empty. Describe the picture for students who cannot see it.`,IMAGE_LABEL_ANSWER_EMPTY:`Label the picture {id}: pin {pin} has no answer.`,IMAGE_LABEL_ANSWER_TOO_LONG:`Label the picture {id}: an answer of pin {pin} is longer than {max} characters, so no student's answer could match it.`,IMAGE_LABEL_ANSWER_DUPLICATE:`Label the picture {id}: pin {pin} accepts “{value}” twice.`,IMAGE_LABEL_PROMPT_EMPTY:`Label the picture {id} has an empty task text.`,"editor.label":`Label the picture`,"editor.pins":`Pins`,"editor.pinsHelp":`A pin's label is its answer: what students write next to its number.`,"editor.alt":`Alt text`,"editor.altHelp":`What the picture shows, for students who cannot see it. Do not give the answers away.`,"editor.alternatives":`Other accepted answers`,"editor.alternativesHelp":`Other ways to write a pin's answer, separated by |, for example Cracow|Krakow.`,"editor.case":`Capital letters`,"editor.value.case.insensitive":`Do not matter`,"editor.value.case.sensitive":`Matter`,"editor.scoring":`Scoring`,"editor.scoringHelp":`With points for each pin, every pin with a right answer counts.`,"editor.value.scoring.per-pin":`Points for each pin`,"editor.value.scoring.all":`All or nothing`,"editor.points":`Points`,"template.prompt":`Write the name of each numbered place.`,"template.answer1":`First name`,"template.answer2":`Second name`,"template.label.label":`Label the picture`,"template.label.heading":`Three parts of the picture`,"template.label.instruction":`Look at the numbered pins on the picture.`,"template.label.prompt":`Write what each pin shows.`,"template.label.top":`Top`,"template.label.centre":`Centre`,"template.label.centreAlternative":`Center`,"template.label.bottom":`Bottom`},oh={IMAGE_LABEL_ALT_EMPTY:`Podpisz obrazek {id}: tekst alternatywny jest pusty. Opisz obrazek dla uczniów, którzy go nie widzą.`,IMAGE_LABEL_ANSWER_EMPTY:`Podpisz obrazek {id}: pinezka {pin} nie ma odpowiedzi.`,IMAGE_LABEL_ANSWER_TOO_LONG:`Podpisz obrazek {id}: jedna z odpowiedzi pinezki {pin} ma ponad {max} znaków, więc żadna odpowiedź ucznia jej nie dopasuje.`,IMAGE_LABEL_ANSWER_DUPLICATE:`Podpisz obrazek {id}: pinezka {pin} dwa razy przyjmuje „{value}”.`,IMAGE_LABEL_PROMPT_EMPTY:`Podpisz obrazek {id} ma pustą treść zadania.`,"editor.label":`Podpisz obrazek`,"editor.pins":`Pinezki`,"editor.pinsHelp":`Etykieta pinezki to jej odpowiedź: to, co uczeń wpisuje przy jej numerze.`,"editor.alt":`Tekst alternatywny`,"editor.altHelp":`Co pokazuje obrazek, dla uczniów, którzy go nie widzą. Nie zdradzaj odpowiedzi.`,"editor.alternatives":`Inne przyjmowane odpowiedzi`,"editor.alternativesHelp":`Inne zapisy odpowiedzi pinezki, rozdzielone znakiem |, na przykład Krakow|Cracow.`,"editor.case":`Wielkie litery`,"editor.value.case.insensitive":`Nie mają znaczenia`,"editor.value.case.sensitive":`Mają znaczenie`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Przy punktach za każdą pinezkę liczy się każda pinezka z dobrą odpowiedzią.`,"editor.value.scoring.per-pin":`Punkty za każdą pinezkę`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.points":`Punkty`,"template.prompt":`Wpisz nazwę każdego ponumerowanego miejsca.`,"template.answer1":`Pierwsza nazwa`,"template.answer2":`Druga nazwa`,"template.label.label":`Podpisz obrazek`,"template.label.heading":`Trzy części obrazka`,"template.label.instruction":`Przyjrzyj się ponumerowanym pinezkom na obrazku.`,"template.label.prompt":`Wpisz, co pokazuje każda pinezka.`,"template.label.top":`Góra`,"template.label.centre":`Środek`,"template.label.centreAlternative":`Srodek`,"template.label.bottom":`Dół`},sh={"ui.hint":`Write the name of each numbered pin.`,"ui.input":`Pin {n}`,"ui.solution":`Correct answer:`},ch={"ui.hint":`Wpisz nazwę każdej ponumerowanej pinezki.`,"ui.input":`Pinezka {n}`,"ui.solution":`Poprawna odpowiedź:`},lh=`astl.image-label`,uh=[{namespace:lh,locale:`en`,messages:{...sh,...ah}},{namespace:lh,locale:`pl`,messages:{...ch,...oh}}],dh=E({imageLabelDefinition:()=>yh}),fh=`astl-image-label-pin`,ph=e=>G(e,`id`)??``;function mh(e){let t=(G(e,`alternatives`)??``).split(`|`).filter(e=>e.trim()!==``);return[G(e,`label`)??``,...t]}function hh(e,t){return{...t,case:Wl(e,`case`,[`insensitive`,`sensitive`],t.case)}}function gh(e,t){let n=ph(e);(G(e,`alt`)??``).trim()===``&&t.report(`IMAGE_LABEL_ALT_EMPTY`,{id:n});let r=hh(e,t.profile);for(let i of K(e,fh)){let e={id:n,pin:ph(i)},[a=``,...o]=mh(i);a.trim()===``&&t.report(`IMAGE_LABEL_ANSWER_EMPTY`,e,{child:i});let s=new Set;for(let n of[a,...o]){if(n.trim()===``)continue;if(n.length>500){t.report(`IMAGE_LABEL_ANSWER_TOO_LONG`,{...e,max:500},{child:i});continue}let a=al(n,r,t.lang);s.has(a)&&t.report(`IMAGE_LABEL_ANSWER_DUPLICATE`,{...e,value:n.trim()},{severity:`warning`,child:i}),s.add(a)}}for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`IMAGE_LABEL_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function _h(e,t){let n=hh(e,t.profile);return K(e,fh).map(e=>({id:t.opaque(ph(e)),kind:`text`,key:{accept:mh(e),profile:{...n},lang:t.lang}}))}function vh(e,t){let n=J(e,ih,t);return{...n,children:n.children.flatMap(e=>O(e,fh)?[{...e,children:[]}]:O(e,`astl-prompt`)?[e]:[])}}var yh={manifest:ih,messages:uh,validate:gh,slots:_h,toView:vh},bh={tag:`astl-long-answer`,version:1,display:`block`,graded:!1,attributes:[{name:`rows`,type:`integer`,min:1,max:20,default:5,visibility:`public`},{name:`minlength`,type:`integer`,min:0,max:2e3,visibility:`public`},{name:`maxlength`,type:`integer`,min:1,max:2e3,visibility:`public`},{name:`placeholder`,type:`string`,visibility:`public`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]}],scoring:null,variants:null,slotKinds:[`open`],issues:[`LONG_ANSWER_PROMPT_MISSING`,`LONG_ANSWER_LIMITS`],messages:`astl.long-answer`,a11y:{pattern:`multi-line textbox labelled by the prompt and described by its character counter`,keys:[`Tab`]},cssParts:[`long-answer`,`prompt`,`input`,`counter`,`hint`]},xh={LONG_ANSWER_PROMPT_MISSING:`Long answer {id} has no question: the box needs one as its label.`,LONG_ANSWER_LIMITS:`Long answer {id} asks for at least {min} characters but takes at most {max}.`,"editor.label":`Long answer`,"editor.rows":`Lines in the box`,"editor.rowsHelp":`One line makes a single-line answer.`,"editor.minlength":`Fewest characters`,"editor.minlengthHelp":`The student sees how many more to write.`,"editor.maxlength":`Most characters`,"editor.maxlengthHelp":`The box takes no more. Without a number: 2000.`,"editor.placeholder":`Hint in the empty box`,"editor.template.write":`Write your answer`,"template.prompt":`Type the question`,"template.write.title":`My favourite book`,"template.write.instruction":`Answer in a few full sentences. Your teacher will read your answer.`,"template.write.question":`Which book did you enjoy most this year, and why?`,"template.write.placeholder":`The book I enjoyed most was`},Sh={LONG_ANSWER_PROMPT_MISSING:`Długa odpowiedź {id} nie ma pytania, a pole potrzebuje go jako etykiety.`,LONG_ANSWER_LIMITS:`Długa odpowiedź {id} wymaga co najmniej {min} znaków, a przyjmuje najwyżej {max}.`,"editor.label":`Długa odpowiedź`,"editor.rows":`Wiersze pola`,"editor.rowsHelp":`Jeden wiersz daje odpowiedź w jednej linii.`,"editor.minlength":`Najmniej znaków`,"editor.minlengthHelp":`Uczeń widzi, ile jeszcze ma napisać.`,"editor.maxlength":`Najwięcej znaków`,"editor.maxlengthHelp":`Pole nie przyjmie więcej. Bez liczby: 2000.`,"editor.placeholder":`Podpowiedź w pustym polu`,"editor.template.write":`Napisz odpowiedź`,"template.prompt":`Wpisz pytanie`,"template.write.title":`Moja ulubiona książka`,"template.write.instruction":`Odpowiedz kilkoma pełnymi zdaniami. Twoją odpowiedź przeczyta nauczyciel.`,"template.write.question":`Która książka najbardziej Ci się podobała w tym roku i dlaczego?`,"template.write.placeholder":`Najbardziej podobała mi się książka`},Ch={"ui.count":`{count} of {max, plural, one {# character} other {# characters}}`,"ui.full":`The limit of {max, plural, one {# character} other {# characters}} is reached.`,"ui.more":`{count, plural, one {Write at least # more character.} other {Write at least # more characters.}}`},wh={"ui.count":`{count} z {max, plural, one {# znaku} few {# znaków} many {# znaków} other {# znaku}}`,"ui.full":`Osiągnięto limit {max, plural, one {# znaku} few {# znaków} many {# znaków} other {# znaku}}.`,"ui.more":`{count, plural, one {Napisz jeszcze co najmniej # znak.} few {Napisz jeszcze co najmniej # znaki.} many {Napisz jeszcze co najmniej # znaków.} other {Napisz jeszcze co najmniej # znaku.}}`},Th=`astl.long-answer`,Eh=[{namespace:Th,locale:`en`,messages:{...Ch,...xh}},{namespace:Th,locale:`pl`,messages:{...wh,...Sh}}],Dh=E({longAnswerDefinition:()=>Ah}),Oh=e=>e.some(e=>e.type===`text`?e.value.trim()!==``:e.tag===`img`?!!e.attrs.alt?.trim():Oh(e.children));function kh(e,t){let n=G(e,`id`)??``,r=K(e,`astl-prompt`)[0];r===void 0?t.report(`LONG_ANSWER_PROMPT_MISSING`,{id:n}):Oh(r.children)||t.report(`LONG_ANSWER_PROMPT_MISSING`,{id:n},{child:r});let i=Ul(e,`minlength`),a=Ul(e,`maxlength`);i!==null&&a!==null&&i>a&&t.report(`LONG_ANSWER_LIMITS`,{id:n,min:i,max:a})}var Ah={manifest:bh,messages:Eh,validate:kh,slots:(e,t)=>[{id:t.opaque(),kind:Ae,key:{}}],toView:(e,t)=>J(e,bh,t)},jh={tag:`astl-mark-words`,version:1,display:`block`,graded:!0,attributes:[],content:`flow`,children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[],place:`lead`},{tag:`astl-mark-word`,visibility:`public`,content:`inline`,min:1,max:100,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`correct`,type:`boolean`,default:!1,visibility:`private`}]}],scoring:{default:`all`,modes:{all:`all-correct`,"per-word":`proportional`}},variants:{default:`highlight`,values:[`highlight`,`strike`]},slotKinds:[`flag`],issues:[`MARK_WORDS_WORD_EMPTY`,`MARK_WORDS_WORD_LINK`,`MARK_WORDS_CORRECT_MISSING`,`MARK_WORDS_ALL_CORRECT`],messages:`astl.mark-words`,a11y:{pattern:`a group of checkboxes, named by the hint, under the prompt, with one tab stop (roving): Tab enters at the word used last, ArrowLeft and ArrowRight move along the words in reading order, Home and End go to the first and the last, Space or Enter selects a word or undoes it`,keys:[`Tab`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`Space`,`Enter`]},cssParts:[`prompt`,`mark-words`,`hint`,`word`,`verdict`,`solution`]},Mh={MARK_WORDS_WORD_EMPTY:`Passage {id}: word {word} has no text.`,MARK_WORDS_WORD_LINK:`Passage {id}: word {word} holds a link. A word to select cannot be a link too: take the link out of it.`,MARK_WORDS_CORRECT_MISSING:`Passage {id} has no word marked correct. Mark the words to select.`,MARK_WORDS_ALL_CORRECT:`Passage {id}: every word is marked correct, so selecting them all is the answer. Add words that are not to be selected.`,"editor.label":`Select words`,"editor.wrap":`Mark word`,"editor.correct":`Correct words: {checked} of {count}`,"editor.correctHelp":`Select words in the text and press Mark word to add them. A word that is not correct is a distractor.`,"editor.variant":`Mode`,"editor.value.variant.highlight":`Highlight`,"editor.value.variant.strike":`Cross out`,"editor.scoring":`Scoring`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-word":`Points for each word`,"editor.points":`Points`,"template.before":`Type your text here and mark the`,"template.word":`words`,"template.after":`to select.`,"template.select.label":`Select words`,"template.select.heading":`Life in the garden`,"template.select.instruction":`Read the text and answer the question.`,"template.select.prompt":`Which of them are animals?`,"template.select.before":`In the garden a`,"template.select.word1":`hedgehog`,"template.select.middle":`sleeps under a`,"template.select.word2":`bush`,"template.select.and":`and a`,"template.select.word3":`blackbird`,"template.select.after":`sings.`,"template.odd.label":`Cross out the odd word`,"template.odd.heading":`Fruit, colours and animals`,"template.odd.instruction":`Read each line carefully.`,"template.odd.prompt":`In each line, which word does not fit?`,"template.odd.a1":`apple`,"template.odd.a2":`pear`,"template.odd.a3":`carrot`,"template.odd.a4":`plum`,"template.odd.b1":`red`,"template.odd.b2":`blue`,"template.odd.b3":`green`,"template.odd.b4":`round`,"template.odd.c1":`dog`,"template.odd.c2":`table`,"template.odd.c3":`cat`,"template.odd.c4":`horse`},Nh={MARK_WORDS_WORD_EMPTY:`Tekst {id}: wyraz {word} jest pusty.`,MARK_WORDS_WORD_LINK:`Tekst {id}: wyraz {word} zawiera odnośnik. Wyraz do zaznaczenia nie może być też odnośnikiem: usuń z niego odnośnik.`,MARK_WORDS_CORRECT_MISSING:`Tekst {id} nie ma żadnego poprawnego wyrazu. Oznacz wyrazy, które uczeń ma zaznaczyć.`,MARK_WORDS_ALL_CORRECT:`Tekst {id}: wszystkie wyrazy są poprawne, więc wystarczy zaznaczyć wszystko. Dodaj wyrazy, których nie należy zaznaczać.`,"editor.label":`Zaznacz wyrazy`,"editor.wrap":`Oznacz wyraz`,"editor.correct":`Poprawne wyrazy: {checked} z {count}`,"editor.correctHelp":`Zaznacz wyrazy w tekście i naciśnij Oznacz wyraz, aby je dodać. Wyraz, który nie jest poprawny, to dystraktor.`,"editor.variant":`Tryb`,"editor.value.variant.highlight":`Podkreślanie`,"editor.value.variant.strike":`Skreślanie`,"editor.scoring":`Punktacja`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-word":`Punkty za każdy wyraz`,"editor.points":`Punkty`,"template.before":`Wpisz tu tekst i oznacz`,"template.word":`wyrazy`,"template.after":`do zaznaczenia.`,"template.select.label":`Zaznacz wyrazy`,"template.select.heading":`Życie w ogrodzie`,"template.select.instruction":`Przeczytaj tekst i odpowiedz na pytanie.`,"template.select.prompt":`Które z nich to zwierzęta?`,"template.select.before":`W ogrodzie`,"template.select.word1":`jeż`,"template.select.middle":`śpi pod`,"template.select.word2":`krzakiem`,"template.select.and":`i`,"template.select.word3":`kos`,"template.select.after":`śpiewa.`,"template.odd.label":`Skreśl niepasujący wyraz`,"template.odd.heading":`Owoce, kolory i zwierzęta`,"template.odd.instruction":`Przeczytaj uważnie każdy wiersz.`,"template.odd.prompt":`Który wyraz w każdym wierszu nie pasuje do pozostałych?`,"template.odd.a1":`jabłko`,"template.odd.a2":`gruszka`,"template.odd.a3":`marchewka`,"template.odd.a4":`śliwka`,"template.odd.b1":`czerwony`,"template.odd.b2":`niebieski`,"template.odd.b3":`zielony`,"template.odd.b4":`okrągły`,"template.odd.c1":`pies`,"template.odd.c2":`stół`,"template.odd.c3":`kot`,"template.odd.c4":`koń`},Ph={"ui.hint.highlight":`Select the right words in the text.`,"ui.hint.strike":`Cross out the right words in the text.`,"ui.solution.highlight":`Words to select:`,"ui.solution.strike":`Words to cross out:`},Fh={"ui.hint.highlight":`Zaznacz w tekście właściwe wyrazy.`,"ui.hint.strike":`Skreśl w tekście właściwe wyrazy.`,"ui.solution.highlight":`Wyrazy do zaznaczenia:`,"ui.solution.strike":`Wyrazy do skreślenia:`},Ih=`astl.mark-words`,Lh=[{namespace:Ih,locale:`en`,messages:{...Ph,...Mh}},{namespace:Ih,locale:`pl`,messages:{...Fh,...Nh}}],Rh=E({markWordsDefinition:()=>Hh}),zh=`astl-mark-word`,Bh=e=>Gl(e,zh),Vh=e=>e.some(e=>e.type===`element`&&(e.tag===`a`||Vh(e.children))),Hh={manifest:jh,messages:Lh,validate(e,t){let n=G(e,`id`)??``,r=Bh(e);for(let e of r){let r={id:n,word:G(e,`id`)??``};q(e).trim()===``&&t.report(`MARK_WORDS_WORD_EMPTY`,r,{child:e}),Vh(e.children)&&t.report(`MARK_WORDS_WORD_LINK`,r,{child:e})}let i=r.filter(e=>Vl(e,`correct`)).length;i===0?t.report(`MARK_WORDS_CORRECT_MISSING`,{id:n}):i===r.length&&t.report(`MARK_WORDS_ALL_CORRECT`,{id:n},{severity:`warning`})},slots:(e,t)=>Bh(e).map(e=>({id:t.opaque(G(e,`id`)??``),kind:`flag`,key:{correct:Vl(e,`correct`)}})),toView:(e,t)=>J(e,jh,t)},Uh={tag:`astl-match`,version:1,display:`block`,graded:!0,attributes:[],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-row`,visibility:`public`,content:`inline`,min:1,max:12,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`column`,type:`string`,visibility:`private`,required:!0}]},{tag:`astl-column`,visibility:`public`,content:`inline`,min:2,max:8,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0}]}],scoring:{default:`per-row`,modes:{"per-row":`proportional`,all:`all-correct`}},variants:{default:`grid`,values:[`grid`,`lines`]},slotKinds:[`choice`],issues:[`MATCH_ROW_EMPTY`,`MATCH_ROW_DUPLICATE`,`MATCH_ROW_AMBIGUOUS`,`MATCH_ROW_COLUMN_UNKNOWN`,`MATCH_COLUMN_EMPTY`,`MATCH_COLUMN_DUPLICATE`,`MATCH_LINK`,`MATCH_PROMPT_EMPTY`],messages:`astl.match`,a11y:{pattern:`grid: a table whose rows each hold a radio group named by the row, every radio named "row: column" | lines: toggle buttons, press an item and then its partner (or choose it with the arrow keys and press Enter), Delete removes a line, Escape cancels; plus one native select per row in a disclosure`,keys:[`Tab`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Space`,`Enter`,`Delete`,`Backspace`,`Escape`]},cssParts:[`match`,`prompt`,`row`,`column`,`option`,`control`,`dot`,`line`,`fallback`,`verdict`,`solution`]},Wh={MATCH_ROW_EMPTY:`Matching task {id}: row {row} is empty.`,MATCH_ROW_DUPLICATE:`Matching task {id}: two rows say “{text}”.`,MATCH_ROW_AMBIGUOUS:`Matching task {id}: two rows say “{text}” but match different columns, so students cannot tell which is which.`,MATCH_ROW_COLUMN_UNKNOWN:`Matching task {id}: the row “{row}” matches “{column}”, but no column has that id.`,MATCH_COLUMN_EMPTY:`Matching task {id}: column {column} is empty.`,MATCH_COLUMN_DUPLICATE:`Matching task {id}: two columns say “{text}”, so students cannot tell them apart.`,MATCH_LINK:`Matching task {id}: “{text}” contains a link. Students press rows and columns, so remove the link.`,MATCH_PROMPT_EMPTY:`Matching task {id} has an empty task text.`,"editor.label":`Matching`,"editor.answers":`Correct column of each row`,"editor.answersHelp":`Several rows may share a column.`,"editor.layout":`Layout`,"editor.value.variant.grid":`Grid`,"editor.value.variant.lines":`Join the lines`,"editor.scoring":`Scoring`,"editor.value.scoring.per-row":`Points for each row`,"editor.value.scoring.all":`All or nothing`,"editor.points":`Points`,"template.matching":`Matching`,"template.matching.heading":`Animal homes`,"template.matching.prompt":`Where does each animal live? Choose one home in each row.`,"template.matching.row1":`Bee`,"template.matching.row2":`Bird`,"template.matching.row3":`Fox`,"template.matching.columnA":`Hive`,"template.matching.columnB":`Nest`,"template.matching.columnC":`Den`,"template.lines":`Join the lines`,"template.lines.heading":`Opposites`,"template.lines.prompt":`Join each word with its opposite.`,"template.lines.row1":`day`,"template.lines.row2":`up`,"template.lines.row3":`full`,"template.lines.columnA":`night`,"template.lines.columnB":`down`,"template.lines.columnC":`empty`},Gh={MATCH_ROW_EMPTY:`Dopasowywanie {id}: wiersz {row} jest pusty.`,MATCH_ROW_DUPLICATE:`Dopasowywanie {id}: dwa wiersze brzmią „{text}”.`,MATCH_ROW_AMBIGUOUS:`Dopasowywanie {id}: dwa wiersze brzmią „{text}”, ale pasują do różnych kolumn, więc uczniowie ich nie odróżnią.`,MATCH_ROW_COLUMN_UNKNOWN:`Dopasowywanie {id}: wiersz „{row}” pasuje do „{column}”, ale żadna kolumna nie ma takiego identyfikatora.`,MATCH_COLUMN_EMPTY:`Dopasowywanie {id}: kolumna {column} jest pusta.`,MATCH_COLUMN_DUPLICATE:`Dopasowywanie {id}: dwie kolumny brzmią „{text}”, więc uczniowie ich nie odróżnią.`,MATCH_LINK:`Dopasowywanie {id}: „{text}” zawiera link. Uczniowie naciskają wiersze i kolumny, więc usuń link.`,MATCH_PROMPT_EMPTY:`Dopasowywanie {id} ma pusty tekst polecenia.`,"editor.label":`Dopasowywanie`,"editor.answers":`Poprawna kolumna każdego wiersza`,"editor.answersHelp":`Kilka wierszy może pasować do tej samej kolumny.`,"editor.layout":`Układ`,"editor.value.variant.grid":`Tabela`,"editor.value.variant.lines":`Łączenie liniami`,"editor.scoring":`Punktacja`,"editor.value.scoring.per-row":`Punkty za każdy wiersz`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.points":`Punkty`,"template.matching":`Dopasowywanie`,"template.matching.heading":`Domy zwierząt`,"template.matching.prompt":`Gdzie mieszka każde zwierzę? Zaznacz jeden dom w każdym wierszu.`,"template.matching.row1":`Pszczoła`,"template.matching.row2":`Ptak`,"template.matching.row3":`Lis`,"template.matching.columnA":`Ul`,"template.matching.columnB":`Gniazdo`,"template.matching.columnC":`Nora`,"template.lines":`Łączenie w pary`,"template.lines.heading":`Przeciwieństwa`,"template.lines.prompt":`Połącz każde słowo z jego przeciwieństwem.`,"template.lines.row1":`dzień`,"template.lines.row2":`góra`,"template.lines.row3":`pełny`,"template.lines.columnA":`noc`,"template.lines.columnB":`dół`,"template.lines.columnC":`pusty`},Kh={"ui.hint.grid":`Choose one answer in each row.`,"ui.hint.lines":`Join each item with its partner.`,"ui.option":`{row}: {column}`,"ui.solution":`Correct answer:`,"ui.instructions":`Press an item, then its partner. Or choose the partner with the arrow keys and press Enter. Delete removes a line, Escape cancels.`,"ui.joined":`joined to {names}`,"ui.notJoined":`not joined`,"ui.fallback":`Use drop-down lists`,"ui.choose":`Choose`,"ui.announce.pick":`Picked “{item}”. Press its partner, or choose it with the arrow keys and press Enter.`,"ui.announce.target":`“{item}”`,"ui.announce.none":`No partner`,"ui.announce.join":`Joined “{row}” with “{column}”, {joined} of {total}`,"ui.announce.unjoin":`“{row}” is no longer joined, {joined} of {total}`,"ui.announce.cancel":`“{item}” stays as it was.`},qh={"ui.hint.grid":`Zaznacz jedną odpowiedź w każdym wierszu.`,"ui.hint.lines":`Połącz każdy element z jego parą.`,"ui.option":`{row}: {column}`,"ui.solution":`Poprawna odpowiedź:`,"ui.instructions":`Naciśnij element, a potem jego parę. Możesz też wybrać parę strzałkami i nacisnąć Enter. Delete usuwa linię, Escape anuluje.`,"ui.joined":`połączono z: {names}`,"ui.notJoined":`bez połączenia`,"ui.fallback":`Użyj list rozwijanych`,"ui.choose":`Wybierz`,"ui.announce.pick":`Wybrano „{item}”. Naciśnij jego parę albo wybierz ją strzałkami i naciśnij Enter.`,"ui.announce.target":`„{item}”`,"ui.announce.none":`Bez pary`,"ui.announce.join":`Połączono „{row}” z „{column}”, {joined} z {total}`,"ui.announce.unjoin":`„{row}” nie ma już pary, {joined} z {total}`,"ui.announce.cancel":`„{item}” zostaje bez zmian.`},Jh=`astl.match`,Yh=[{namespace:Jh,locale:`en`,messages:{...Kh,...Wh}},{namespace:Jh,locale:`pl`,messages:{...qh,...Gh}}],Xh=E({matchDefinition:()=>og}),Zh=`rows`,Qh=e=>G(e,`id`)??``,$h=e=>G(e,`column`)??``,eg=e=>q(e).replace(/\s+/gu,` `).trim(),tg=e=>e.children.some(e=>O(e)&&(e.tag===`a`||tg(e)));function ng(e,t){return t.permute(e,{salt:Zh,avoidOriginal:!0})}function rg(e,t){let n=G(e,`id`)??``,r=e=>al(e,t.profile,t.lang),i=K(e,`astl-row`),a=K(e,`astl-column`);for(let e of[...i,...a])tg(e)&&t.report(`MATCH_LINK`,{id:n,text:eg(e)||Qh(e)},{child:e});let o=new Set;for(let e of a){let i=eg(e);i===``?t.report(`MATCH_COLUMN_EMPTY`,{id:n,column:Qh(e)},{child:e}):(o.has(r(i))&&t.report(`MATCH_COLUMN_DUPLICATE`,{id:n,text:i},{child:e}),o.add(r(i)))}let s=new Set(a.map(Qh)),c=new Map;for(let e of i){let i=eg(e),a=$h(e);if(s.has(a)||t.report(`MATCH_ROW_COLUMN_UNKNOWN`,{id:n,row:i||Qh(e),column:a},{child:e}),i===``){t.report(`MATCH_ROW_EMPTY`,{id:n,row:Qh(e)},{child:e});continue}let o=c.get(r(i));o===void 0?c.set(r(i),a):o===a?t.report(`MATCH_ROW_DUPLICATE`,{id:n,text:i},{severity:`warning`,child:e}):t.report(`MATCH_ROW_AMBIGUOUS`,{id:n,text:i},{child:e})}for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`MATCH_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function ig(e,t){return ng(K(e,`astl-row`),t).map(e=>({id:t.opaque(Qh(e)),kind:`choice`,key:{correct:t.opaque($h(e))}}))}function ag(e,t){let n=J(e,Uh,t),r=e=>n.children.filter(t=>O(t,e));return{...n,children:[...r(`astl-prompt`),...ng(r(`astl-row`),t),...r(`astl-column`)]}}var og={manifest:Uh,messages:Yh,validate:rg,slots:ig,toView:ag},sg={tag:`astl-memory`,version:1,display:`block`,graded:!0,attributes:[],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-card-a`,visibility:`public`,content:`inline`,min:2,max:15,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0}]},{tag:`astl-card-b`,visibility:`public`,content:`inline`,min:2,max:15,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`pair`,type:`string`,visibility:`private`,required:!0}]}],scoring:{default:`per-pair`,modes:{"per-pair":`proportional`,all:`all-correct`}},variants:null,slotKinds:[`choice`],issues:[`MEMORY_CARD_EMPTY`,`MEMORY_CARD_DUPLICATE`,`MEMORY_CARD_LINK`,`MEMORY_PAIR_UNKNOWN`,`MEMORY_PAIR_TAKEN`,`MEMORY_PAIR_MISSING`,`MEMORY_PROMPT_EMPTY`],messages:`astl.memory`,a11y:{pattern:`toggle buttons in a grid with one tab stop: the arrow keys move between the cards (Home and End: the ends of the row, Ctrl+Home and Ctrl+End: the first and the last card, PageUp and PageDown: a few rows), Space or Enter turns a card; with one card of each set face up, "Confirm" pairs them and "Turn back" turns them back; pressing a paired card undoes the pair`,keys:[`Tab`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`PageUp`,`PageDown`,`Space`,`Enter`]},cssParts:[`memory`,`prompt`,`cards`,`card`,`back`,`face`,`number`,`actions`,`verdict`,`solution`]},cg={MEMORY_CARD_EMPTY:`Memory game {id}: card {card} is empty. Give it text, or a picture with alt text.`,MEMORY_CARD_DUPLICATE:`Memory game {id}: two cards of the same set say “{text}”, so students cannot tell them apart.`,MEMORY_CARD_LINK:`Memory game {id}: the card “{card}” contains a link. Cards are buttons, so remove the link.`,MEMORY_PAIR_UNKNOWN:`Memory game {id}: the card “{card}” belongs with “{pair}”, but no card of set A has that id.`,MEMORY_PAIR_TAKEN:`Memory game {id}: two cards of set B belong with “{card}”. Each pair has one card in each set.`,MEMORY_PAIR_MISSING:`Memory game {id}: no card of set B belongs with “{card}”.`,MEMORY_PROMPT_EMPTY:`Memory game {id} has an empty task text.`,"editor.label":`Memory`,"editor.pairs":`Pairs`,"editor.pairsHelp":`For each card of set B, choose the card of set A it belongs with.`,"editor.scoring":`Scoring`,"editor.value.scoring.per-pair":`Points for each pair`,"editor.value.scoring.all":`All or nothing`,"editor.points":`Points`,"template.memory":`Memory`,"template.memory.heading":`Animals and their young`,"template.memory.prompt":`Find each animal and its young.`,"template.memory.a1":`Cat`,"template.memory.b1":`Kitten`,"template.memory.a2":`Dog`,"template.memory.b2":`Puppy`,"template.memory.a3":`Cow`,"template.memory.b3":`Calf`},lg={MEMORY_CARD_EMPTY:`Gra memory {id}: karta {card} jest pusta. Dodaj tekst albo obrazek z tekstem alternatywnym.`,MEMORY_CARD_DUPLICATE:`Gra memory {id}: dwie karty z tego samego zestawu brzmią „{text}”, więc uczniowie ich nie odróżnią.`,MEMORY_CARD_LINK:`Gra memory {id}: karta „{card}” zawiera link. Karty są przyciskami, więc usuń link.`,MEMORY_PAIR_UNKNOWN:`Gra memory {id}: karta „{card}” pasuje do „{pair}”, ale żadna karta z zestawu A nie ma takiego identyfikatora.`,MEMORY_PAIR_TAKEN:`Gra memory {id}: dwie karty z zestawu B pasują do „{card}”. Każda para ma jedną kartę w każdym zestawie.`,MEMORY_PAIR_MISSING:`Gra memory {id}: żadna karta z zestawu B nie pasuje do „{card}”.`,MEMORY_PROMPT_EMPTY:`Gra memory {id} ma pusty tekst polecenia.`,"editor.label":`Memory`,"editor.pairs":`Pary`,"editor.pairsHelp":`Dla każdej karty z zestawu B wybierz kartę z zestawu A, do której pasuje.`,"editor.scoring":`Punktacja`,"editor.value.scoring.per-pair":`Punkty za każdą parę`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.points":`Punkty`,"template.memory":`Memory`,"template.memory.heading":`Zwierzęta i ich młode`,"template.memory.prompt":`Znajdź każde zwierzę i jego młode.`,"template.memory.a1":`Kot`,"template.memory.b1":`Kocię`,"template.memory.a2":`Pies`,"template.memory.b2":`Szczenię`,"template.memory.a3":`Krowa`,"template.memory.b3":`Cielę`},ug={"ui.hint":`Turn one card from set A and one from set B. If they belong together, confirm the pair.`,"ui.set.a":`A`,"ui.set.b":`B`,"ui.card":`Card {number}, set {set}`,"ui.cardUp":`Card {number}, set {set}, {state}:`,"ui.paired":`pair {number}`,"ui.notPaired":`not paired`,"ui.confirm":`Confirm`,"ui.turnBack":`Turn back`,"ui.solution":`Correct pair:`,"ui.announce.turn":`{card}: {label}`,"ui.announce.decide":`{card}: {label}. Do the two cards belong together? Confirm the pair, or turn the cards back.`,"ui.announce.down":`{card} is face down again.`,"ui.announce.back":`Both cards are face down again.`,"ui.announce.pair":`Pair {number}: “{a}” and “{b}”. Pairs: {paired} of {total}.`,"ui.announce.unpair":`Pair {number} undone: “{a}” and “{b}” are face down again. Pairs: {paired} of {total}.`},dg={"ui.hint":`Odkryj jedną kartę z zestawu A i jedną z zestawu B. Jeśli pasują do siebie, potwierdź parę.`,"ui.set.a":`A`,"ui.set.b":`B`,"ui.card":`Karta {number}, zestaw {set}`,"ui.cardUp":`Karta {number}, zestaw {set}, {state}:`,"ui.paired":`para {number}`,"ui.notPaired":`bez pary`,"ui.confirm":`Potwierdź`,"ui.turnBack":`Zakryj`,"ui.solution":`Poprawna para:`,"ui.announce.turn":`{card}: {label}`,"ui.announce.decide":`{card}: {label}. Czy te dwie karty pasują do siebie? Potwierdź parę albo zakryj karty.`,"ui.announce.down":`{card} jest znowu zakryta.`,"ui.announce.back":`Obie karty są znowu zakryte.`,"ui.announce.pair":`Para {number}: „{a}” i „{b}”. Pary: {paired} z {total}.`,"ui.announce.unpair":`Para {number} rozdzielona: „{a}” i „{b}” są znowu zakryte. Pary: {paired} z {total}.`},fg=`astl.memory`,pg=[{namespace:fg,locale:`en`,messages:{...ug,...cg}},{namespace:fg,locale:`pl`,messages:{...dg,...lg}}],mg=E({memoryDefinition:()=>Eg}),hg=`cards`,gg=`astl-card-a`,_g=`astl-card-b`,vg=e=>G(e,`id`)??``,yg=e=>G(e,`pair`)??``,bg=e=>O(e,gg)||O(e,_g),xg=e=>e.children.some(e=>O(e)&&(e.tag===`a`||xg(e)));function Sg(e,t){return t.permute(e,{salt:hg,avoidOriginal:!0})}function Cg(e,t){let n=G(e,`id`)??``,r=e=>al(e,t.profile,t.lang),i=e=>Kl(e)||vg(e),a=new Map([[gg,new Set],[_g,new Set]]);for(let o of e.children.filter(bg)){let e=Kl(o);if(xg(o)&&t.report(`MEMORY_CARD_LINK`,{id:n,card:i(o)},{child:o}),e===``){t.report(`MEMORY_CARD_EMPTY`,{id:n,card:vg(o)},{child:o});continue}let s=a.get(o.tag);s.has(r(e))&&t.report(`MEMORY_CARD_DUPLICATE`,{id:n,text:e},{child:o}),s.add(r(e))}let o=new Map(K(e,gg).map(e=>[vg(e),e])),s=new Set;for(let r of K(e,_g)){let e=yg(r),a=o.get(e);a===void 0?t.report(`MEMORY_PAIR_UNKNOWN`,{id:n,card:i(r),pair:e},{child:r}):s.has(e)&&t.report(`MEMORY_PAIR_TAKEN`,{id:n,card:i(a)},{child:r}),s.add(e)}for(let[e,r]of o)s.has(e)||t.report(`MEMORY_PAIR_MISSING`,{id:n,card:i(r)},{child:r});for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`MEMORY_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function wg(e,t){let n=new Map(K(e,_g).map(e=>[yg(e),vg(e)]));return Sg(e.children.filter(bg),t).filter(e=>e.tag===gg).map(e=>({id:t.opaque(vg(e)),kind:`choice`,key:{correct:t.opaque(n.get(vg(e)))}}))}function Tg(e,t){let n=J(e,sg,t);return{...n,children:[...n.children.filter(e=>O(e,`astl-prompt`)),...Sg(n.children.filter(bg),t)]}}var Eg={manifest:sg,messages:pg,validate:Cg,slots:wg,toView:Tg},Dg={tag:`astl-order`,version:1,display:`block`,graded:!0,attributes:[],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-item`,visibility:`public`,content:`inline`,min:3,max:20,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0}]}],scoring:{default:`all`,modes:{all:`all-correct`,"per-position":`proportional`}},variants:{default:`vertical`,values:[`vertical`,`horizontal`]},slotKinds:[`number`],issues:[`ORDER_ITEM_EMPTY`,`ORDER_ITEM_DUPLICATE`,`ORDER_ITEM_LINK`],messages:`astl.order`,a11y:{pattern:`list of buttons with a roving tab stop; pick up, move and drop (keyboard, tap tap or drag)`,keys:[`Tab`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`Space`,`Enter`,`Escape`]},cssParts:[`order`,`prompt`,`list`,`item`,`verdict`,`solution`]},Og={ORDER_ITEM_EMPTY:`Ordering task {id}: item {item} is empty.`,ORDER_ITEM_DUPLICATE:`Ordering task {id}: two items read “{text}”, so students cannot tell which one goes where. Reword one of them or join them into one item.`,ORDER_ITEM_LINK:`Ordering task {id}: item {item} contains a link. Students tap items to move them, so the link would open instead. Remove the link.`,"editor.label":`Put in order`,"editor.scoring":`Scoring`,"editor.scoringHelp":`The correct order is the order in which you write the items; students always see them shuffled. Points for each item in its place give partial points.`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-position":`Points for each item in its place`,"editor.variant":`Layout`,"editor.variantHelp":`A row suits the words of a sentence, a list suits steps and dates.`,"editor.value.variant.vertical":`List`,"editor.value.variant.horizontal":`Row`,"editor.points":`Points`,"template.prompt":`Put the steps in the right order.`,"template.item1":`First step`,"template.item2":`Second step`,"template.item3":`Third step`,"template.cycle.label":`Ordering`,"template.cycle.heading":`From egg to butterfly`,"template.cycle.instruction":`Put the stages in the order they happen.`,"template.cycle.prompt":`The life of a butterfly`,"template.cycle.item1":`An egg on a leaf`,"template.cycle.item2":`A caterpillar`,"template.cycle.item3":`A chrysalis`,"template.cycle.item4":`A butterfly`},kg={ORDER_ITEM_EMPTY:`Zadanie na kolejność {id}: element {item} jest pusty.`,ORDER_ITEM_DUPLICATE:`Zadanie na kolejność {id}: dwa elementy brzmią „{text}”, więc uczeń nie odróżni, który gdzie pasuje. Zmień treść jednego z nich albo połącz je w jeden element.`,ORDER_ITEM_LINK:`Zadanie na kolejność {id}: element {item} zawiera link. Uczniowie przesuwają elementy, dotykając ich, więc zamiast tego otworzyłby się link. Usuń link.`,"editor.label":`Ułóż w kolejności`,"editor.scoring":`Punktacja`,"editor.scoringHelp":`Poprawna kolejność to kolejność, w jakiej wpisujesz elementy; uczniowie zawsze widzą je pomieszane. Punkty za każdy element na swoim miejscu dają punkty częściowe.`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-position":`Punkty za każdy element na swoim miejscu`,"editor.variant":`Układ`,"editor.variantHelp":`Wiersz pasuje do słów zdania, lista do kroków i dat.`,"editor.value.variant.vertical":`Lista`,"editor.value.variant.horizontal":`Wiersz`,"editor.points":`Punkty`,"template.prompt":`Ułóż kroki we właściwej kolejności.`,"template.item1":`Pierwszy krok`,"template.item2":`Drugi krok`,"template.item3":`Trzeci krok`,"template.cycle.label":`Ułóż po kolei`,"template.cycle.heading":`Od jaja do motyla`,"template.cycle.instruction":`Ułóż etapy w kolejności, w jakiej następują.`,"template.cycle.prompt":`Życie motyla`,"template.cycle.item1":`Jajo na liściu`,"template.cycle.item2":`Gąsienica`,"template.cycle.item3":`Poczwarka`,"template.cycle.item4":`Motyl`},Ag={"ui.hint":`Put the {count, plural, one {# item} other {# items}} in the right order.`,"ui.moving":`Now choose its new place.`,"ui.instructions":`Space or Enter picks the item up. Then the arrow keys move it, Space or Enter puts it down and Escape cancels.`,"ui.position":`Position {position} of {count}`,"ui.pickedUp":`Picked up “{item}”, position {position} of {count}.`,"ui.moved":`Moved “{item}” to position {position} of {count}.`,"ui.dropped":`Put “{item}” down at position {position} of {count}.`,"ui.cancelled":`Move cancelled. “{item}” is back at position {position} of {count}.`,"ui.solution":`Correct order`},jg={"ui.hint":`Ułóż {count, plural, one {# element} few {# elementy} many {# elementów} other {# elementu}} we właściwej kolejności.`,"ui.moving":`Teraz wybierz nowe miejsce.`,"ui.instructions":`Spacja lub Enter podnosi element. Potem strzałki go przesuwają, Spacja lub Enter go odkłada, a Escape anuluje.`,"ui.position":`Pozycja {position} z {count}`,"ui.pickedUp":`Podniesiono „{item}”, pozycja {position} z {count}.`,"ui.moved":`Przeniesiono „{item}” na pozycję {position} z {count}.`,"ui.dropped":`Odłożono „{item}” na pozycji {position} z {count}.`,"ui.cancelled":`Anulowano przenoszenie. „{item}” wraca na pozycję {position} z {count}.`,"ui.solution":`Poprawna kolejność`},Mg=`astl.order`,Ng=[{namespace:Mg,locale:`en`,messages:{...Ag,...Og}},{namespace:Mg,locale:`pl`,messages:{...jg,...kg}}],Pg=E({orderDefinition:()=>Ug}),Fg=`items`;function Ig(e){return G(e,`id`)??``}function Lg(e){return q(e).replace(/\s+/gu,` `).trim()}function Rg(e){return e.some(e=>O(e)&&(e.tag===`a`&&G(e,`href`)!==null||Rg(e.children)))}function zg(e,t){let n=G(e,`id`)??``,r=new Set;for(let i of K(e,`astl-item`)){let e=Lg(i);if(e===``){t.report(`ORDER_ITEM_EMPTY`,{id:n,item:Ig(i)},{child:i});continue}Rg(i.children)&&t.report(`ORDER_ITEM_LINK`,{id:n,item:Ig(i)},{child:i});let a=al(e,t.profile,t.lang);r.has(a)&&t.report(`ORDER_ITEM_DUPLICATE`,{id:n,text:e},{child:i}),r.add(a)}}function Bg(e,t){return t.permute(e,{avoidOriginal:!0,salt:Fg})}function Vg(e,t){let n=K(e,`astl-item`);return Bg(n,t).map(e=>({id:t.opaque(Ig(e)),kind:`number`,key:{values:[n.indexOf(e)+1],tolerance:0,lang:t.lang}}))}function Hg(e,t){let n=J(e,Dg,t),r=e=>O(e,`astl-item`),i=Bg(n.children.filter(r),t),a=0;return{...n,children:n.children.map(e=>r(e)?i[a++]??e:e)}}var Ug={manifest:Dg,messages:Ng,validate:zg,slots:Vg,toView:Hg},Wg={tag:`astl-select`,version:1,display:`inline`,graded:!0,attributes:[{name:`shuffle`,type:`boolean`,default:!1,visibility:`public`},{name:`native`,type:`boolean`,default:!1,visibility:`public`}],children:[{tag:`astl-option`,visibility:`public`,content:`text`,min:2,max:50,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`correct`,type:`boolean`,default:!1,visibility:`private`}]}],scoring:{default:`all`,modes:{all:`all-correct`}},variants:{default:`dropdown`,values:[`dropdown`,`search`,`buttons`]},slotKinds:[`choice`],issues:[`SELECT_CORRECT_MISSING`,`SELECT_MANY_CORRECT`,`SELECT_OPTION_EMPTY`,`SELECT_OPTION_DUPLICATE`],messages:`astl.select`,a11y:{pattern:`select-only combobox with a listbox popup (dropdown), native select (dropdown with native) | combobox with a listbox popup and list autocomplete (search) | radio group of native radios with one tab stop (buttons)`,keys:[`Tab`,`ArrowDown`,`ArrowUp`,`ArrowLeft`,`ArrowRight`,`Alt+ArrowDown`,`Alt+ArrowUp`,`Home`,`End`,`PageUp`,`PageDown`,`Space`,`Enter`,`Escape`]},cssParts:[`select`,`control`,`listbox`,`option`,`option-active`,`option-picked`,`separator`,`verdict`,`solution`]},Gg={SELECT_CORRECT_MISSING:`Choice {id} has no correct answer.`,SELECT_MANY_CORRECT:`Choice {id} takes one answer, but {count} options are marked correct. Mark one.`,SELECT_OPTION_EMPTY:`Choice {id}: option {option} is empty.`,SELECT_OPTION_DUPLICATE:`Choice {id}: two options say “{text}”, so students cannot tell them apart.`,"editor.label":`Choice in the text`,"editor.correctOption":`Correct answer`,"editor.correctOptionHelp":`Mark exactly one option.`,"editor.shuffle":`Shuffle the options`,"editor.points":`Points`,"editor.variant":`Variant`,"editor.native":`System list`,"editor.nativeHelp":`The browser's own drop-down list instead of the list in the exercise's style.`,"editor.value.variant.dropdown":`Drop-down list`,"editor.value.variant.search":`List with search`,"editor.value.variant.buttons":`Buttons in the text`,"template.option1":`correct answer`,"template.option2":`wrong answer`,"template.option3":`another wrong answer`,"template.list.label":`Choose from a list`,"template.list.heading":`The Moon`,"template.list.instruction":`Choose the word that completes the sentence.`,"template.list.start":`The Moon goes around`,"template.list.option1":`the Sun`,"template.list.option2":`the Earth`,"template.list.option3":`Mars`,"template.list.end":`.`,"template.click.label":`Click the right word`,"template.click.heading":`Cats and fish`,"template.click.instruction":`Click the word that fits each sentence.`,"template.click.start1":`The cat sat on the`,"template.click.option1a":`hat`,"template.click.option1b":`mat`,"template.click.option1c":`map`,"template.click.start2":`Fish live in`,"template.click.option2a":`trees`,"template.click.option2b":`water`,"template.click.end":`.`},Kg={SELECT_CORRECT_MISSING:`Wybór {id} nie ma poprawnej odpowiedzi.`,SELECT_MANY_CORRECT:`Wybór {id} przyjmuje jedną odpowiedź, a poprawnych jest {count}. Zaznacz jedną.`,SELECT_OPTION_EMPTY:`Wybór {id}: odpowiedź {option} jest pusta.`,SELECT_OPTION_DUPLICATE:`Wybór {id}: dwie odpowiedzi brzmią „{text}”, więc uczeń ich nie odróżni.`,"editor.label":`Wybór w tekście`,"editor.correctOption":`Poprawna odpowiedź`,"editor.correctOptionHelp":`Zaznacz dokładnie jedną odpowiedź.`,"editor.shuffle":`Mieszaj kolejność odpowiedzi`,"editor.points":`Punkty`,"editor.variant":`Wariant`,"editor.native":`Lista systemowa`,"editor.nativeHelp":`Lista rozwijana przeglądarki zamiast listy w stylu ćwiczenia.`,"editor.value.variant.dropdown":`Lista rozwijana`,"editor.value.variant.search":`Lista z wyszukiwaniem`,"editor.value.variant.buttons":`Przyciski w tekście`,"template.option1":`poprawna odpowiedź`,"template.option2":`błędna odpowiedź`,"template.option3":`inna błędna odpowiedź`,"template.list.label":`Wybierz z listy`,"template.list.heading":`Księżyc`,"template.list.instruction":`Wybierz słowo, które pasuje do zdania.`,"template.list.start":`Księżyc krąży wokół`,"template.list.option1":`Słońca`,"template.list.option2":`Ziemi`,"template.list.option3":`Marsa`,"template.list.end":`.`,"template.click.label":`Kliknij właściwe słowo`,"template.click.heading":`Koty i ryby`,"template.click.instruction":`Kliknij słowo, które pasuje do zdania.`,"template.click.start1":`Kot siedzi na`,"template.click.option1a":`czapce`,"template.click.option1b":`macie`,"template.click.option1c":`mapie`,"template.click.start2":`Ryby żyją w`,"template.click.option2a":`drzewach`,"template.click.option2b":`wodzie`,"template.click.end":`.`},qg={"ui.label":`Choice {n}`,"ui.labelPlain":`Choice`,"ui.choose":`Choose…`,"ui.solution":`Correct answer: {answer}`,"ui.results":`{count, plural, =0 {No matching options} one {# matching option} other {# matching options}}`},Jg={"ui.label":`Wybór {n}`,"ui.labelPlain":`Wybór`,"ui.choose":`Wybierz…`,"ui.solution":`Poprawna odpowiedź: {answer}`,"ui.results":`{count, plural, =0 {Brak pasujących odpowiedzi} one {# pasująca odpowiedź} few {# pasujące odpowiedzi} many {# pasujących odpowiedzi} other {# pasującej odpowiedzi}}`},Yg=`astl.select`,Xg=[{namespace:Yg,locale:`en`,messages:{...qg,...Gg}},{namespace:Yg,locale:`pl`,messages:{...Jg,...Kg}}],Zg=E({selectDefinition:()=>a_}),Qg=`options`;function $g(e){return G(e,`id`)??``}function e_(e){return Vl(e,`correct`)}function t_(e){return q(e).replace(/\s+/gu,` `).trim()}function n_(e,t){let n=G(e,`id`)??``,r=K(e,`astl-option`),i=r.filter(e_).length;i===0?t.report(`SELECT_CORRECT_MISSING`,{id:n}):i>1&&t.report(`SELECT_MANY_CORRECT`,{id:n,count:i});let a=new Set;for(let e of r){let r=t_(e);if(r===``){t.report(`SELECT_OPTION_EMPTY`,{id:n,option:$g(e)},{child:e});continue}let i=al(r,t.profile,t.lang);a.has(i)&&t.report(`SELECT_OPTION_DUPLICATE`,{id:n,text:r},{child:e}),a.add(i)}}function r_(e,t){let n=K(e,`astl-option`).find(e_);if(n===void 0)throw Error(`astl-select: slots() called without a correct option`);return[{id:t.opaque(),kind:`choice`,key:{correct:t.opaque($g(n))}}]}function i_(e,t){let n=J(e,Wg,t);if(!Vl(e,`shuffle`))return n;let r=e=>O(e,`astl-option`),i=t.permute(n.children.filter(r),{salt:Qg}),a=0;return{...n,children:n.children.map(e=>r(e)?i[a++]??e:e)}}var a_={manifest:Wg,messages:Xg,validate:n_,slots:r_,toView:i_},o_={tag:`astl-true-false`,version:1,display:`block`,graded:!0,attributes:[{name:`true-label`,type:`string`,visibility:`public`},{name:`false-label`,type:`string`,visibility:`public`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-statement`,visibility:`public`,content:`inline`,min:1,max:12,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`answer`,type:`enum`,values:[`true`,`false`],visibility:`private`,required:!0}]}],scoring:{default:`all`,modes:{all:`all-correct`,"per-statement":`proportional`}},variants:null,slotKinds:[`choice`],issues:[`TRUE_FALSE_STATEMENT_EMPTY`,`TRUE_FALSE_STATEMENT_DUPLICATE`,`TRUE_FALSE_LABEL_ALONE`,`TRUE_FALSE_LABEL_EMPTY`,`TRUE_FALSE_LABEL_TOO_LONG`,`TRUE_FALSE_LABEL_SAME`],messages:`astl.true-false`,a11y:{pattern:`one radio group per statement, named by its number and the statement`,keys:[`Tab`,`ArrowDown`,`ArrowUp`,`ArrowRight`,`ArrowLeft`,`Space`]},cssParts:[`true-false`,`prompt`,`statement`,`option`,`control`,`verdict`,`solution`]},s_={TRUE_FALSE_STATEMENT_EMPTY:`True or false {id}: statement {statement} is empty.`,TRUE_FALSE_STATEMENT_DUPLICATE:`True or false {id}: two statements say “{text}”.`,TRUE_FALSE_LABEL_ALONE:`True or false {id}: only one button has its own name. Name both buttons, or neither.`,TRUE_FALSE_LABEL_EMPTY:`True or false {id}: a button name is empty.`,TRUE_FALSE_LABEL_TOO_LONG:`True or false {id}: a button name is longer than {max, plural, one {# character} other {# characters}}. Shorten it.`,TRUE_FALSE_LABEL_SAME:`True or false {id}: both buttons are called “{text}”, so students cannot tell them apart.`,"editor.label":`True or false`,"editor.answers":`Correct answers`,"editor.trueLabel":`Name of the “true” button`,"editor.falseLabel":`Name of the “false” button`,"editor.labelsHelp":`For example Yes and No. Leave both empty for True and False.`,"editor.value.answer.true":`True`,"editor.value.answer.false":`False`,"editor.scoring":`Scoring`,"editor.value.scoring.all":`All or nothing`,"editor.value.scoring.per-statement":`Points for each statement`,"editor.points":`Points`,"template.prompt":`Type the instruction`,"template.statement1":`Type a true statement`,"template.statement2":`Type a false statement`,"template.tf.label":`True or false`,"template.tf.heading":`Nature around us`,"template.tf.instruction":`Decide whether each sentence is true.`,"template.tf.statement1":`The Sun is a star.`,"template.tf.statement2":`Whales are fish.`,"template.tf.statement3":`Ice is frozen water.`},c_={TRUE_FALSE_STATEMENT_EMPTY:`Prawda czy fałsz {id}: zdanie {statement} jest puste.`,TRUE_FALSE_STATEMENT_DUPLICATE:`Prawda czy fałsz {id}: dwa zdania brzmią „{text}”.`,TRUE_FALSE_LABEL_ALONE:`Prawda czy fałsz {id}: tylko jeden przycisk ma własną nazwę. Nazwij oba przyciski albo żaden.`,TRUE_FALSE_LABEL_EMPTY:`Prawda czy fałsz {id}: nazwa przycisku jest pusta.`,TRUE_FALSE_LABEL_TOO_LONG:`Prawda czy fałsz {id}: nazwa przycisku ma więcej niż {max, plural, one {# znak} few {# znaki} many {# znaków} other {# znaku}}. Skróć ją.`,TRUE_FALSE_LABEL_SAME:`Prawda czy fałsz {id}: oba przyciski nazywają się „{text}”, więc uczeń ich nie odróżni.`,"editor.label":`Prawda czy fałsz`,"editor.answers":`Poprawne odpowiedzi`,"editor.trueLabel":`Nazwa przycisku „prawda”`,"editor.falseLabel":`Nazwa przycisku „fałsz”`,"editor.labelsHelp":`Na przykład Tak i Nie. Zostaw oba puste, a przyciski będą brzmieć Prawda i Fałsz.`,"editor.value.answer.true":`Prawda`,"editor.value.answer.false":`Fałsz`,"editor.scoring":`Punktacja`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.value.scoring.per-statement":`Punkty za każde zdanie`,"editor.points":`Punkty`,"template.prompt":`Wpisz polecenie`,"template.statement1":`Wpisz prawdziwe zdanie`,"template.statement2":`Wpisz fałszywe zdanie`,"template.tf.label":`Prawda czy fałsz`,"template.tf.heading":`Przyroda wokół nas`,"template.tf.instruction":`Zdecyduj, czy każde zdanie jest prawdziwe.`,"template.tf.statement1":`Słońce jest gwiazdą.`,"template.tf.statement2":`Wieloryby są rybami.`,"template.tf.statement3":`Lód to zamarznięta woda.`},l_={"ui.hint":`{count, plural, one {Is the statement true or false?} other {Decide for each statement: true or false.}}`,"ui.hintNamed":`{count, plural, one {Choose “{yes}” or “{no}”.} other {For each statement, choose “{yes}” or “{no}”.}}`,"ui.true":`True`,"ui.false":`False`,"ui.solution":`Correct answer:`},u_={"ui.hint":`{count, plural, one {Oceń zdanie: prawda czy fałsz.} few {Oceń każde zdanie: prawda czy fałsz.} many {Oceń każde zdanie: prawda czy fałsz.} other {Oceń każde zdanie: prawda czy fałsz.}}`,"ui.hintNamed":`{count, plural, one {Wybierz „{yes}” albo „{no}”.} few {Przy każdym zdaniu wybierz „{yes}” albo „{no}”.} many {Przy każdym zdaniu wybierz „{yes}” albo „{no}”.} other {Przy każdym zdaniu wybierz „{yes}” albo „{no}”.}}`,"ui.true":`Prawda`,"ui.false":`Fałsz`,"ui.solution":`Poprawna odpowiedź:`},d_=`astl.true-false`,f_=[{namespace:d_,locale:`en`,messages:{...l_,...s_}},{namespace:d_,locale:`pl`,messages:{...u_,...c_}}],p_=E({trueFalseDefinition:()=>y_}),m_=40;function h_(e){return G(e,`id`)??``}function g_(e,t,n){let r=[G(e,`true-label`),G(e,`false-label`)].filter(e=>e!==null);r.length===1&&t.report(`TRUE_FALSE_LABEL_ALONE`,{id:n});let i=r.map(e=>e.replace(/\s+/gu,` `).trim());for(let e of i)e===``?t.report(`TRUE_FALSE_LABEL_EMPTY`,{id:n}):[...e].length>m_&&t.report(`TRUE_FALSE_LABEL_TOO_LONG`,{id:n,max:m_});let[a,o]=i;a&&o&&al(a,t.profile,t.lang)===al(o,t.profile,t.lang)&&t.report(`TRUE_FALSE_LABEL_SAME`,{id:n,text:a})}function __(e,t){let n=G(e,`id`)??``;g_(e,t,n);let r=new Set;for(let i of K(e,`astl-statement`)){let e=q(i).replace(/\s+/gu,` `).trim();if(e===``){t.report(`TRUE_FALSE_STATEMENT_EMPTY`,{id:n,statement:h_(i)},{child:i});continue}let a=al(e,t.profile,t.lang);r.has(a)&&t.report(`TRUE_FALSE_STATEMENT_DUPLICATE`,{id:n,text:e},{severity:`warning`,child:i}),r.add(a)}}function v_(e,t){return K(e,`astl-statement`).map(e=>{let n=G(e,`answer`);if(n!==`true`&&n!==`false`)throw Error(`astl-true-false: slots() called with a statement without a valid answer`);return{id:t.opaque(h_(e)),kind:`choice`,key:{correct:n}}})}var y_={manifest:o_,messages:f_,validate:__,slots:v_,toView:(e,t)=>J(e,o_,t)},b_={tag:`astl-video`,version:1,display:`block`,graded:!1,attributes:[{name:`label`,type:`string`,visibility:`public`,required:!0},{name:`src`,type:`url`,visibility:`public`},{name:`poster`,type:`url`,visibility:`public`},{name:`captions`,type:`url`,visibility:`public`},{name:`captions-lang`,type:`string`,visibility:`public`,default:`en`},{name:`youtube`,type:`string`,visibility:`public`},{name:`vimeo`,type:`string`,visibility:`public`}],children:[],scoring:null,variants:null,slotKinds:[],issues:[`VIDEO_LABEL_MISSING`,`VIDEO_SOURCE_MISSING`,`VIDEO_SOURCE_BOTH`,`VIDEO_FILE_TYPE`,`VIDEO_LINK_INVALID`,`VIDEO_CAPTIONS_LANG_INVALID`,`VIDEO_CAPTIONS_MISSING`],messages:`astl.video`,a11y:{pattern:`a file: the browser's video player, labelled by the title, captions on by default; YouTube or Vimeo: a button named by the title and described as loading the provider's player, which it replaces with a titled frame that takes the focus`,keys:[`Tab`,`Enter`,`Space`]},cssParts:[`video`,`title`,`player`,`play`]},x_={VIDEO_LABEL_MISSING:`Video {id} has no title. Give it one: it names the video for students who use a screen reader.`,VIDEO_SOURCE_MISSING:`Video {id} has no video. Paste a YouTube or Vimeo link, or give the address of an mp4 or webm file.`,VIDEO_SOURCE_BOTH:`Video {id}: {first, select, src {the file} poster {the poster} captions {the captions} youtube {the YouTube video} other {the Vimeo video}} and {second, select, src {the file} poster {the poster} captions {the captions} youtube {the YouTube video} other {the Vimeo video}} cannot go together. A video is a file (with its poster and captions) or one YouTube or Vimeo video.`,VIDEO_FILE_TYPE:`Video {id}: {url} is not an mp4 or webm file. For a YouTube or Vimeo video, paste its link as a YouTube or Vimeo video instead.`,VIDEO_LINK_INVALID:`Video {id}: “{value}” is neither a {provider, select, vimeo {Vimeo} other {YouTube}} link nor a video id. Paste the link of a video on {provider, select, vimeo {Vimeo} other {YouTube}}.`,VIDEO_CAPTIONS_LANG_INVALID:`Video {id}: “{value}” is not a language tag. Write the language of the captions as a BCP 47 tag, such as en or pl.`,VIDEO_CAPTIONS_MISSING:`Video {id} has no captions. Add a WebVTT file, so that students who cannot hear the video can follow it.`,"editor.label":`Video`,"editor.title":`Title`,"editor.titleHelp":`Shown above the video. It also names the player for screen readers.`,"editor.youtube":`YouTube link`,"editor.youtubeHelp":`Paste the link of a YouTube video, or its id; students get the id only. It plays from youtube-nocookie.com once the student presses Play.`,"editor.vimeo":`Vimeo link`,"editor.vimeoHelp":`Paste the link of a Vimeo video, or its id; students get the id only. It plays without tracking once the student presses Play.`,"editor.src":`Video file (mp4 or webm)`,"editor.srcHelp":`A video is a file or a YouTube or Vimeo link, never both.`,"editor.poster":`Poster (optional)`,"editor.posterHelp":`A picture shown before the file plays.`,"editor.captions":`Captions (WebVTT file)`,"editor.captionsHelp":`Shown by default, for students who cannot hear the video.`,"editor.captionsLang":`Language of the captions`,"editor.captionsLangHelp":`A language tag such as en or pl. Empty means English.`,"template.label":`Title of the video`,"editor.template.watch":`Watch, then answer`,"template.watch.title":`Honey bees`,"template.watch.instruction":`Watch the video, then complete the sentence below it.`,"template.watch.tip":`You can watch the video as many times as you like.`,"template.watch.label":`How bees make honey`,"template.watch.sentence":`Bees make honey from the nectar of`,"template.watch.gap":`flowers`},S_={VIDEO_LABEL_MISSING:`Film {id} nie ma tytułu. Nadaj mu tytuł: nazywa on film dla uczniów, którzy korzystają z czytnika ekranu.`,VIDEO_SOURCE_MISSING:`Film {id} nie ma nagrania. Wklej link do filmu z YouTube lub Vimeo albo podaj adres pliku mp4 lub webm.`,VIDEO_SOURCE_BOTH:`Film {id}: {first, select, src {plik} poster {obraz zastępczy} captions {napisy} youtube {film z YouTube} other {film z Vimeo}} i {second, select, src {plik} poster {obraz zastępczy} captions {napisy} youtube {film z YouTube} other {film z Vimeo}} nie mogą być razem. Film to plik (z obrazem zastępczym i napisami) albo jeden film z YouTube lub Vimeo.`,VIDEO_FILE_TYPE:`Film {id}: {url} nie jest plikiem mp4 ani webm. Film z YouTube lub Vimeo wklej jako link do YouTube lub Vimeo.`,VIDEO_LINK_INVALID:`Film {id}: „{value}” nie jest linkiem do {provider, select, vimeo {Vimeo} other {YouTube}} ani identyfikatorem filmu. Wklej link do filmu z {provider, select, vimeo {Vimeo} other {YouTube}}.`,VIDEO_CAPTIONS_LANG_INVALID:`Film {id}: „{value}” nie jest kodem języka. Podaj język napisów jako kod BCP 47, na przykład pl lub en.`,VIDEO_CAPTIONS_MISSING:`Film {id} nie ma napisów. Dodaj plik WebVTT, aby uczniowie, którzy nie słyszą filmu, mogli go śledzić.`,"editor.label":`Film`,"editor.title":`Tytuł`,"editor.titleHelp":`Widoczny nad filmem. Nazywa też odtwarzacz dla czytników ekranu.`,"editor.youtube":`Link do YouTube`,"editor.youtubeHelp":`Wklej link do filmu z YouTube albo jego identyfikator; uczniowie dostają tylko identyfikator. Film odtwarza się z youtube-nocookie.com, gdy uczeń naciśnie Odtwórz.`,"editor.vimeo":`Link do Vimeo`,"editor.vimeoHelp":`Wklej link do filmu z Vimeo albo jego identyfikator; uczniowie dostają tylko identyfikator. Film odtwarza się bez śledzenia, gdy uczeń naciśnie Odtwórz.`,"editor.src":`Plik wideo (mp4 lub webm)`,"editor.srcHelp":`Film to plik albo link do YouTube lub Vimeo, nigdy jedno i drugie.`,"editor.poster":`Obraz zastępczy (opcjonalnie)`,"editor.posterHelp":`Obrazek widoczny, zanim plik zacznie się odtwarzać.`,"editor.captions":`Napisy (plik WebVTT)`,"editor.captionsHelp":`Widoczne domyślnie, dla uczniów, którzy nie słyszą filmu.`,"editor.captionsLang":`Język napisów`,"editor.captionsLangHelp":`Kod języka, na przykład pl lub en. Puste pole oznacza angielski.`,"template.label":`Tytuł filmu`,"editor.template.watch":`Obejrzyj i odpowiedz`,"template.watch.title":`Pszczoły miodne`,"template.watch.instruction":`Obejrzyj film, a potem uzupełnij zdanie pod nim.`,"template.watch.tip":`Możesz obejrzeć film tyle razy, ile chcesz.`,"template.watch.label":`Jak pszczoły robią miód`,"template.watch.sentence":`Pszczoły robią miód z nektaru`,"template.watch.gap":`kwiatów`},C_={"ui.play":`Play`,"ui.loads":`{provider, select, vimeo {Loads the Vimeo player} other {Loads the YouTube player}}`},w_={"ui.play":`Odtwórz`,"ui.loads":`{provider, select, vimeo {Wczytuje odtwarzacz Vimeo} other {Wczytuje odtwarzacz YouTube}}`},T_=`astl.video`,E_=[{namespace:T_,locale:`en`,messages:{...C_,...x_}},{namespace:T_,locale:`pl`,messages:{...w_,...S_}}],D_=E({videoDefinition:()=>z_,videoId:()=>I_}),O_=[`youtube`,`vimeo`],k_=[`src`,`poster`,`captions`],A_={youtube:/^[\w-]{11}$/,vimeo:/^\d{1,12}$/},j_={youtube:new Set([`youtube.com`,`www.youtube.com`,`m.youtube.com`,`music.youtube.com`,`youtu.be`,`youtube-nocookie.com`,`www.youtube-nocookie.com`]),vimeo:new Set([`vimeo.com`,`www.vimeo.com`,`player.vimeo.com`])},M_=e=>O_.includes(e),N_=e=>j_.youtube.has(e.hostname)||j_.vimeo.has(e.hostname);function P_(e,t){return e.hostname===`youtu.be`?t[0]:t[0]===`watch`?e.searchParams.get(`v`)??void 0:[`shorts`,`embed`,`live`,`v`].includes(t[0]??``)?t[1]:void 0}function F_(e){let t=e.findIndex(e=>e===`video`||e===`videos`);return t>=0?e[t+1]:e[0]===`channels`?e[2]:e[0]}function I_(e,t){let n=t.trim(),r=A_[e];if(r.test(n))return n;let i=URL.parse(/^[a-z][a-z\d+.-]*:/i.test(n)?n:`https://${n}`);if(i===null||!/^https?:$/.test(i.protocol)||!j_[e].has(i.hostname))return null;let a=i.pathname.split(`/`).filter(e=>e!==``),o=e===`youtube`?P_(i,a):F_(a);return o!==void 0&&r.test(o)?o:null}function L_(e){let t=URL.parse(e,`https://relative.invalid/`);if(t===null||N_(t))return!1;let n=t.pathname.split(`/`).at(-1)??``;return!/\.[a-z\d]+$/i.test(n)||/\.(?:mp4|webm)$/i.test(n)}function R_(e,t){let n=G(e,`id`)??``;(G(e,`label`)??``).trim()===``&&t.report(`VIDEO_LABEL_MISSING`,{id:n});let r=k_.filter(t=>Bl(e,t)!==null),i=O_.filter(t=>(G(e,t)??``).trim()!==``),[a]=i,o=i.length>1?i:a===void 0?[]:[...r,a];if(o.length>1)t.report(`VIDEO_SOURCE_BOTH`,{id:n,first:o[0]??``,second:o.at(-1)??``});else if(a!==void 0){let r=G(e,a)??``;I_(a,r)===null&&t.report(`VIDEO_LINK_INVALID`,{id:n,provider:a,value:r})}else{let r=Bl(e,`src`);r===null?t.report(`VIDEO_SOURCE_MISSING`,{id:n}):L_(r)||t.report(`VIDEO_FILE_TYPE`,{id:n,url:r});let i=G(e,`captions-lang`);i!==null&&!he.test(i)&&t.report(`VIDEO_CAPTIONS_LANG_INVALID`,{id:n,value:i}),r!==null&&Bl(e,`captions`)===null&&t.report(`VIDEO_CAPTIONS_MISSING`,{id:n},{severity:`warning`})}}var z_={manifest:b_,messages:E_,validate:R_,slots:()=>[],toView(e,t){let n=J(e,b_,t),r=Object.entries(n.attrs).flatMap(([e,t])=>{if(!M_(e))return[[e,t]];let n=I_(e,t);return n===null?[]:[[e,n]]});return D(n.tag,Object.fromEntries(r),n.children)}},B_={tag:`astl-word-bank`,version:1,display:`block`,graded:!1,attributes:[{name:`reuse`,type:`boolean`,visibility:`public`,default:!1}],children:[{tag:`astl-word`,visibility:`public`,content:`inline`,min:1,max:30,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`distractor`,type:`boolean`,visibility:`private`,default:!1}]}],scoring:null,variants:null,slotKinds:[],issues:[`WORD_BANK_WORD_EMPTY`,`WORD_BANK_WORD_DUPLICATE`,`WORD_BANK_WORD_LINK`],messages:`astl.word-bank`,a11y:{pattern:`group of toggle buttons with pick and place: Space or Enter picks a word; then Tab to a gap and press Enter, or choose a gap with the arrow keys and press Enter; Escape cancels; or drag the word onto a gap, or tap it and then the gap`,keys:[`Tab`,`Space`,`Enter`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`Escape`]},cssParts:[`word-bank`,`label`,`hint`,`word`]},V_={WORD_BANK_WORD_EMPTY:`Word bank {id}: word {word} is empty.`,WORD_BANK_WORD_DUPLICATE:`Word bank {id}: two words say “{text}”, so students cannot tell them apart. To let one word fill several gaps, turn on reuse instead.`,WORD_BANK_WORD_LINK:`Word bank {id}: the word “{word}” contains a link. Words are buttons, so a link inside one cannot work. Remove the link.`,"editor.label":`Word bank`,"editor.distractors":`Distractors`,"editor.distractorsHelp":`Words no gap expects. Students see them like the others.`,"editor.reuse":`One word for several gaps`,"editor.reuseHelp":`Without it, a word fills one gap at a time.`,"template.word1":`first word`,"template.word2":`second word`,"template.word3":`extra word`,"editor.template.dragWords":`Drag words into gaps`,"template.dragWords.heading":`The Sun and the Moon`,"template.dragWords.instruction":`Put the right word in each gap. One word is extra.`,"template.dragWords.answer1":`star`,"template.dragWords.answer2":`Earth`,"template.dragWords.distractor":`planet`,"template.dragWords.start":`The Sun is a`,"template.dragWords.middle":`, and the Moon goes round the`,"template.dragWords.end":`.`},H_={WORD_BANK_WORD_EMPTY:`Bank słów {id}: słowo {word} jest puste.`,WORD_BANK_WORD_DUPLICATE:`Bank słów {id}: dwa słowa brzmią „{text}”, więc uczniowie ich nie odróżnią. Jeśli jedno słowo ma wypełniać kilka luk, włącz ponowne użycie słów.`,WORD_BANK_WORD_LINK:`Bank słów {id}: słowo „{word}” zawiera link. Słowa są przyciskami, więc link w słowie nie zadziała. Usuń link.`,"editor.label":`Bank słów`,"editor.distractors":`Dystraktory`,"editor.distractorsHelp":`Słowa, których nie oczekuje żadna luka. Uczniowie widzą je tak jak pozostałe.`,"editor.reuse":`Jedno słowo do kilku luk`,"editor.reuseHelp":`Bez tego słowo wypełnia naraz tylko jedną lukę.`,"template.word1":`pierwsze słowo`,"template.word2":`drugie słowo`,"template.word3":`dodatkowe słowo`,"editor.template.dragWords":`Przeciągnij słowa do luk`,"template.dragWords.heading":`Słońce i Księżyc`,"template.dragWords.instruction":`Wstaw w każdą lukę właściwe słowo. Jedno słowo jest zbędne.`,"template.dragWords.answer1":`gwiazda`,"template.dragWords.answer2":`Ziemi`,"template.dragWords.distractor":`planeta`,"template.dragWords.start":`Słońce to`,"template.dragWords.middle":`, a Księżyc krąży wokół`,"template.dragWords.end":`.`},U_={"ui.label":`Word bank`,"ui.hint":`Pick a word, then the gap it goes in.`,"ui.hintPicked":`Now pick the gap for “{word}”.`,"ui.hintWaiting":`Now pick the word for gap {n}.`,"ui.placed":`in gap {n}`,"ui.announce.pick":`Picked “{word}”. Choose its gap with the arrow keys and press Enter, or go to the gap and press Enter.`,"ui.announce.wait":`Gap {n}: choose a word with the arrow keys and press Enter.`,"ui.announce.out":`Took “{word}” out of gap {n}. Pick another gap for it, or press Escape.`,"ui.announce.bank":`Word bank`,"ui.announce.gap":`Gap {n}: “{word}”`,"ui.announce.gapEmpty":`Gap {n}, empty`,"ui.announce.word":`“{word}”`,"ui.announce.wordPlaced":`“{word}”, in gap {n}`,"ui.announce.put":`“{word}” is in gap {n}.`,"ui.announce.back":`“{word}” is back in the word bank.`,"ui.announce.stay":`“{word}” stays in the word bank.`,"ui.announce.stayGap":`“{word}” stays in gap {n}.`,"ui.announce.stayEmpty":`Gap {n} stays empty.`},W_={"ui.label":`Bank słów`,"ui.hint":`Wybierz słowo, a potem lukę, do której pasuje.`,"ui.hintPicked":`Teraz wybierz lukę dla słowa „{word}”.`,"ui.hintWaiting":`Teraz wybierz słowo do luki {n}.`,"ui.placed":`w luce {n}`,"ui.announce.pick":`Wybrano „{word}”. Wybierz lukę strzałkami i naciśnij Enter albo przejdź do luki i naciśnij Enter.`,"ui.announce.wait":`Luka {n}: wybierz słowo strzałkami i naciśnij Enter.`,"ui.announce.out":`Wyjęto „{word}” z luki {n}. Wybierz dla tego słowa inną lukę albo naciśnij Escape.`,"ui.announce.bank":`Bank słów`,"ui.announce.gap":`Luka {n}: „{word}”`,"ui.announce.gapEmpty":`Luka {n}, pusta`,"ui.announce.word":`„{word}”`,"ui.announce.wordPlaced":`„{word}”, w luce {n}`,"ui.announce.put":`„{word}” jest w luce {n}.`,"ui.announce.back":`Słowo „{word}” wróciło do banku słów.`,"ui.announce.stay":`„{word}” zostaje w banku słów.`,"ui.announce.stayGap":`„{word}” zostaje w luce {n}.`,"ui.announce.stayEmpty":`Luka {n} zostaje pusta.`},G_=`astl.word-bank`,K_=[{namespace:G_,locale:`en`,messages:{...U_,...V_}},{namespace:G_,locale:`pl`,messages:{...W_,...H_}}],q_=E({wordBankDefinition:()=>ev}),J_=`words`,Y_=e=>G(e,`id`)??``,X_=e=>q(e).replace(/\s+/gu,` `).trim(),Z_=e=>e.children.some(e=>O(e)&&(e.tag===`a`||Z_(e)));function Q_(e,t){let n=G(e,`id`)??``,r=new Set;for(let i of K(e,`astl-word`)){let e=X_(i);if(Z_(i)&&t.report(`WORD_BANK_WORD_LINK`,{id:n,word:e||Y_(i)},{child:i}),e===``){t.report(`WORD_BANK_WORD_EMPTY`,{id:n,word:Y_(i)},{child:i});continue}let a=al(e,t.profile,t.lang);r.has(a)&&t.report(`WORD_BANK_WORD_DUPLICATE`,{id:n,text:e},{child:i}),r.add(a)}}function $_(e,t){let n=J(e,B_,t);return{...n,children:t.permute(n.children,{salt:J_,avoidOriginal:!0})}}var ev={manifest:B_,messages:K_,validate:Q_,slots:()=>[],toView:$_},tv={tag:`astl-word-search`,version:1,display:`block`,graded:!0,attributes:[{name:`size`,type:`integer`,visibility:`private`,min:5,max:20},{name:`right`,type:`boolean`,visibility:`private`},{name:`down`,type:`boolean`,visibility:`private`},{name:`down-right`,type:`boolean`,visibility:`private`},{name:`left`,type:`boolean`,visibility:`private`},{name:`up`,type:`boolean`,visibility:`private`},{name:`up-left`,type:`boolean`,visibility:`private`},{name:`down-left`,type:`boolean`,visibility:`private`},{name:`up-right`,type:`boolean`,visibility:`private`},{name:`grid`,type:`string`,visibility:`derived`}],children:[{tag:`astl-prompt`,visibility:`public`,content:`inline`,min:0,max:1,attributes:[]},{tag:`astl-search-word`,visibility:`public`,content:`inline`,min:1,max:20,attributes:[{name:`id`,type:`id`,visibility:`public`,required:!0},{name:`word`,type:`string`,visibility:`private`},{name:`clue`,type:`boolean`,visibility:`derived`}]}],scoring:{default:`per-word`,modes:{"per-word":`proportional`,all:`all-correct`}},variants:null,slotKinds:[`text`],issues:[`WORD_SEARCH_WORD_EMPTY`,`WORD_SEARCH_WORD_LETTERS`,`WORD_SEARCH_WORD_LENGTH`,`WORD_SEARCH_WORD_DUPLICATE`,`WORD_SEARCH_WORD_INSIDE`,`WORD_SEARCH_CLUE_EMPTY`,`WORD_SEARCH_LINK`,`WORD_SEARCH_NO_FIT`,`WORD_SEARCH_PROMPT_EMPTY`],messages:`astl.word-search`,a11y:{pattern:`grid with one tab stop: Enter or Space on the first and the last letter (or a drag, or two taps), Escape cancels; a list of buttons, clues as toggle buttons`,keys:[`Tab`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Home`,`End`,`PageUp`,`PageDown`,`Enter`,`Space`,`Escape`]},cssParts:[`word-search`,`prompt`,`grid`,`cell`,`line`,`words`,`word`,`status`,`verdict`,`solution`]},nv={WORD_SEARCH_WORD_EMPTY:`Word search {id}: entry {word} has no word.`,WORD_SEARCH_WORD_LETTERS:`Word search {id}: “{word}” may contain letters only.`,WORD_SEARCH_WORD_LENGTH:`Word search {id}: “{word}” needs 2 to {max} letters.`,WORD_SEARCH_WORD_DUPLICATE:`Word search {id}: “{word}” is listed twice.`,WORD_SEARCH_WORD_INSIDE:`Word search {id}: “{word}” is inside “{other}” (or inside it backwards), so it would be found twice.`,WORD_SEARCH_CLUE_EMPTY:`Word search {id}: the clue for “{word}” is empty.`,WORD_SEARCH_LINK:`Word search {id}: remove the link from “{text}”, an entry students press.`,WORD_SEARCH_NO_FIT:`Word search {id}: the words do not fit in {size} by {size} letters. Make the grid larger or allow more directions.`,WORD_SEARCH_PROMPT_EMPTY:`Word search {id} has an empty task text.`,"editor.label":`Word search`,"editor.size":`Grid size`,"editor.sizeHelp":`5 to 20; empty: automatic. The grid is made when the exercise is compiled.`,"editor.right":`Left to right`,"editor.rightHelp":`None ticked: the first three.`,"editor.down":`Top to bottom`,"editor.down-right":`Down to the right`,"editor.left":`Right to left`,"editor.up":`Bottom to top`,"editor.up-left":`Up to the left`,"editor.down-left":`Down to the left`,"editor.up-right":`Up to the right`,"editor.words":`Hidden words of clues`,"editor.wordsHelp":`Empty: the line is the word. A word here makes the line its clue.`,"editor.scoring":`Scoring`,"editor.value.scoring.per-word":`Points for each word`,"editor.value.scoring.all":`All or nothing`,"editor.points":`Points`,"editor.template.wordSearch":`Word search`,"template.word1":`HORSE`,"template.word2":`GOAT`,"template.word3":`DUCK`,"template.title":`Hidden animals`,"template.instruction":`The letters hide three animals. Find them all.`},rv={WORD_SEARCH_WORD_EMPTY:`Wykreślanka {id}: pozycja {word} nie ma słowa.`,WORD_SEARCH_WORD_LETTERS:`Wykreślanka {id}: „{word}” może mieć tylko litery.`,WORD_SEARCH_WORD_LENGTH:`Wykreślanka {id}: „{word}” musi mieć od 2 do {max} liter.`,WORD_SEARCH_WORD_DUPLICATE:`Wykreślanka {id}: „{word}” jest na liście dwa razy.`,WORD_SEARCH_WORD_INSIDE:`Wykreślanka {id}: „{word}” jest w „{other}” (albo w nim wspak), więc znalazłoby się dwa razy.`,WORD_SEARCH_CLUE_EMPTY:`Wykreślanka {id}: wskazówka do „{word}” jest pusta.`,WORD_SEARCH_LINK:`Wykreślanka {id}: usuń link z „{text}”, pozycji naciskanej przez uczniów.`,WORD_SEARCH_NO_FIT:`Wykreślanka {id}: słowa nie mieszczą się w {size} na {size} liter. Powiększ siatkę albo pozwól na więcej kierunków.`,WORD_SEARCH_PROMPT_EMPTY:`Wykreślanka {id} ma pusty tekst polecenia.`,"editor.label":`Wykreślanka`,"editor.size":`Rozmiar siatki`,"editor.sizeHelp":`Od 5 do 20; puste: automatycznie. Siatka powstaje przy kompilacji ćwiczenia.`,"editor.right":`Od lewej do prawej`,"editor.rightHelp":`Nic nie zaznaczono: trzy pierwsze.`,"editor.down":`Z góry na dół`,"editor.down-right":`W dół w prawo`,"editor.left":`Od prawej do lewej`,"editor.up":`Z dołu do góry`,"editor.up-left":`W górę w lewo`,"editor.down-left":`W dół w lewo`,"editor.up-right":`W górę w prawo`,"editor.words":`Ukryte słowa wskazówek`,"editor.wordsHelp":`Puste: wiersz jest słowem. Wpisane tu słowo zmienia wiersz w jego wskazówkę.`,"editor.scoring":`Punktacja`,"editor.value.scoring.per-word":`Punkty za każde słowo`,"editor.value.scoring.all":`Wszystko albo nic`,"editor.points":`Punkty`,"editor.template.wordSearch":`Wykreślanka`,"template.word1":`KOŃ`,"template.word2":`KOZA`,"template.word3":`KACZKA`,"template.title":`Ukryte zwierzęta`,"template.instruction":`W literach ukryły się trzy zwierzęta. Znajdź je wszystkie.`},iv={"ui.hint":`Drag across each word you find, or tap its first and last letter.`,"ui.hintClues":`For a clue, press the clue first.`,"ui.instructions":`Arrow keys move. Press Enter on the first letter of a word, then on its last. Escape cancels.`,"ui.grid":`Grid of letters, {size} by {size}`,"ui.cell":`{letter}, row {row}, column {column}{state, select, first {, first letter} marked {, marked} other {}}`,"ui.words":`Words to find`,"ui.found":`found`,"ui.notFound":`not found yet`,"ui.marked":`word marked`,"ui.notMarked":`no word marked yet`,"ui.solution":`Correct answer: {clue, select, yes {{word}, } other {}}row {fromRow}, column {fromColumn} to row {toRow}, column {toColumn}`,"ui.status.first":`First letter “{letter}”, row {row}, column {column}. Now the last one.`,"ui.status.cancel":`Cancelled.`,"ui.status.notStraight":`Not a straight line: mark a row, a column or a diagonal.`,"ui.status.found":`Found “{word}”, {count} of {total}.`,"ui.status.again":`“{word}” is found already.`,"ui.status.none":`“{letters}” is not on the list.`,"ui.status.find":`Find “{word}” in the letters.`,"ui.status.clue":`Clue “{clue}” chosen: now mark its word.`,"ui.status.saved":`Word marked for “{clue}”, {count} of {total}.`,"ui.status.released":`“{word}” released, {count} of {total}.`,"ui.listHelp":`Press a clue, then mark its word. Press a marked entry to release it.`},av={"ui.hint":`Przeciągnij po każdym znalezionym słowie albo stuknij jego pierwszą i ostatnią literę.`,"ui.hintClues":`Przy wskazówce najpierw ją naciśnij.`,"ui.instructions":`Strzałki przesuwają. Naciśnij Enter na pierwszej literze słowa, a potem na ostatniej. Escape anuluje.`,"ui.grid":`Siatka liter {size} na {size}`,"ui.cell":`{letter}, wiersz {row}, kolumna {column}{state, select, first {, pierwsza litera} marked {, zaznaczona} other {}}`,"ui.words":`Słowa do znalezienia`,"ui.found":`znalezione`,"ui.notFound":`jeszcze nieznalezione`,"ui.marked":`słowo zaznaczone`,"ui.notMarked":`słowo jeszcze niezaznaczone`,"ui.solution":`Poprawna odpowiedź: {clue, select, yes {{word}, } other {}}od wiersza {fromRow}, kolumny {fromColumn} do wiersza {toRow}, kolumny {toColumn}`,"ui.status.first":`Pierwsza litera „{letter}”, wiersz {row}, kolumna {column}. Teraz ostatnia.`,"ui.status.cancel":`Anulowano.`,"ui.status.notStraight":`To nie jest prosta linia: zaznacz wiersz, kolumnę albo przekątną.`,"ui.status.found":`Znaleziono „{word}”, {count} z {total}.`,"ui.status.again":`„{word}” jest już znalezione.`,"ui.status.none":`„{letters}” nie ma na liście.`,"ui.status.find":`Znajdź „{word}” w literach.`,"ui.status.clue":`Wybrano wskazówkę „{clue}”: teraz zaznacz jej słowo.`,"ui.status.saved":`Zaznaczono słowo do „{clue}”, {count} z {total}.`,"ui.status.released":`Odznaczono „{word}”, {count} z {total}.`,"ui.listHelp":`Naciśnij wskazówkę, a potem zaznacz jej słowo. Naciśnij zaznaczoną pozycję, żeby ją odznaczyć.`},ov=`astl.word-search`,sv=[{namespace:ov,locale:`en`,messages:{...iv,...nv}},{namespace:ov,locale:`pl`,messages:{...av,...rv}}];function cv(e,t){return`r${e[0]+1}c${e[1]+1}-r${t[0]+1}c${t[1]+1}`}var lv=/^r([1-9]\d?)c([1-9]\d?)-r([1-9]\d?)c([1-9]\d?)$/;function uv(e){let t=lv.exec(e);if(t===null)return null;let[n,r,i,a]=t.slice(1).map(e=>Number(e)-1);return[[n,r],[i,a]]}function dv(e,t,n){let r=t[0]-e[0],i=t[1]-e[1],a=Math.max(Math.abs(r),Math.abs(i));return![...e,...t].every(e=>e>=0&&e<n)||a===0||r!==0&&i!==0&&Math.abs(r)!==Math.abs(i)?null:Array.from({length:a+1},(t,n)=>[e[0]+r/a*n,e[1]+i/a*n])}var fv=E({wordSearchDefinition:()=>Hv}),pv={right:[0,1],down:[1,0],"down-right":[1,1],left:[0,-1],up:[-1,0],"up-left":[-1,-1],"down-left":[1,-1],"up-right":[-1,1]},mv=[`right`,`down`,`down-right`],hv=Object.values(pv),gv=20,_v=60,vv=20,yv=[...`ABCDEFGHIJKLMNOPQRSTUVWXYZ`],bv=/^\p{L}$/u,xv=e=>G(e,`id`)??``,Sv=e=>q(e).replace(/\s+/gu,` `).trim(),Cv=e=>e.children.some(e=>O(e)&&(e.tag===`a`||Cv(e))),wv=e=>e.children.some(e=>e.type===`text`?e.value.trim()!==``:e.tag===`img`?(e.attrs.alt??``).trim()!==``:wv(e)),Tv=e=>(G(e,`word`)??Sv(e)).trim(),Ev=e=>[...e].reverse().join(``);function Dv(e,t){try{return e.toLocaleUpperCase(t)}catch{return e.toUpperCase()}}function Ov(e,t){return[...Dv(e.normalize(`NFC`),t).normalize(`NFC`)]}function kv(e,t){let n=K(e,`astl-search-word`).map(e=>Ov(Tv(e),t)),r=Object.keys(pv).filter(t=>Vl(e,t)),i=r.length>0?r:mv,a=Math.max(...n.map(e=>e.length)),o=n.reduce((e,t)=>e+t.length,0),s=Ul(e,`size`)??Math.min(gv,Math.max(6,a+1,Math.ceil(Math.sqrt(2*o)))),c=[xv(e),s,...i,...n.map(e=>e.join(``))].join(``);return{words:n,size:s,steps:i.map(e=>pv[e]),seed:c}}function Av(e){let t=2166136261;for(let n=0;n<e.length;n++)t=Math.imul(t^e.charCodeAt(n),16777619);return t>>>0}function jv(e){let t=e;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Mv(e,t,n,r,[i,a],o=!1){let s=t.length-1;return((...t)=>t.every(t=>t>=0&&t<e.length))(n,r,n+i*s,r+a*s)&&t.every((t,s)=>{let c=e[n+i*s]?.[r+a*s];return c===t||o&&c===null})}function Nv(e,t){return t.every(t=>{let n=0;return e.forEach((r,i)=>{r.forEach((r,a)=>{if(r===t[0])for(let r of hv)Mv(e,t,i,a,r)&&n++})}),n===(Ev(t)===t.join(``)?2:1)})}function Pv(e,t,n,r){let i=e.map(e=>[...e]),a=(e,n)=>t.some(t=>t.some((r,a)=>r===i[e]?.[n]&&hv.some(r=>Mv(i,t,e-r[0]*a,n-r[1]*a,r))));for(let[e,t]of i.entries())for(let[i,o]of t.entries()){if(o!==null)continue;let s=Math.floor(r()*n.length),c=0;for(;c<n.length&&(t[i]=n[(s+c)%n.length],a(e,i));)c++;if(c===n.length)return null}return i}function Fv({words:e,size:t,steps:n,seed:r}){let i=jv(Av(r)),a=[...new Set([...yv,...e.flat()])].sort(),o=e.map((e,t)=>t).sort((t,n)=>(e[n]?.length??0)-(e[t]?.length??0)||t-n);for(let r=0;r<_v;r++){let r=Array.from({length:t},()=>Array(t).fill(null)),s=[];if(o.every(a=>{let o=e[a],c=[];for(let e=0;e<t;e++)for(let i=0;i<t;i++)for(let t of n)Mv(r,o,e,i,t,!0)&&c.push([e,i,t]);let[l,u,[d,f]]=c[Math.floor(i()*c.length)]??[0,0,[0,0]];if(c.length===0)return!1;for(let[e,t]of o.entries())r[l+d*e][u+f*e]=t;let p=o.length-1;return s[a]=[[l,u],[l+d*p,u+f*p]],!0})&&Nv(r,e))for(let t=0;t<vv;t++){let t=Pv(r,e,a,i);if(t!==null&&Nv(t,e))return{rows:t,spans:s}}}return null}var Iv=new WeakMap;function Lv(e,t){return Iv.has(e)||Iv.set(e,Fv(kv(e,t))),Iv.get(e)??null}function Rv(e,t){let n=Lv(e,t.lang);if(n===null)throw Error(`astl-word-search ${xv(e)}: no grid`);return n}function zv(e,t){let n=xv(e),r=Ul(e,`size`)??gv,i=K(e,`astl-search-word`),a=[],o=new Set;for(let e of i){let i=Sv(e),s=Tv(e),c=Ov(s,t.lang);Cv(e)&&t.report(`WORD_SEARCH_LINK`,{id:n,text:i||xv(e)},{child:e}),G(e,`word`)!==null&&!wv(e)&&t.report(`WORD_SEARCH_CLUE_EMPTY`,{id:n,word:s},{child:e}),s===``?t.report(`WORD_SEARCH_WORD_EMPTY`,{id:n,word:xv(e)},{child:e}):c.every(e=>bv.test(e))?c.length<2||c.length>r?t.report(`WORD_SEARCH_WORD_LENGTH`,{id:n,word:s,max:r},{child:e}):o.has(c.join(``))?t.report(`WORD_SEARCH_WORD_DUPLICATE`,{id:n,word:s},{child:e}):(o.add(c.join(``)),a.push({letters:c,written:s,child:e})):t.report(`WORD_SEARCH_WORD_LETTERS`,{id:n,word:s},{child:e})}let s=!1;for(let[e,r]of a.entries()){let i=r.letters.join(``),o=a.find((t,n)=>t!==r&&(t.letters.length>r.letters.length||n<e)&&(t.letters.join(``).includes(i)||Ev(t.letters).includes(i)));o!==void 0&&(t.report(`WORD_SEARCH_WORD_INSIDE`,{id:n,word:r.written,other:o.written},{child:r.child}),s=!0)}a.length===i.length&&!s&&Lv(e,t.lang)===null&&t.report(`WORD_SEARCH_NO_FIT`,{id:n,size:kv(e,t.lang).size});for(let r of K(e,`astl-prompt`))q(r).trim()===``&&t.report(`WORD_SEARCH_PROMPT_EMPTY`,{id:n},{severity:`warning`,child:r})}function Bv(e,t){let{spans:n}=Rv(e,t);return K(e,`astl-search-word`).map((e,r)=>{let[i,a]=n[r];return{id:t.opaque(xv(e)),kind:`text`,key:{accept:[cv(i,a),cv(a,i)],profile:{...t.profile},lang:t.lang}}})}function Vv(e,t){let{rows:n}=Rv(e,t),r=J(e,tv,t),i=K(e,`astl-search-word`),a=0,o=r.children.map(e=>{if(!O(e,`astl-search-word`))return e;let n=i[a++];return G(n,`word`)===null?{...e,children:[Ie(Ov(Tv(n),t.lang).join(``))]}:{...e,attrs:{...e.attrs,clue:``}}});return{...r,attrs:{...r.attrs,grid:n.map(e=>e.join(``)).join(` `)},children:o}}var Hv={manifest:tv,messages:sv,validate:zv,slots:Bv,toView:Vv},$=[Yl,Xl,S`
    :host([hidden]) {
      display: none;
    }
    :focus-visible:not(.astl-ring *),
    .astl-ring:has(:focus-visible) {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
    .astl-ring :focus-visible {
      outline: none;
    }
    .astl-box[data-verdict] {
      border-color: var(--astl-verdict-color);
      border-style: var(--astl-verdict-border);
      background: var(--astl-verdict-soft);
    }
  `,S`
    :host {
      display: block;
      margin-block: 0 var(--astl-space-5);
    }
    fieldset {
      min-inline-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-block-end: var(--astl-space-3);
      padding: 0;
      font-weight: 600;
    }
    legend > .hint {
      display: block;
      margin-block-start: var(--astl-space-1);
      color: var(--astl-ink-muted);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      font-weight: 400;
    }
    .group-verdict {
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-3);
      border-inline-start: var(--astl-focus-width) var(--astl-verdict-border) var(--astl-verdict-color);
    }
  `,S`
    :where(.astl-solution) {
      margin: 0;
    }
    .astl-solution {
      color: var(--astl-ink);
      font-size: var(--astl-size-ui);
      font-weight: 600;
      line-height: 1.4;
      overflow-wrap: anywhere;
      hyphens: auto;
    }
    .astl-solution > .astl-verdict-icon {
      margin-inline-end: var(--astl-space-1);
      color: var(--astl-success);
      vertical-align: -0.2em;
    }
    .astl-solution-label {
      color: var(--astl-success);
    }
  `],Uv=`astl.audio`,Wv=[{namespace:Uv,locale:`en`,messages:Qd},{namespace:Uv,locale:`pl`,messages:$d}],Gv=E({AudioElement:()=>Kv,audioElement:()=>qv}),Kv=class extends Q{static manifest=Yd;static messages=Wv;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static styles=[S`
      .title {
        margin-block: 0 var(--astl-space-2);
        font-weight: 600;
      }
      audio {
        display: block;
        box-sizing: border-box;
        inline-size: 100%;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 2rem;
        background: var(--astl-surface-raised);
      }
      audio::-webkit-media-controls-panel {
        background-color: var(--astl-surface-raised);
      }
      details {
        margin-block-start: var(--astl-space-2);
      }
      summary {
        padding-block: calc((var(--astl-target-min) - 1lh) / 2);
        font-size: var(--astl-size-ui);
        font-weight: 600;
        cursor: pointer;
      }
      .text {
        margin-block-start: var(--astl-space-1);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border-inline-start: var(--astl-outline-width) solid var(--astl-line);
        white-space: pre-line;
        overflow-wrap: anywhere;
      }
    `,$];get slotIds(){return[]}getAnswers(){return{}}setAnswers(){}units(){return{answered:0,total:0}}render(){let e=(this.stringAttribute(`label`)??``).trim(),t=Array.from(this.children).some(e=>e.localName===`astl-transcript`),n=this.uiLanguage;return x`<div part="audio">
      ${e===``?C:x`<p class="title" part="title" id="title">${e}</p>`}
      <audio
        part="player"
        controls
        preload="metadata"
        src=${Y(this.stringAttribute(`src`)??void 0)}
        aria-labelledby=${Y(e===``?void 0:`title`)}
      ></audio>
      ${t?x`<details part="transcript">
              <summary lang=${n.lang} dir=${n.dir}>${this.t(`ui.transcript`)}</summary>
              <div class="text"><slot data-tag="astl-transcript"></slot></div>
            </details>`:C}
    </div>`}},qv={manifest:Yd,element:Kv,messages:Wv},Jv=`astl.callout`,Yv=[{namespace:Jv,locale:`en`,messages:df},{namespace:Jv,locale:`pl`,messages:ff}],Xv=E({CalloutElement:()=>Qv,calloutElement:()=>$v}),Zv={tip:w`<path d="M10 2.5a5.5 5.5 0 0 0-3.2 10V15h6.4v-2.5A5.5 5.5 0 0 0 10 2.5zM7.8 17.5h4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,info:w`<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.2" fill="currentColor"/>`,warning:w`<path d="M10 2.8 18 16.8H2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.1" fill="currentColor"/>`},Qv=class extends Q{static manifest=cf;static messages=Yv;static styles=[S`
      :host {
        --astl-callout: var(--astl-accent);
        --astl-callout-soft: var(--astl-accent-soft);
      }
      :host([kind='tip']) {
        --astl-callout: var(--astl-palette-3);
        --astl-callout-soft: var(--astl-palette-3-soft);
      }
      :host([kind='warning']) {
        --astl-callout: var(--astl-warning);
        --astl-callout-soft: var(--astl-warning-soft);
      }
      .callout {
        hyphens: auto;
        padding: var(--astl-space-3) var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-callout);
        border-inline-start-width: var(--astl-space-2);
        border-radius: var(--astl-radius-m);
        background: var(--astl-callout-soft);
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        margin-block: 0 var(--astl-space-2);
        color: var(--astl-callout);
        font-size: var(--astl-size-ui);
        font-weight: 700;
      }
      .icon {
        flex: none;
        inline-size: 1.4em;
        block-size: 1.4em;
      }
      ::slotted(:first-child) {
        margin-block-start: 0 !important;
      }
      ::slotted(:last-child) {
        margin-block-end: 0 !important;
      }
    `,$];get slotIds(){return[]}getAnswers(){return{}}setAnswers(){}units(){return{answered:0,total:0}}render(){let e=this.stringAttribute(`kind`)??`info`,t=this.uiLanguage;return x`<div class="callout" part="callout" role="note" aria-labelledby="label">
      <p class="head">
        <svg class="icon" part="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${Zv[e]}</svg>
        <span id="label" part="label" lang=${t.lang} dir=${t.dir}>${this.t(`ui.kind.${e}`)}</span>
      </p>
      <div class="body" part="body"><slot></slot></div>
    </div>`}},$v={manifest:cf,element:Qv,messages:Yv},ey=(e,t,n)=>{let r=new Map;for(let i=t;i<=n;i++)r.set(e[i],i);return r},ty=Nd(class extends Pd{constructor(e){if(super(e),e.type!==Md.CHILD)throw Error(`repeat() can only be used in text expressions`)}dt(e,t,n){let r;n===void 0?n=t:t!==void 0&&(r=t);let i=[],a=[],o=0;for(let t of e)i[o]=r?r(t,o):o,a[o]=n(t,o),o++;return{values:a,keys:i}}render(e,t,n){return this.dt(e,t,n).values}update(e,[t,n,r]){let i=Ud(e),{values:a,keys:o}=this.dt(t,n,r);if(!Array.isArray(i))return this.ut=o,a;let s=this.ut??=[],c=[],l,u,d=0,f=i.length-1,p=0,m=a.length-1;for(;d<=f&&p<=m;)if(i[d]===null)d++;else if(i[f]===null)f--;else if(s[d]===o[p])c[p]=Bd(i[d],a[p]),d++,p++;else if(s[f]===o[m])c[m]=Bd(i[f],a[m]),f--,m--;else if(s[d]===o[m])c[m]=Bd(i[d],a[m]),zd(e,c[m+1],i[d]),d++,m--;else if(s[f]===o[p])c[p]=Bd(i[f],a[p]),zd(e,i[d],i[f]),f--,p++;else if(l===void 0&&(l=ey(o,p,m),u=ey(s,d,f)),l.has(s[d])){if(l.has(s[f])){let t=u.get(o[p]),n=t===void 0?null:i[t];if(n===null){let t=zd(e,i[d]);Bd(t,a[p]),c[p]=t}else c[p]=Bd(n,a[p]),zd(e,i[d],n),i[t]=null;p++}else Wd(i[f]),f--}else Wd(i[d]),d++;for(;p<=m;){let t=zd(e,c[m+1]);Bd(t,a[p]),c[p++]=t}for(;d<=f;){let e=i[d++];e!==null&&Wd(e)}return this.ut=o,Hd(e,c),Se}}),ny=S`
  .chip {
    position: relative;
    max-inline-size: 100%;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
    hyphens: auto;
    transition:
      translate var(--astl-duration-fast),
      box-shadow var(--astl-duration-fast);
  }
  .chip:has(> button:hover:not(:disabled)) {
    background: var(--astl-accent-soft);
  }
  .chip > button {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--astl-space-2);
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: 0;
    border-radius: inherit;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: 1.4;
    text-align: start;
    cursor: grab;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .chip > button:disabled {
    cursor: default;
  }
  .move {
    flex: none;
    inline-size: 1.1em;
    block-size: 1.1em;
    color: var(--astl-selected);
  }
  .chip[data-picked] {
    border-color: var(--astl-selected);
    background: var(--astl-selected-soft);
    box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-selected);
    translate: 0 calc(-1 * var(--astl-space-1));
  }
  .chip[data-picked]::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: var(--astl-selected-bar);
    background: var(--astl-selected);
  }
  .chip[data-dragging] {
    z-index: 1;
    box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
    transition: none;
  }
  .chip[data-dragging] > button {
    cursor: grabbing;
  }
  @media (prefers-reduced-motion: reduce) {
    .chip {
      transition: none;
    }
  }
`,ry=`astl.categorise`,iy=[{namespace:ry,locale:`en`,messages:bf},{namespace:ry,locale:`pl`,messages:xf}],ay=E({CategoriseElement:()=>dy,categoriseElement:()=>fy}),oy=``,sy=250,cy=x`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
  <path
    d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>`,ly=e=>{let t=e?.cloneNode(!0);for(let e of t?.querySelectorAll(`img`)??[])e.replaceWith(` ${e.alt} `);return(t?.textContent??``).replace(/\s+/g,` `).trim()};function uy(e){let t=Number(e.getAttribute(`palette`));return Number.isInteger(t)&&t>=1&&t<=8?t:null}var dy=class extends Q{static manifest=_f;static messages=iy;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={placed:{state:!0}};static styles=[S`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: 0;
      }
    `,S`
      .zone {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        min-inline-size: 0;
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
        touch-action: manipulation;
      }
    `,S`
      .groups .zone {
        border-color: var(--astl-group);
        background: var(--astl-group-soft);
      }
    `,S`
      .zone[data-target],
      .zone[data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
    `,S`
      fieldset[data-picking] .zone {
        cursor: pointer;
      }
    `,S`
      .groups {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
        gap: var(--astl-space-3);
      }
      .label {
        font-size: var(--astl-size-ui);
        font-weight: 600;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      .note {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .cards {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
    `,S`
      .card {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: 'button verdict' 'mark mark';
        align-items: start;
      }
      .groups .card {
        border-color: var(--astl-group);
      }
      .card[data-picked] .text {
        font-weight: var(--astl-selected-weight);
      }
      .card:not([data-verdict]):has(.card-button:disabled) {
        border-color: var(--astl-line);
      }
      .card-button {
        grid-area: button;
      }
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .card > .astl-verdict {
        grid-area: verdict;
        min-block-size: var(--astl-target-min);
        padding-inline-end: var(--astl-space-3);
      }
      .mark-row {
        grid-area: mark;
        contain: inline-size;
        padding-block-end: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
      }
      .card:has(> .mark-row) {
        min-inline-size: min(100%, 11rem);
      }
      .drop {
        box-sizing: border-box;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-accent);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-accent);
        font: inherit;
        font-size: var(--astl-size-ui);
        font-weight: 600;
        line-height: 1.4;
        cursor: pointer;
      }
      .zone[data-target] .drop {
        background: var(--astl-accent);
        color: var(--astl-on-accent);
      }
    `,S`
      @media (forced-colors: active) {
        .zone[data-target] .drop {
          background: var(--astl-surface);
          color: var(--astl-accent);
        }
      }
    `,Te(Array.from({length:8},(e,t)=>`[data-palette='${t+1}']{--astl-group:var(--astl-palette-${t+1});--astl-group-soft:var(--astl-palette-${t+1}-soft)}`).join(``)),ny,$];#e=null;#t=new qd(this,{destinations:()=>[oy,...this.categories.map(e=>e.id)],current:e=>this.#a(e),at:(e,t)=>this.#u(e,t),commit:(e,t)=>this.#s(e,t),say:(e,t,n)=>this.#c(e,t,n),wrap:!0,box:`.card`,hold:sy});constructor(){super(),this.placed=new Map}get categories(){return this.childElements(`astl-category`)}get cards(){return this.shuffled(this.childElements(`astl-card`))}get slotIds(){return this.id===``?[]:this.cards.map(e=>e.id)}getAnswers(){return this.id===``?{}:Object.fromEntries(this.placed)}setAnswers(e){let t=new Set(this.cards.map(e=>e.id)),n=new Set(this.categories.map(e=>e.id)),r=new Map(this.placed);for(let[i,a]of Object.entries(e))t.has(i)&&r.get(i)!==a&&(r.delete(i),n.has(a)&&r.set(i,a));this.placed=r,this.#t.reset()}units(){return{answered:this.placed.size,total:this.cards.length}}getUiState(){return[...this.placed.keys()]}setUiState(e){if(!Array.isArray(e))return;let t=new Map;for(let n of e){let e=typeof n==`string`?this.placed.get(n):void 0;e!==void 0&&t.set(n,e)}for(let[e,n]of this.placed)t.has(e)||t.set(e,n);this.placed=t}render(){let e=this.uiLanguage,t=this.cards,n=new Map(t.map((e,t)=>[e.id,t])),r=t.filter(e=>!this.placed.has(e.id)).map(e=>e.id),i=this.#n();return x`<fieldset part="categorise" ?data-picking=${this.#t.picked!==null} @click=${this.#l}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(`ui.hint`)}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      ${this.#r(oy,r,n,0,null)}
      <div class="groups">
        ${this.categories.map((e,t)=>this.#r(e.id,[...this.placed].filter(([,t])=>t===e.id).map(([e])=>e),n,t+1,i[t]??null))}
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`}#n(){let e=this.categories.map(uy),t=[1,2,3,4,5,6,7,8].filter(t=>!e.includes(t)),n=0;return e.map(e=>e??t[n++%t.length]??1)}#r(e,t,n,r,i){let a=this.uiLanguage,o=e===oy,s=this.#t,c=s.picked,l=this.#o(e),u=o?`ui.allSorted`:`ui.emptyGroup`;return x`<div
      class="zone"
      part=${o?`unsorted`:`group`}
      role="group"
      aria-labelledby="zone-${r}"
      data-zone=${e}
      data-palette=${i??C}
      ?data-target=${c!==null&&s.target===e}
      ?data-over=${s.dragging!==null&&s.over===e}
    >
      <div class="label" part="label" id="zone-${r}">
        ${o?x`<span lang=${a.lang} dir=${a.dir}>${l}</span>`:x`<slot data-category=${e}></slot>`}
      </div>
      ${t.length===0?x`<p class="note"><span lang=${a.lang} dir=${a.dir}>${this.t(u)}</span></p>`:x`<div class="cards">
              ${ty(t,e=>e,e=>this.#i(e,n.get(e)??0))}
            </div>`}
      ${c!==null&&!this.disabled&&this.#a(c)!==e?x`<button
              type="button"
              class="drop"
              part="drop"
              lang=${a.lang}
              dir=${a.dir}
              aria-label=${this.t(`ui.dropLabel`,{group:l})}
              @click=${()=>s.put(e)}
            >
              ${this.t(`ui.drop`)}
            </button>`:C}
    </div>`}#i(e,t){let n=this.uiLanguage,r=this.#a(e),i=Object.keys(this.feedback?.slots??{}).length>0,a=r===oy?i?`empty`:null:this.slotVerdict(e),o=this.solution?.[e],s=o!==void 0&&o!==r?o:null,c=this.#t,l=c.picked===e,u=[this.disabled?``:`instructions`,a===null?``:`verdict-${t}`,s===null?``:`solution-${t}`].filter(e=>e!==``).join(` `),d=this.contentLang;return x`<div
      class="card chip astl-box astl-ring"
      part="card"
      data-card=${e}
      data-verdict=${Y(a??void 0)}
      ?data-picked=${l}
      ?data-dragging=${c.dragging===e}
    >
      <button
        type="button"
        class="card-button"
        data-card=${e}
        aria-pressed=${l?`true`:`false`}
        aria-describedby=${u===``?C:u}
        ?disabled=${this.disabled}
        @click=${t=>c.click(t,e)}
        @keydown=${t=>c.keydown(t,e)}
        @pointerdown=${t=>c.pointerdown(t,e)}
        @touchmove=${c.touchmove}
      >
        ${l?cy:C}<span class="text"><slot data-card=${e}></slot></span>
      </button>
      ${this.renderVerdict(a,{hiddenWord:!0,id:`verdict-${t}`})}
      ${s===null?C:x`<p class="mark-row astl-solution" part="solution" id="solution-${t}" data-category=${s} lang=${n.lang} dir=${n.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
              <bdi lang=${Y(d===``?void 0:d)}>${this.#o(s)}</bdi>
            </p>`}
    </div>`}updated(){let e=this.#e;e!==null&&(this.#e=null,this.renderRoot.querySelector(`button.card-button[data-card="${CSS.escape(e)}"]`)?.focus())}#a(e){return this.placed.get(e)??oy}#o(e){return e===oy?this.t(`ui.unsorted`):ly(this.categories.find(t=>t.id===e))}#s(e,t){let n=this.#a(e),r=this.cards.filter(e=>!this.placed.has(e.id)).map(e=>e.id),i=this.renderRoot.activeElement!==null,a=new Map(this.placed);a.delete(e),t!==oy&&a.set(e,t),this.placed=a,this.emitChange({[e]:t}),i&&(this.#e=(n===oy?r[r.indexOf(e)+1]:void 0)??e)}#c(e,t,n){let r=this.cards,i=this.placed,a=e===`put`?n===oy?`unsort`:`drop`:e;return this.t(`ui.announce.${a}`,{card:ly(r.find(e=>e.id===t)),group:this.#o(n),count:n===oy?r.length-i.size:[...i.values()].filter(e=>e===n).length,placed:i.size,total:r.length})}#l(e){if(this.#t.picked===null||this.disabled)return;let t=e.composedPath(),n=t.slice(0,t.indexOf(e.currentTarget));if(n.some(e=>e instanceof HTMLButtonElement||e instanceof HTMLAnchorElement))return;let r=n.find(e=>e instanceof HTMLElement&&e.dataset.zone!==void 0);r!==void 0&&this.#t.put(r.dataset.zone??oy)}#u(e,t){for(let n of this.renderRoot.querySelectorAll(`[data-zone]`)){let r=n.getBoundingClientRect();if(e>=r.left&&e<=r.right&&t>=r.top&&t<=r.bottom)return n.dataset.zone??null}return null}},fy={manifest:_f,element:dy,messages:iy},py=S`
  .option {
    hyphens: auto;
  }
  input {
    appearance: none;
    flex: none;
    box-sizing: border-box;
    display: grid;
    place-content: center;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    margin: 0;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: 50%;
    background: var(--astl-surface);
    color: var(--astl-on-accent);
    font: inherit;
    cursor: inherit;
  }
  input:checked {
    border-color: var(--astl-selected);
    background: var(--astl-selected);
  }
  input[type='radio']:checked::before {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: 50%;
    background: currentColor;
  }
  @media (forced-colors: active) {
    input {
      appearance: auto;
    }
  }
  .option[data-selected] {
    border-color: var(--astl-selected);
    background: var(--astl-selected-soft);
  }
  .option[data-selected]::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: var(--astl-selected-bar);
    background: var(--astl-selected);
  }
`,my=`astl.choice`,hy=[{namespace:my,locale:`en`,messages:Lf},{namespace:my,locale:`pl`,messages:Rf}],gy=E({ChoiceElement:()=>vy,choiceElement:()=>yy}),_y=e=>[...e.querySelectorAll(`img`)].map(e=>e.alt).join(` `).trim(),vy=class extends Q{static manifest=Pf;static messages=hy;static shadowRootOptions={...T.shadowRootOptions,delegatesFocus:!0,slotAssignment:`manual`};static properties={selected:{state:!0}};static styles=[S`
      :host {
        --astl-choice-indent: calc(2 * var(--astl-space-3) + 1.25rem);
      }
      .options {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,S`
      .option {
        position: relative;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: 'label verdict' 'mark mark';
        align-items: start;
        column-gap: var(--astl-space-2);
        padding-inline-end: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
      }
    `,S`
      :host([variant='cards']) .options {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
        gap: var(--astl-space-3);
      }
      :host([variant='cards']) ::slotted(astl-option) {
        --astl-picture-display: block;
      }
      :host([variant='cards']) .option {
        grid-template-rows: 1fr auto;
        border-radius: var(--astl-radius-l);
      }
      :host([variant='cards']) label {
        align-self: stretch;
        padding-block: var(--astl-space-3);
      }
      :host([variant='cards']) .option > .astl-verdict {
        margin-block-start: var(--astl-space-3);
      }
      @container (inline-size >= 26.75rem) {
        :host([variant='cards']) label {
          min-block-size: calc(2 * var(--astl-target-min));
        }
      }
    `,S`
      .option[data-selected] .text {
        font-weight: var(--astl-selected-weight);
      }
      label {
        grid-area: label;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-3);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-2);
        padding-inline-start: var(--astl-space-3);
        cursor: pointer;
      }
    `,S`
      .option input {
        margin-block-start: calc((1lh - 1.25rem) / 2);
      }
      input[type='checkbox'] {
        border-radius: min(var(--astl-radius-s), 0.375rem);
      }
      input[type='checkbox']:checked::before {
        content: '';
        inline-size: 0.8rem;
        block-size: 0.8rem;
        background: currentColor;
        clip-path: polygon(12% 50%, 0 63%, 38% 100%, 100% 22%, 86% 9%, 38% 72%);
      }
      input:disabled,
      input:disabled + .text {
        cursor: default;
      }
      .text {
        flex: 1;
        min-inline-size: 0;
      }
      .option > .astl-verdict {
        grid-area: verdict;
        block-size: 1lh;
        margin-block-start: var(--astl-space-2);
      }
      .mark-row {
        grid-area: mark;
        padding-block-end: var(--astl-space-2);
        padding-inline-start: var(--astl-choice-indent);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,py,$];constructor(){super(),this.selected=new Set}get multiple(){return this.booleanAttribute(`multiple`)}get options(){let e=this.childElements(`astl-option`);return this.booleanAttribute(`shuffle`)?this.shuffled(e):e}get slotIds(){return this.id===``?[]:this.multiple?this.options.map(e=>e.id):[this.id]}getAnswers(){if(this.id===``)return{};if(this.multiple)return Object.fromEntries([...this.selected].map(e=>[e,Me]));let[e]=this.selected;return e===void 0?{}:{[this.id]:e}}setAnswers(e){let t=new Set(this.options.map(e=>e.id)),n=new Set(this.selected);if(this.multiple)for(let[r,i]of Object.entries(e))t.has(r)&&(i===`true`?n.add(r):n.delete(r));else{let r=e[this.id];if(r===void 0)return;n.clear(),t.has(r)&&n.add(r)}this.selected=n}units(){return{answered:+(this.selected.size>0),total:1}}render(){let e=this.multiple,t=this.uiLanguage;return x`<fieldset part="choice">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${t.lang}><bdi>${this.t(e?`ui.multiple`:`ui.single`)}</bdi></span>
      </legend>
      <div class="options">
        ${ty(this.options,e=>e.id,(t,n)=>this.#e(t,n,e))}
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`}#e(e,t,n){let r=e.id,i=this.selected.has(r),a=i?this.slotVerdict(n?r:this.id):null,o=this.solution,s=o!==null&&(n?o[r]===`true`:o[this.id]===r),c=s&&a!==`correct`,l=this.uiLanguage,u=[a===null?``:`verdict-${t}`,c?`solution-${t}`:``].filter(e=>e!==``).join(` `),d=(e.textContent??``).trim()===``?_y(e):``;return x`<div
      class="option astl-box astl-ring"
      part="option"
      data-verdict=${Y(a??void 0)}
      ?data-selected=${i}
      ?data-solution=${s}
    >
      <label>
        <input
          part="control"
          type=${n?`checkbox`:`radio`}
          name="choice"
          value=${r}
          .checked=${Gd(i)}
          ?disabled=${this.disabled}
          aria-label=${d===``?C:d}
          aria-describedby=${u===``?C:u}
          @change=${e=>this.#t(r,e.target.checked)}
        />
        <span class="text"><slot data-option=${r}></slot></span>
      </label>
      ${this.renderVerdict(a,{hiddenWord:!0,id:`verdict-${t}`})}
      ${c?x`<p class="mark-row astl-solution" part="solution" id="solution-${t}" lang=${l.lang} dir=${l.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solutionMark`)}</span>
            </p>`:C}
    </div>`}#t(e,t){if(!this.disabled){if(this.multiple){let n=new Set(this.selected);t?n.add(e):n.delete(e),this.selected=n,this.emitChange({[e]:t?Me:``})}else t&&(this.selected=new Set([e]),this.emitChange({[this.id]:e}))}}},yy={manifest:Pf,element:vy,messages:hy},by=`astl.crossword`,xy=[{namespace:by,locale:`en`,messages:tp},{namespace:by,locale:`pl`,messages:np}],Sy=E({CrosswordElement:()=>Ey,crosswordElement:()=>Dy}),Cy=/^\p{L}$/u,wy=e=>e===`across`?`down`:`across`,Ty=e=>[e.textContent??``,...[...e.querySelectorAll(`img`)].map(e=>e.alt)].join(` `).replace(/\s+/g,` `).trim(),Ey=class extends Q{static manifest=Qf;static messages=xy;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={letters:{state:!0},direction:{state:!0}};static styles=[S`
      .board {
        --astl-cw-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset) + var(--astl-outline-width));
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--astl-space-4);
      }
      .field {
        flex: 0 1 calc(var(--astl-cw-columns) * 2.75rem + 2 * var(--astl-cw-edge));
        min-inline-size: 0;
        max-inline-size: 100%;
        container-type: inline-size;
      }
      .grid {
        --astl-cw-cell: clamp(2rem, (100cqi - 2 * var(--astl-cw-edge)) / var(--astl-cw-columns), 2.75rem);
        display: grid;
        grid-template-columns: repeat(var(--astl-cw-columns), var(--astl-cw-cell));
        grid-auto-rows: var(--astl-cw-cell);
        inline-size: max-content;
        padding: var(--astl-cw-edge);
      }
      .cell {
        position: relative;
        box-sizing: border-box;
        margin-block-end: calc(-1 * var(--astl-outline-width));
        margin-inline-end: calc(-1 * var(--astl-outline-width));
        border: var(--astl-outline-width) solid var(--astl-outline);
        background: var(--astl-surface);
      }
      .cell[data-word] {
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 calc(var(--astl-selected-bar) / 2) var(--astl-selected);
      }
      .cell[data-verdict] {
        z-index: 1;
      }
      .cell:focus-within {
        z-index: 2;
      }
      .cell > input {
        box-sizing: border-box;
        inline-size: 100%;
        block-size: 100%;
        margin: 0;
        padding: calc(var(--astl-size-small) + 1px) 0 0;
        border: 0;
        background: none;
        color: var(--astl-ink);
        font: inherit;
        font-size: min(var(--astl-cw-cell) * 0.5, var(--astl-cw-cell) - var(--astl-size-small) - 4px);
        font-weight: 600;
        line-height: 1;
        text-align: center;
        caret-color: transparent;
        cursor: pointer;
        scroll-margin: var(--astl-cw-edge);
      }
      .cell > input::selection {
        background: none;
      }
      .number,
      .cell > .astl-verdict {
        position: absolute;
        line-height: 1;
        pointer-events: none;
      }
      .number {
        inset-block-start: 1px;
        inset-inline-start: 2px;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .cell > .astl-verdict {
        inset-block-start: 1px;
        inset-inline-end: 1px;
        font-size: min(0.875rem, var(--astl-cw-cell) * 0.4);
      }
    `,S`
      .field {
        overflow-x: auto;
        background:
          linear-gradient(to right, var(--astl-surface) 40%, transparent) left / 2rem 100% no-repeat local,
          linear-gradient(to left, var(--astl-surface) 40%, transparent) right / 2rem 100% no-repeat local,
          radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            left / 0.75rem 100% no-repeat scroll,
          radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            right / 0.75rem 100% no-repeat scroll;
        scrollbar-color: var(--astl-outline) transparent;
      }
    `,S`
      .current {
        margin-block: 0 var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border-inline-start: var(--astl-focus-width) solid var(--astl-selected);
        border-radius: var(--astl-radius-m);
        background: var(--astl-selected-soft);
        font-weight: 600;
      }
      .clues {
        flex: 1 1 16rem;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .title {
        margin: 0;
        font-weight: 600;
      }
      ol {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .entry {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        border: var(--astl-outline-width) solid transparent;
        border-radius: var(--astl-radius-m);
      }
      .entry[data-current] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .entry[data-current]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .entry[data-crossing] {
        border-color: var(--astl-outline);
      }
      .entry > button {
        flex: 1 1 12rem;
        display: flex;
        align-items: baseline;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .entry .num {
        flex: none;
        min-inline-size: 1.5em;
        font-weight: 700;
      }
      .entry .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .entry .length {
        color: var(--astl-ink-muted);
        white-space: nowrap;
      }
      .entry > .astl-verdict {
        padding-inline-end: var(--astl-space-3);
      }
      .entry > .astl-solution {
        flex-basis: 100%;
        padding-inline: var(--astl-space-3);
        padding-block-end: var(--astl-space-2);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,$];#e=null;#t=null;#n=!1;#r;#i;constructor(){super(),this.letters=new Map,this.direction=`across`;let e=this;this.#r=new Jd(this,{count:()=>this.#s*this.#c,item:e=>this.renderRoot.querySelector(`input[data-cell="${e}"]`),axis:`grid`,get columns(){return e.#c}}),this.#i=new Jd(this,{count:()=>this.#l.length,item:e=>this.renderRoot.querySelector(`button[data-index="${e}"]`),axis:`block`})}get slotIds(){return[...this.#u.slots.values()]}get groupIds(){return this.#l.map(e=>e.id)}getAnswers(){return Object.fromEntries(this.letters)}setAnswers(e){let t=new Map(this.letters);for(let n of this.slotIds){let r=e[n];if(r===void 0)continue;t.delete(n);let i=this.#g(r.trim().normalize(`NFC`));Cy.test(i)&&t.set(n,i)}this.letters=t}units(){let e=this.#l;return{answered:e.filter(e=>e.squares.every(e=>this.letters.has(this.#d(e)))).length,total:e.length}}willUpdate(){this.#e=null;let e=this.#l[0];e!==void 0&&!this.#u.slots.has(this.#r.active)&&(this.#r.focus(e.squares[0]??0),this.direction=e.direction)}updated(){this.renderRoot.querySelector(`.board`)?.style.setProperty(`--astl-cw-columns`,`${this.#c}`)}render(){let e=this.uiLanguage,{rows:t,columns:n,words:r}=this.#u,i=this.#f,a=this.#p;return x`<fieldset part="crossword">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang} dir=${e.dir}>${this.t(`ui.hint`)}</span>
      </legend>
      <p class="current" part="current" lang=${e.lang} dir=${e.dir}>${i===null?C:this.#m(i)}</p>
      <div class="board">
        <div class="field">
          <div
            class="grid"
            part="grid"
            role="group"
            aria-label=${this.t(`ui.grid`,{rows:t,columns:n})}
            aria-describedby="instructions"
            @keydown=${this.#k}
            @input=${this.#O}
            @focusin=${this.#T}
            @pointerdown=${this.#E}
            @click=${this.#D}
          >
            ${Array.from({length:t*n},(e,t)=>this.#a(t,i))}
          </div>
        </div>
        <div class="clues" part="clues" role="group" aria-label=${this.t(`ui.clues`)} lang=${e.lang} dir=${e.dir}>
          ${[`across`,`down`].map(e=>{let t=r.filter(t=>t.direction===e);return t.length===0?C:x`<p class="title" id="title-${e}">${this.t(`ui.${e}`)}</p>
                  <ol role="list" aria-labelledby="title-${e}">
                    ${t.map(e=>this.#o(e,e===i,e===a))}
                  </ol>`})}
        </div>
      </div>
      <span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      ${this.renderGroupVerdict()}
    </fieldset>`}#a(e,t){let n=this.#u.slots.get(e);if(n===void 0)return x`<span aria-hidden="true"></span>`;let r=this.#u.through.get(e)??{},i=r[this.direction]??r[wy(this.direction)],a=[r.across,r.down].find(t=>t?.squares[0]===e),o=this.#v(e),s=i===void 0?``:this.#h(i,e);return x`<span
      class="cell astl-box astl-ring"
      part="cell"
      data-verdict=${Y(o??void 0)}
      ?data-word=${t?.squares.includes(e)??!1}
    >
      ${a===void 0?C:x`<span class="number" part="number" aria-hidden="true">${a.number}</span>`}
      <input
        type="text"
        data-cell=${e}
        tabindex=${this.#r.tabIndex(e)}
        lang=${Y(this.contentLang||void 0)}
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="next"
        aria-label=${s}
        aria-invalid=${o===`incorrect`?`true`:C}
        aria-describedby=${Y(o===null?void 0:`verdict-${e}`)}
        ?readonly=${this.disabled}
        .value=${Gd(this.letters.get(n)??``)}
      />
      ${o===null?C:this.renderVerdict(o,{hiddenWord:!0,id:`verdict-${e}`})}
    </span>`}#o(e,t,n){let r=this.uiLanguage,i=this.#l.indexOf(e),a=this.#_(e),o=this.#y(e),s=[a===null?``:`clue-verdict-${i}`,o===null?``:`solution-${i}`];return x`<li
      class="entry astl-box astl-ring"
      part="clue"
      id=${e.id}
      data-verdict=${Y(a??void 0)}
      ?data-current=${t}
      ?data-crossing=${n}
    >
      <button
        type="button"
        data-index=${i}
        tabindex=${this.#i.tabIndex(i)}
        aria-current=${t?`true`:C}
        aria-describedby=${s.filter(Boolean).join(` `)||C}
        @click=${()=>this.#x(e)}
        @keydown=${e=>this.#i.keydown(e)}
      >
        <span class="num">${e.number}</span>
        <span class="text"
          ><span lang=${Y(this.contentLang||void 0)}><slot data-word=${e.id}></slot></span>
          <span class="length">${this.t(`ui.length`,{length:e.squares.length})}</span></span
        >
        ${n?x`<span class="astl-vh">, ${this.t(`ui.crossing`)}</span>`:C}
      </button>
      ${a===null?C:this.renderVerdict(a,{hiddenWord:!0,id:`clue-verdict-${i}`})}
      ${o===null?C:x`<p class="astl-solution" part="solution" id="solution-${i}" lang=${r.lang} dir=${r.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
              <bdi lang=${Y(this.contentLang||void 0)}>${o}</bdi>
            </p>`}
    </li>`}get#s(){return this.numberAttribute(`rows`)??0}get#c(){return this.numberAttribute(`columns`)??0}get#l(){return this.#u.words}get#u(){if(this.#e!==null)return this.#e;let e=this.#s,t=this.#c,n=this.childElements(`astl-crossword-word`).map(n=>{let r={row:Number(n.getAttribute(`row`)),column:Number(n.getAttribute(`column`)),direction:n.getAttribute(`direction`)===`down`?`down`:`across`,length:Number(n.getAttribute(`length`))},i=Xf(r).filter(([n,r])=>n>=0&&n<e&&r>=0&&r<t).map(([e,n])=>e*t+n);return{id:n.id,el:n,number:Number(n.getAttribute(`number`)),direction:r.direction,squares:i}}),r=new Map;for(let e of n)for(let t of e.squares)r.set(t,{...r.get(t),[e.direction]:e});let i=(this.getAttribute(`cells`)??``).split(` `).filter(Boolean),a=[...r.keys()].sort((e,t)=>e-t),o=new Map(a.flatMap((e,t)=>i[t]===void 0?[]:[[e,i[t]]]));return this.#e={rows:e,columns:t,words:n,slots:o,through:r},this.#e}#d(e){return this.#u.slots.get(e)??``}get#f(){let e=this.#u.through.get(this.#r.active)??{};return e[this.direction]??e[wy(this.direction)]??null}get#p(){let e=this.#u.through.get(this.#r.active)??{},t=this.#f;return t===null?null:e[wy(t.direction)]??null}#m(e){let{number:t,direction:n}=e;return this.t(`ui.current`,{number:t,direction:n,length:e.squares.length,clue:Ty(e.el)})}#h(e,t){let{number:n,direction:r,squares:i}=e;return this.t(`ui.cell`,{number:n,direction:r,position:i.indexOf(t)+1,length:i.length})}#g(e){try{return e.toLocaleUpperCase(this.contentLang||void 0)}catch{return e.toUpperCase()}}#_(e){let t=this.feedback;if(t===null)return null;let n=t.groups?.[e.id];return n===void 0?t.group===null?null:e.squares.every(e=>!this.letters.has(this.#d(e)))?`empty`:Object.keys(t.slots).length===0?null:e.squares.every(e=>t.slots[this.#d(e)]===`correct`)?`correct`:`incorrect`:n}#v(e){let t=this.#d(e);return this.letters.has(t)?this.slotVerdict(t):null}#y(e){let t=this.solution;if(t===null)return null;let n=e.squares.map(e=>t[this.#d(e)]??``);return n.every((t,n)=>t===this.letters.get(this.#d(e.squares[n]??-1)))?null:n.join(``)}#b(e,t=this.direction){let n=this.#u.through.get(e)??{};this.direction=n[t]===void 0?wy(t):t,this.#r.focus(e);let r=this.#f;r!==null&&r.id!==this.#t&&(this.#t=r.id,this.announce(this.#m(r)))}#x(e){let t=e.squares.find(e=>!this.letters.has(this.#d(e)));this.#b(t??e.squares[0]??0,e.direction)}#S(e){let t=this.#f?.squares??[];return t[t.indexOf(this.#r.active)+e]??null}#C(e,t){let n=this.#d(e);if((this.letters.get(n)??``)===t)return;let r=new Map(this.letters);t===``?r.delete(n):r.set(n,t),this.letters=r,this.emitChange({[n]:t})}#w(e){let t=e.target.dataset.cell;return t===void 0?null:Number(t)}#T(e){let t=this.#w(e);t!==null&&(e.target.select(),(t!==this.#r.active||this.#f?.id!==this.#t)&&this.#b(t))}#E(e){let t=this.#w(e);this.#n=t===this.#r.active&&this.shadowRoot?.activeElement===e.target}#D(e){let t=this.#w(e);t!==null&&this.#n&&(this.#n=!1,this.#b(t,wy(this.direction)))}#O(e){let t=this.#w(e);if(t===null||this.disabled)return;let n=e.target;if(e.inputType.startsWith(`delete`)){this.#C(t,``);return}let r=[...(e.data??n.value).normalize(`NFC`)].reverse().find(e=>Cy.test(e));r!==void 0&&this.#C(t,this.#g(r)),n.value=this.letters.get(this.#d(t))??``;let i=r===void 0?null:this.#S(1);i!==null&&this.#b(i,this.#f?.direction)}#k(e){let t=this.#w(e);if(t===null||e.altKey||e.ctrlKey||e.metaKey)return;let n=e.key;if(n===`Tab`||n===`Enter`){let t=this.#f,r=this.#l[(t===null?-1:this.#l.indexOf(t))+(e.shiftKey?-1:1)];if(r===void 0&&n===`Tab`)return;e.preventDefault(),r!==void 0&&this.#x(r)}else if(n===` `)e.preventDefault(),this.#b(t,wy(this.direction));else if(n===`Backspace`){if(e.preventDefault(),this.disabled)return;let n=this.#S(-1);this.letters.has(this.#d(t))||n===null?this.#C(t,``):(this.#C(n,``),this.#b(n,this.#f?.direction))}else this.#A(e,t)}#A(e,t){let n=Kd(e,`inline`,this),r=Kd(e,`block`,this);if(n===0&&r===0)return;e.preventDefault();let i=n===0?`down`:`across`,a=this.#u.through.get(t)??{};if(i!==this.direction&&a[i]!==void 0){this.#b(t,i);return}let{rows:o,columns:s,slots:c}=this.#u,[l,u]=[Math.floor(t/s),t%s];for(;;){if(l+=r,u+=n,l<0||l>=o||u<0||u>=s)return;if(c.has(l*s+u))break}this.#b(l*s+u,i)}},Dy={manifest:Qf,element:Ey,messages:xy},Oy=[Yl,Xl,S`
    :host {
      display: inline;
    }
    :host([hidden]) {
      display: none;
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: calc(-1px - var(--astl-focus-width));
    }
  `,S`
    .field {
      margin-inline-end: 0.2em;
      white-space: nowrap;
    }
    .control {
      box-sizing: border-box;
      min-block-size: 1.75em;
      margin-block: 0.125em;
      margin-inline: 0;
      padding-block: 0;
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-s);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      line-height: 1.4;
      text-overflow: ellipsis;
      vertical-align: baseline;
    }
    textarea.control {
      min-block-size: 0;
      resize: none;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    @supports not (field-sizing: content) {
      textarea.control {
        overflow-y: auto;
      }
    }
  `,S`
    .control::placeholder {
      color: var(--astl-ink-muted);
      opacity: 1;
    }
    .control[readonly] {
      cursor: default;
    }
    .control[readonly]:not([data-verdict]) {
      border-color: transparent;
      border-block-end-color: var(--astl-outline);
      border-radius: 0;
      background: transparent;
    }
    .control[data-verdict] {
      border-color: var(--astl-verdict-color);
      border-style: var(--astl-verdict-border);
      background: var(--astl-verdict-soft);
    }
  `,S`
    .field > .astl-verdict {
      padding-inline-start: var(--astl-space-1);
      vertical-align: middle;
    }
    .solution {
      margin-inline-start: var(--astl-space-1);
      color: var(--astl-ink);
      font-weight: 600;
      overflow-wrap: anywhere;
      hyphens: auto;
    }
    .solution > .astl-verdict-icon {
      margin-inline-end: 0.15em;
      color: var(--astl-success);
      vertical-align: -0.15em;
    }
  `],ky=`astl.drop`,Ay=[{namespace:ky,locale:`en`,messages:Tp},{namespace:ky,locale:`pl`,messages:Ep}],jy=E({DropElement:()=>Py,dropElement:()=>Fy}),My=String.fromCodePoint(8288),Ny=e=>(e?.textContent??``).replace(/\s+/g,` `).trim(),Py=class extends jd{static manifest=Sp;static messages=Ay;static styles=[S`
      .field.verdict {
        --astl-drop-icon: calc(1.1em + var(--astl-space-1));
      }
      .field > .control {
        min-inline-size: max(var(--astl-target-min), 5em);
        max-inline-size: calc(100% - var(--astl-drop-icon, 0px) - 0.2em);
        padding-inline: var(--astl-space-2);
        border-radius: var(--astl-radius-m);
        white-space: normal;
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        transition: translate var(--astl-duration-fast);
      }
      .control:disabled {
        cursor: default;
      }
      .field > .control:empty::before {
        content: '\\200b';
      }
    `,S`
      .field > .control:disabled:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
    `,S`
      .control[aria-pressed='true'] {
        border-width: var(--astl-focus-width);
        border-inline-start-width: max(var(--astl-focus-width), var(--astl-selected-bar));
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .control[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .control[data-dragging] {
        position: relative;
        z-index: 1;
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
        transition: none;
        pointer-events: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .control {
          transition: none;
        }
      }
    `,Oy];get bank(){let e=this.getAttribute(`bank`),t=e&&this.isConnected?this.getRootNode().getElementById(e):null;return t?.localName===`astl-word-bank`?t:null}get word(){return this.value}get number(){return this.context.number}place(e){this.updateValue(e),this.bank?.requestUpdate()}setAnswers(e){let t=e[this.id];t!==void 0&&(this.value=this.#e(t)===void 0?``:t,this.bank?.pick.reset())}#e(e){if(e!==``)return[...this.bank?.children??[]].find(t=>t.localName===`astl-word`&&t.id===e)}render(){let e=this.bank,t=e?.pick,n=this.#e(this.value),r=this.verdict,i=r===`correct`?void 0:this.#e(this.solutionValue??``),a=this.uiLanguage,{number:o}=this.context,s=o>0?this.t(`ui.name`,{n:o}):this.t(`ui.namePlain`),c=n?this.t(`ui.label`,{name:s,word:Ny(n)}):this.t(`ui.labelEmpty`,{name:s}),l=[r===null?``:`verdict`,i===void 0?``:`solution`].filter(e=>e!==``).join(` `),u=t!==void 0&&(t.over??(t.picked===null?null:t.target))===this.id,d=this.contentLang;return x`<span class=${r===null?`field`:`field verdict`}
        ><button
          type="button"
          class="control chip"
          part="drop"
          data-word=${this.value}
          data-verdict=${Y(r??void 0)}
          ?data-target=${u}
          ?data-dragging=${t?.dragging===this.id}
          lang=${Y(d===``?void 0:d)}
          aria-pressed=${t?.picked===this.id?`true`:`false`}
          aria-label=${c}
          aria-describedby=${l===``?C:l}
          ?disabled=${this.disabled}
          @click=${t=>e?.activate(this,t)}
          @keydown=${e=>t?.keydown(e,this.id)}
          @pointerdown=${e=>n&&t?.pointerdown(e,this.id)}
          @touchmove=${t?.touchmove}
        >${n===void 0?C:x`<span part="word" lang=${Y(n.closest(`[lang]`)?.getAttribute(`lang`)??void 0)}
                  >${[...n.childNodes].map(e=>e.cloneNode(!0))}</span
                >`}</button
        >${r===null?C:Ql(r,(e,t)=>this.t(e,t),{hiddenWord:!0,id:`verdict`,part:`verdict`,...a})}</span
      >${i===void 0?C:x`<span class="solution" part="solution" id="solution" data-word=${i.id}
              >${X(`correct`)}<span class="astl-vh" lang=${a.lang} dir=${a.dir}
                >${this.t(`ui.solution`,{answer:Ny(i)})}</span
              ><span aria-hidden="true">${Ny(i)}</span></span
            >`}${My}`}},Fy={manifest:Sp,element:Py,messages:Ay},Iy=`astl.flash-cards`,Ly=[{namespace:Iy,locale:`en`,messages:Bp},{namespace:Iy,locale:`pl`,messages:Vp}],Ry=E({FlashCardsElement:()=>By,flashCardsElement:()=>Vy}),zy=e=>e instanceof HTMLImageElement?` ${e.alt} `:e.nodeType===Node.TEXT_NODE?e.textContent??``:[...e.childNodes].map(zy).join(``),By=class extends Q{static manifest=Lp;static messages=Ly;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={current:{state:!0},back:{state:!0}};static styles=[S`
      .deck {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .hint {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
      button {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        min-inline-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        cursor: pointer;
      }
      .nav > button {
        flex: 1 1 auto;
        font-size: var(--astl-size-ui);
        font-weight: 600;
        white-space: nowrap;
      }
      .nav {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: var(--astl-space-2);
      }
    `,S`
      .card {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        inline-size: 100%;
        min-block-size: 12rem;
        padding: var(--astl-space-4);
        border-radius: var(--astl-radius-l);
      }
      .card[data-side='back'] {
        border-color: var(--astl-accent);
        background: var(--astl-accent-soft);
      }
      .side {
        align-self: flex-start;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
        font-weight: 600;
        text-align: start;
      }
      .face {
        flex: 1;
        display: grid;
        place-items: center;
        font-size: 1.5rem;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
    `,$];constructor(){super(),this.current=0,this.back=!1}get slotIds(){return[]}getAnswers(){return{}}setAnswers(){}units(){return{answered:0,total:0}}#e(e){let t=e?`astl-back`:`astl-front`;return Array.from(this.children).filter(e=>e.localName===t)}#t(){let e=this.#e(!1).length,t=this.#e(this.back)[this.current],n=this.t(`ui.card`,{n:this.current+1,total:e,side:this.back?`back`:`front`}),r=t===void 0?``:zy(t).replace(/\s+/g,` `).trim();return{total:e,element:t,caption:n,name:this.t(`ui.name`,{card:n,text:r})}}render(){let{total:e,caption:t,name:n}=this.#t(),r=this.uiLanguage;return x`<div class="deck" part="flash-cards" @keydown=${this.#i}>
      <p class="hint" id="hint" lang=${r.lang} dir=${r.dir}>${this.t(`ui.hint`,{total:e})}</p>
      <button
        type="button"
        class="card"
        part="card"
        data-side=${this.back?`back`:`front`}
        lang=${r.lang}
        aria-label=${n}
        aria-describedby="hint"
        @click=${this.#n}
      >
        <span class="side" part="side" dir=${r.dir}>${t}</span>
        <span class="face" lang=${this.contentLang||C}><slot></slot></span>
      </button>
      ${e>1?x`<div class="nav" part="nav" lang=${r.lang} dir=${r.dir}>
              <button type="button" part="previous" @click=${()=>this.#r(-1)}>${this.t(`ui.previous`)}</button>
              <button type="button" part="next" @click=${()=>this.#r(1)}>${this.t(`ui.next`)}</button>
            </div>`:C}
    </div>`}updated(){let{element:e}=this.#t();this.renderRoot.querySelector(`slot`)?.assign(...e===void 0?[]:[e])}#n(){this.back=!this.back;let e=Number.parseFloat(getComputedStyle(this).getPropertyValue(`--astl-duration-normal`));e>0&&this.renderRoot.querySelector(`.card`)?.animate({transform:[`perspective(60rem) rotateY(90deg)`,`none`]},{duration:e,easing:`ease-out`}),this.announce(this.#t().name)}#r(e){let t=this.#e(!1).length;this.current=(this.current+e+t)%t,this.back=!1,this.announce(this.#t().name)}#i(e){let t=Kd(e,`inline`,this);t===0||this.#e(!1).length<2||(e.preventDefault(),this.#r(t))}},Vy={manifest:Lp,element:By,messages:Ly},Hy=`astl.gap`,Uy=[{namespace:Hy,locale:`en`,messages:Qp},{namespace:Hy,locale:`pl`,messages:$p}],Wy=E({GapElement:()=>Xy,gapElement:()=>Zy}),Gy=40,Ky=500,qy=8,Jy=Te(Array.from({length:Gy},(e,t)=>`:host([size="${t+1}"]) { --astl-gap-chars: ${t+1}; }`).join(`
`)),Yy=`⁠`,Xy=class extends jd{static manifest=Yp;static messages=Uy;static shadowRootOptions={...T.shadowRootOptions,delegatesFocus:!0};static styles=[S`
      :host {
        --astl-gap-chars: ${qy};
        --astl-gap-edges: calc(2 * var(--astl-space-2, 0px) + 2 * var(--astl-outline-width, 0px));
        --astl-gap-icon: 0px;
        --astl-gap-tail: 1ch;
      }
      .field.verdict {
        --astl-gap-icon: calc(1.1em + var(--astl-space-1));
      }
    `,S`
      .control {
        min-inline-size: min(
          calc(var(--astl-gap-chars) * 1ch + var(--astl-gap-edges)),
          calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail))
        );
        max-inline-size: min(
          calc(${Gy}ch + var(--astl-gap-edges)),
          calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail))
        );
        padding-inline: var(--astl-space-2);
        field-sizing: content;
      }
    `,S`
      :host([variant='resizable']) .control {
        max-inline-size: calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail));
      }
    `,S`
      textarea.control {
        overflow: hidden;
        vertical-align: bottom;
      }
      .control[data-verdict='partial'] {
        border-width: var(--astl-focus-width);
      }
    `,Jy,Oy];render(){let e=this.verdict,t=e===`correct`?null:this.solutionValue,{number:n}=this.context,r=this.uiLanguage,i=n>0?this.t(`ui.label`,{n}):this.t(`ui.labelPlain`),a=[e===null?``:`verdict`,t===null?``:`solution`].filter(e=>e!==``).join(` `),o={lang:this.contentLang||void 0,describedBy:a||void 0},s=this.numberAttribute(`size`)??qy,c=this.disabled?x`<textarea
          part="input"
          class="control"
          data-verdict=${Y(e??void 0)}
          rows="1"
          cols=${s}
          maxlength=${Ky}
          lang=${Y(o.lang)}
          spellcheck="false"
          readonly
          aria-label=${i}
          aria-invalid=${e===`incorrect`?`true`:C}
          aria-describedby=${Y(o.describedBy)}
          .value=${Gd(this.value)}
        ></textarea>`:x`<input
          part="input"
          class="control"
          data-verdict=${Y(e??void 0)}
          type="text"
          inputmode=${Y(this.stringAttribute(`type`)===`number`?`decimal`:void 0)}
          size=${s}
          maxlength=${Ky}
          lang=${Y(o.lang)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          aria-label=${i}
          aria-invalid=${e===`incorrect`?`true`:C}
          aria-describedby=${Y(o.describedBy)}
          .value=${Gd(this.value)}
          @input=${e=>this.updateValue(e.target.value)}
        />`;return x`<span class="gap" part="gap"
        ><span class=${e===null?`field`:`field verdict`}
          >${c}${this.renderVerdict(e,{hiddenWord:!0,id:`verdict`})}</span
        >${t===null?C:x`<span class="solution" part="solution" id="solution"
                >${X(`correct`)}<span class="astl-vh" lang=${r.lang} dir=${r.dir}
                  >${this.t(`ui.solution`,{answer:t})}</span
                ><span aria-hidden="true">${t}</span></span
              >`}</span
      >${Yy}`}},Zy={manifest:Yp,element:Xy,messages:Uy},Qy=Nd(class extends Pd{#e={};constructor(e){if(super(e),e.type!==Md.ELEMENT)throw Error(`styles() belongs on an element, not in an attribute or text`)}render(e){return Se}update(e,[t]){let{style:n}=e.element;for(let e of Object.keys(this.#e))Object.hasOwn(t,e)||n.removeProperty(e);for(let[e,r]of Object.entries(t))this.#e[e]!==r&&n.setProperty(e,r);return this.#e={...t},Se}});function $y(e,t){if(t!==null)return t;let n=Number(e.getAttribute(`width`)),r=Number(e.getAttribute(`height`));return n>0&&r>0?n/r:4/3}function eb(e,t,n,r,i={}){let a=e.getAttribute(`src`)??``;return x`<div
    class="picture"
    part="picture"
    dir="ltr"
    role=${i.role??C}
    aria-label=${i.label??C}
    aria-describedby=${i.describedBy??C}
    ${Qy({"aspect-ratio":String(t)})}
  >
    ${a===``?C:x`<img
            class="photo"
            src=${a}
            alt=${i.alt??``}
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            draggable="false"
            @load=${e=>{let t=e.target;t.naturalHeight>0&&n(t.naturalWidth/t.naturalHeight)}}
          />`}${r}
  </div>`}function tb(e){return Object.fromEntries(Object.entries(e).map(([e,t])=>[`--${e}`,`${t}%`]))}function nb(e,t,n){return x`<div class="slide" ${Qy(tb({x:e,y:t}))}><div class="lane">${n}</div></div>`}var rb=S`
  .picture {
    position: relative;
    box-sizing: border-box;
    inline-size: 100%;
    border-radius: var(--astl-radius-m);
    background: var(--astl-canvas);
    user-select: none;
    -webkit-user-select: none;
  }
  .photo {
    position: absolute;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border-radius: inherit;
  }
  .box {
    position: absolute;
    inset-inline-start: var(--x);
    inset-block-start: var(--y);
    inline-size: var(--w);
    block-size: var(--h);
  }
  .point {
    position: absolute;
    inset-inline-start: clamp(calc(var(--size) / 2), var(--x), calc(100% - var(--size) / 2));
    inset-block-start: clamp(calc(var(--size) / 2), var(--y), calc(100% - var(--size) / 2));
    translate: -50% -50%;
  }
  .slide,
  .lane {
    display: flex;
    pointer-events: none;
  }
  .slide {
    position: absolute;
    inset: 0;
    flex-direction: column;
  }
  .slide::before,
  .slide::after,
  .lane::before,
  .lane::after {
    content: '';
    flex-grow: 0;
    flex-shrink: 1;
  }
  .slide::before {
    flex-basis: max(0%, calc(2 * var(--y) - 100%));
  }
  .slide::after {
    flex-basis: max(0%, calc(100% - 2 * var(--y)));
  }
  .lane::before {
    flex-basis: max(0%, calc(2 * var(--x) - 100%));
  }
  .lane::after {
    flex-basis: max(0%, calc(100% - 2 * var(--x)));
  }
  .lane {
    flex: none;
    margin-block: auto;
  }
  .lane > * {
    flex: none;
    max-inline-size: 100%;
    margin-inline: auto;
    pointer-events: auto;
  }
`,ib=`astl.hotspot`,ab=[{namespace:ib,locale:`en`,messages:Em},{namespace:ib,locale:`pl`,messages:Dm}],ob=E({HotspotElement:()=>cb,hotspotElement:()=>lb});function sb({region:e},t){if(e.shape===`rect`)return w`<rect class="shape" width="100" height="100"></rect>`;if(e.shape===`circle`)return w`<ellipse class="shape" cx="50" cy="50" rx="50" ry="50"></ellipse>`;let n=ym(e,t),r=Math.max(n.right-n.left,1e-6),i=Math.max(n.bottom-n.top,1e-6),a=e.points.map(([e,t])=>`${(e-n.left)/r*100},${(t-n.top)/i*100}`);return w`<polygon class="shape" points=${a.join(` `)}></polygon>`}var cb=class extends Q{static manifest=Cm;static messages=ab;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={picked:{state:!0},loaded:{state:!0}};static styles=[S`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: 0;
      }
    `,S`
      .region {
        pointer-events: none;
      }
      .region[data-shape='circle'] {
        inline-size: calc(2 * var(--r));
        block-size: auto;
        aspect-ratio: 1;
        border-radius: 50%;
        translate: 0 -50%;
      }
      .region svg {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
      }
      .shape {
        fill: transparent;
        stroke: transparent;
        stroke-width: calc(2 * var(--astl-outline-width));
        vector-effect: non-scaling-stroke;
        pointer-events: all;
        cursor: pointer;
        touch-action: manipulation;
      }
      .region[data-locked] .shape {
        cursor: default;
      }
      :host([outline]) .region:not([data-locked]) .shape:hover,
      .region:has(:focus-visible) .shape {
        stroke: var(--astl-accent);
      }
      .region[data-solution] .shape {
        stroke: var(--astl-success);
        stroke-width: var(--astl-focus-width);
      }
      .region[data-solution]:not([data-picked]) .shape {
        stroke-dasharray: 2 4;
        stroke-linecap: round;
      }
      .region[data-solution] svg {
        filter: drop-shadow(0 0 1px var(--astl-surface)) drop-shadow(0 0 1px var(--astl-surface));
      }
    `,S`
      .marker,
      .mark {
        --size: 1.75rem;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        inline-size: var(--size);
        block-size: var(--size);
        border: var(--astl-focus-width) solid var(--astl-selected);
        border-radius: 50%;
        background: var(--astl-surface);
        color: var(--astl-selected);
        pointer-events: none;
        z-index: 100;
      }
      .dot {
        inline-size: 0.6rem;
        block-size: 0.6rem;
        border-radius: 50%;
        background: currentColor;
      }
      .marker[data-verdict] {
        background: var(--astl-verdict-soft);
      }
      .marker .astl-verdict-icon,
      .mark .astl-verdict-icon {
        inline-size: 1rem;
        block-size: 1rem;
      }
      .mark {
        border-color: var(--astl-success);
        background: transparent;
      }
      .marker,
      .mark {
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
      }
      @media (forced-colors: active) {
        .shape {
          stroke: transparent;
        }
        :host([outline]) .region:not([data-locked]) .shape:hover,
        .region:has(:focus-visible) .shape,
        .region[data-solution] .shape {
          stroke: Highlight;
        }
        .dot {
          background: CanvasText;
        }
      }
    `,rb,$];constructor(){super(),this.picked=new Set,this.loaded=null}get multiple(){return this.booleanAttribute(`multiple`)}get regions(){return this.childElements(`astl-hotspot-region`)}get slotIds(){return this.id===``?[]:this.regions.map(e=>e.id)}getAnswers(){return this.id===``?{}:Object.fromEntries([...this.picked].map(e=>[e,Me]))}setAnswers(e){let t=new Set(this.regions.map(e=>e.id)),n=new Set(this.picked);for(let[r,i]of Object.entries(e))t.has(r)&&(i===`true`?this.multiple?n.add(r):n=new Set([r]):n.delete(r));this.picked=n}units(){return{answered:+(this.picked.size>0),total:1}}render(){let e=this.uiLanguage,t=this.multiple,n=$y(this,this.loaded),r=this.regions.map((e,t)=>({el:e,index:t,region:gm(t=>e.getAttribute(t))})),i=[...r].sort((e,t)=>xm(t.region,n)-xm(e.region,n)),a=new Map(i.map((e,t)=>[e.el.id,t+1]));return x`<fieldset part="hotspot">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(t?`ui.multiple`:`ui.single`)}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      ${eb(this,n,e=>{this.loaded=e},[...r.map(e=>this.#t(e,n,a.get(e.el.id)??0)),...r.map(e=>this.#n(e))],{role:t?`group`:`radiogroup`,label:this.getAttribute(`alt`)??``,describedBy:this.disabled?void 0:`instructions`})}
      ${this.renderGroupVerdict()}
    </fieldset>`}#e(e){return this.solution?.[e]===`true`&&!this.picked.has(e)}#t(e,t,n){let{el:r,index:i,region:a}=e,o=r.id,s=this.picked.has(o),c=s?this.slotVerdict(o):null,l=this.solution?.[o]===Me,u=r.getAttribute(`label`)?.trim()??``,d=[c===null?``:`verdict-${i}`,this.#e(o)?`solution-${i}`:``].filter(e=>e!==``).join(` `),f=ym(a,t),p=a.shape===`circle`?tb({x:a.x-a.r,y:a.y,r:a.r}):tb({x:f.left,y:f.top,w:f.right-f.left,h:f.bottom-f.top});return x`<div
      class="region box astl-ring"
      part="region"
      data-region=${o}
      data-shape=${a.shape}
      ?data-picked=${s}
      ?data-solution=${l}
      ?data-locked=${this.disabled}
      ${Qy({...p,"z-index":String(n)})}
      @click=${()=>this.#r(o)}
    >
      <input
        class="astl-vh"
        type=${this.multiple?`checkbox`:`radio`}
        name="hotspot"
        value=${o}
        .checked=${Gd(s)}
        ?disabled=${this.disabled}
        aria-label=${u||this.t(`ui.area`,{n:i+1})}
        lang=${u===``?this.uiLanguage.lang:C}
        aria-describedby=${d===``?C:d}
        @click=${e=>{e.stopPropagation(),this.#r(o)}}
        @change=${e=>{e.target.checked&&!this.picked.has(o)&&this.#r(o)}}
        @keyup=${e=>{e.key===` `&&!this.multiple&&s&&(e.preventDefault(),this.#r(o))}}
      />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        ${sb(e,t)}
      </svg>
    </div>`}#n({el:e,index:t,region:n}){let r=e.id,[i,a]=bm(n);if(this.picked.has(r)){let e=this.slotVerdict(r);return x`<span
        class="marker point astl-box"
        part="marker"
        data-marker=${r}
        data-verdict=${Y(e??void 0)}
        ${Qy(tb({x:i,y:a}))}
        >${e===null?x`<span class="dot"></span>`:this.renderVerdict(e,{hiddenWord:!0,id:`verdict-${t}`})}</span
      >`}if(!this.#e(r))return C;let o=this.uiLanguage;return x`<span class="mark point" part="solution" data-mark=${r} ${Qy(tb({x:i,y:a}))}
      ><span class="astl-vh" id="solution-${t}" lang=${o.lang} dir=${o.dir}
        >${this.t(`ui.solution`)}, ${this.t(`ui.missed`)}</span
      ></span
    >`}#r(e){if(this.disabled)return;if(this.picked.has(e)){let t=new Set(this.picked);t.delete(e),this.picked=t,this.emitChange({[e]:``});return}let t=this.multiple?[]:[...this.picked];this.picked=this.multiple?new Set([...this.picked,e]):new Set([e]),this.emitChange({...Object.fromEntries(t.map(e=>[e,``])),[e]:Me})}},lb={manifest:Cm,element:cb,messages:ab},ub=`astl.image-drop`,db=[{namespace:ub,locale:`en`,messages:Um},{namespace:ub,locale:`pl`,messages:Wm}],fb=E({ImageDropElement:()=>_b,imageDropElement:()=>vb}),pb=``,mb=250,hb=w`<path d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,gb=e=>{let t=e?.cloneNode(!0);for(let e of t?.querySelectorAll(`img`)??[])e.replaceWith(` ${e.alt} `);return(t?.textContent??``).replace(/\s+/g,` `).trim()},_b=class extends Q{static manifest=Bm;static messages=db;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={placed:{state:!0},loaded:{state:!0},compact:{state:!0}};static styles=[S`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: 0;
      }
      .tray {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
        touch-action: manipulation;
      }
      .tray-label {
        font-size: var(--astl-size-ui);
        font-weight: 600;
      }
      .note {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .labels {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
    `,S`
      .chip {
        position: relative;
        display: inline-flex;
        align-items: center;
        max-inline-size: 100%;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface-raised);
        color: var(--astl-ink);
        transition:
          translate var(--astl-duration-fast),
          box-shadow var(--astl-duration-fast);
      }
      .chip:has(button:hover:not(:disabled)) {
        background: var(--astl-accent-soft);
      }
      .chip button {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        max-inline-size: 100%;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-2);
        border: 0;
        border-radius: inherit;
        background: transparent;
        color: inherit;
        font: inherit;
        line-height: 1.3;
        text-align: start;
        overflow-wrap: anywhere;
        cursor: grab;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .chip button:disabled {
        cursor: default;
      }
      .chip:not([data-verdict]):has(button:disabled) {
        border-color: var(--astl-line);
      }
      .move {
        flex: none;
        inline-size: 1.1em;
        block-size: 1.1em;
        color: var(--astl-selected);
      }
    `,S`
      .chip[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-selected);
        translate: 0 calc(-1 * var(--astl-space-1));
        font-weight: var(--astl-selected-weight);
      }
      [data-target],
      [data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
      }
      .chip[data-target],
      .tray[data-target],
      .tray[data-over] {
        background: var(--astl-accent-soft);
      }
      .chip[data-dragging] {
        z-index: 200;
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
        transition: none;
        pointer-events: none;
      }
      .chip[data-dragging] button {
        cursor: grabbing;
      }
      fieldset[data-picking] :is(.frame, .tray) {
        cursor: pointer;
      }
      @media (prefers-reduced-motion: reduce) {
        .chip {
          transition: none;
        }
      }
    `,S`
      .frame {
        box-sizing: border-box;
        display: grid;
        place-items: center;
        border: calc(2 * var(--astl-outline-width)) solid var(--astl-group);
        border-radius: var(--astl-radius-s);
        box-shadow:
          0 0 0 var(--astl-outline-width) var(--astl-surface),
          inset 0 0 0 var(--astl-outline-width) var(--astl-surface);
        touch-action: manipulation;
      }
      .frame[data-held] {
        border-color: transparent;
        box-shadow: none;
      }
      .zones {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .zones .spot {
        align-items: flex-start;
      }
      .zones .zone {
        min-inline-size: min(100%, calc(1.5rem + 5em + 2 * var(--astl-space-2)));
      }
      .zones .zone > button {
        flex: 1;
      }
      .slide .astl-solution {
        padding-inline: var(--astl-space-1);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
      }
      .frame[data-target],
      .frame[data-over] {
        background: color-mix(in srgb, var(--astl-accent-soft) 60%, transparent);
      }
      .frame > .number {
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
      }
      .spot {
        z-index: 100;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .zone {
        border: calc(2 * var(--astl-outline-width)) solid var(--astl-group);
        background: var(--astl-surface);
      }
      .number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        border-radius: 999px;
        background: var(--astl-group);
        color: var(--astl-surface);
        font-weight: 700;
        forced-color-adjust: none;
      }
      .zone > .astl-verdict {
        padding-inline-end: var(--astl-space-2);
      }

      @media (forced-colors: active) {
        .frame {
          border-color: CanvasText;
          background: none;
        }
        .number {
          background: Canvas;
          color: CanvasText;
          outline: var(--astl-outline-width) solid CanvasText;
        }
      }
    `,Te(Array.from({length:8},(e,t)=>`[data-palette='${t+1}']{--astl-group:var(--astl-palette-${t+1});--astl-group-soft:var(--astl-palette-${t+1}-soft)}`).join(``)),rb,$];#e=null;#t=null;#n=null;#r=new qd(this,{destinations:e=>this.#l(e)?[e,...this.labels.map(e=>e.id)]:[pb,...this.zones.map(e=>e.id)],current:e=>this.#l(e)?e:this.#u(e)??pb,at:(e,t)=>this.#v(e,t),commit:(e,t)=>this.#l(e)?this.#h(t,e,!1):this.#h(e,t,!0),say:(e,t,n)=>this.#g(e,t,n),wrap:!0,box:`.chip`,hold:mb});constructor(){super(),this.placed=new Map,this.loaded=null,this.compact=!1}connectedCallback(){super.connectedCallback(),this.#e??=new ResizeObserver(()=>{this.#i()!==this.compact&&this.requestUpdate()}),this.#e.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.#e?.disconnect()}willUpdate(){let e=this.#i();if(e===this.compact)return;let t=this.renderRoot.activeElement;t instanceof HTMLElement&&(this.#t??=t.dataset.zone??t.dataset.label??null),this.compact=e}#i(){if(this.solution!==null)return!0;let e=this.clientWidth;if(e===0)return this.compact;let t=e/$y(this,this.loaded);return this.zones.some(n=>{let r=gm(e=>n.getAttribute(e));return e*r.width/100<88||t*r.height/100<52})}get zones(){return this.childElements(`astl-image-drop-zone`)}get labels(){return this.shuffled(this.childElements(`astl-image-drop-label`))}get slotIds(){return this.id===``?[]:this.zones.map(e=>e.id)}getAnswers(){return this.id===``?{}:Object.fromEntries(this.placed)}setAnswers(e){let t=new Set(this.zones.map(e=>e.id)),n=new Set(this.labels.map(e=>e.id)),r=new Map(this.placed);for(let[i,a]of Object.entries(e))if(t.has(i)&&(r.delete(i),n.has(a))){for(let[e,t]of r)t===a&&r.delete(e);r.set(i,a)}this.placed=r,this.#r.reset()}units(){return{answered:this.placed.size,total:this.zones.length}}render(){let e=this.uiLanguage,t=this.#r,n=this.labels.filter(e=>this.#u(e.id)===null),r=$y(this,this.loaded),i=this.zones,a=t.picked!==null&&this.#l(t.picked),o=e=>t.picked!==null&&!a&&t.target===e;return x`<fieldset part="image-drop" ?data-picking=${t.picked!==null} @click=${this.#_}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(`ui.hint`)}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      <div
        class="tray"
        part="tray"
        role="group"
        aria-labelledby="tray"
        data-zone=${pb}
        ?data-target=${o(pb)}
        ?data-over=${t.dragging!==null&&t.over===pb}
      >
        <span class="tray-label" id="tray" lang=${e.lang} dir=${e.dir}>${this.t(`ui.tray`)}</span>
        ${n.length===0?x`<p class="note"><span lang=${e.lang} dir=${e.dir}>${this.t(`ui.allPlaced`)}</span></p>`:x`<div class="labels">
                ${ty(n,e=>e.id,e=>this.#a(e.id))}
              </div>`}
      </div>
      ${eb(this,r,e=>{this.loaded=e},[...i.map((e,t)=>this.#o(e,t,o(e.id))),...this.compact?[]:i.map((e,t)=>this.#s(e,t,o(e.id)))],{role:`group`,label:this.getAttribute(`alt`)??``})}
      ${this.compact?x`<ol class="zones" part="zones">
              ${i.map((e,t)=>x`<li>${this.#c(e,t,o(e.id))}</li>`)}
            </ol>`:C}
      ${this.renderGroupVerdict()}
    </fieldset>`}#a(e){let t=this.#r,n=t.picked!==null&&this.#l(t.picked);return x`<span
      class="chip astl-ring"
      part="label"
      data-label=${e}
      ?data-picked=${t.picked===e}
      ?data-target=${n&&t.target===e}
      ?data-dragging=${t.dragging===e}
    >
      <button
        type="button"
        data-label=${e}
        aria-pressed=${t.picked===e?`true`:`false`}
        aria-describedby=${this.disabled?C:`instructions`}
        ?disabled=${this.disabled}
        @click=${r=>t.click(r,e,n?e:void 0)}
        @keydown=${n=>t.keydown(n,e)}
        @pointerdown=${n=>t.pointerdown(n,e)}
        @touchmove=${t.touchmove}
      >
        ${t.picked===e?x`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${hb}</svg>`:C}<slot data-label=${e}></slot>
      </button>
    </span>`}#o(e,t,n){let r=gm(t=>e.getAttribute(t)),i=this.#r;return x`<div
      class="frame box"
      part="zone"
      data-zone=${e.id}
      data-palette=${t%8+1}
      ?data-target=${n}
      ?data-over=${i.dragging!==null&&i.over===e.id}
      ?data-held=${!this.compact&&this.placed.has(e.id)}
      ${Qy(tb({x:r.x,y:r.y,w:r.width,h:r.height}))}
    >${this.compact?x`<span class="number" aria-hidden="true">${t+1}</span>`:C}</div>`}#s(e,t,n){let[r,i]=bm(gm(t=>e.getAttribute(t)));return nb(r,i,this.#c(e,t,n))}#c(e,t,n){let r=this.uiLanguage,i=this.#r,a=e.id,o=this.placed.get(a),s=Object.keys(this.feedback?.slots??{}).length>0,c=o===void 0?s?`empty`:null:this.slotVerdict(a),l=this.solution?.[a],u=l!==void 0&&l!==o?this.#d(l):void 0,d=[this.disabled?``:`instructions`,c===null?``:`verdict-${t}`,u===void 0?``:`solution-${t}`].filter(e=>e!==``).join(` `),f=this.contentLang,p=o!==void 0&&i.picked!==null&&this.#l(i.picked)&&i.target===o;return x`<div class="spot" data-zone=${a} data-palette=${t%8+1}>
      <span
        class="chip zone astl-box astl-ring"
        data-zone=${a}
        data-verdict=${Y(c??void 0)}
        ?data-picked=${i.picked===a}
        ?data-target=${n||p||i.dragging!==null&&i.over===a}
        ?data-dragging=${o!==void 0&&i.dragging===o}
      >
        <button
          type="button"
          part="drop"
          data-zone=${a}
          aria-pressed=${i.picked===a?`true`:`false`}
          aria-label=${this.#p(e,t)}
          aria-describedby=${d===``?C:d}
          ?disabled=${this.disabled}
          @click=${e=>this.#m(a,e)}
          @keydown=${e=>i.keydown(e,a)}
          @pointerdown=${e=>o!==void 0&&i.pointerdown(e,o)}
          @touchmove=${i.touchmove}
        >
          <span class="number" aria-hidden="true">${t+1}</span>
          ${o===void 0?C:x`<slot data-label=${o}></slot>`}
        </button>
        ${this.renderVerdict(c,{hiddenWord:!0,id:`verdict-${t}`})}
      </span>
      ${u===void 0?C:x`<p class="astl-solution" part="solution" id="solution-${t}" data-label=${u.id} lang=${r.lang} dir=${r.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
              <bdi lang=${Y(f===``?void 0:f)}>${gb(u)}</bdi>
            </p>`}
    </div>`}updated(){let e=this.#t;if(e===null)return;this.#t=null;let t=this.#l(e)?`button[data-zone="${CSS.escape(e)}"]`:`button[data-label="${CSS.escape(e)}"]`;this.renderRoot.querySelector(t)?.focus()}#l(e){return this.zones.some(t=>t.id===e)}#u(e){for(let[t,n]of this.placed)if(n===e)return t;return null}#d(e){return this.labels.find(t=>t.id===e)}#f(e,t=this.zones.indexOf(e)){let n=e?.getAttribute(`label`)?.trim()??``;return n===``?this.t(`ui.zone`,{n:t+1}):this.t(`ui.zoneNamed`,{n:t+1,name:n})}#p(e,t=this.zones.indexOf(e)){let n=e?.getAttribute(`label`)?.trim()??``,r=this.placed.get(e?.id??``),i=t+1;if(r===void 0)return this.t(n===``?`ui.zoneEmpty`:`ui.zoneEmptyNamed`,{n:i,name:n});let a=gb(this.#d(r));return this.t(n===``?`ui.zoneHolds`:`ui.zoneHoldsNamed`,{n:i,label:a,name:n})}#m(e,t){let n=this.#r;if(!n.tap(t)||this.disabled)return;let r=n.picked,i=this.placed.get(e);if(r!==null&&!this.#l(r))n.put(e);else if(r===null&&i!==void 0){let t=new Map(this.placed);t.delete(e),this.placed=t,this.emitChange({[e]:``}),this.announce(this.t(`ui.announce.back`,{label:gb(this.#d(i))}))}else n.click(t,e)}#h(e,t,n){let r=this.#u(e),i=this.labels.filter(e=>this.#u(e.id)===null).map(e=>e.id),a=this.renderRoot.activeElement!==null,o=new Map(this.placed),s={};r!==null&&(o.delete(r),s[r]=``);let c=t===pb?void 0:o.get(t);if(this.#n=c!==void 0&&c!==e?c:null,t!==pb&&(o.set(t,e),s[t]=e),this.placed=o,this.emitChange(s),a&&n&&r===null&&t!==pb){let n=i.indexOf(e);this.#t=i[n+1]??i[n-1]??t}}#g(e,t,n){let r=e=>this.#f(this.zones.find(t=>t.id===e)),i=e=>gb(this.#d(e)),a=e=>this.#p(this.zones.find(t=>t.id===e)),o=(e,t)=>{let n=this.#n;return n===null?this.t(`ui.announce.put`,{label:i(e),zone:r(t),placed:this.placed.size,total:this.zones.length}):this.t(`ui.announce.swap`,{label:i(e),zone:r(t),old:i(n)})};if(this.#l(t)){if(e===`pick`)return this.t(`ui.announce.wait`,{zone:r(t)});if(e===`cancel`)return this.t(`ui.announce.stayEmpty`,{zone:r(t)});if(e===`put`)return o(n,t);if(n===t)return a(t);let s=this.#u(n);return s===null?this.t(`ui.announce.label`,{label:i(n)}):this.t(`ui.announce.labelOn`,{label:i(n),zone:r(s)})}return e===`pick`?this.t(`ui.announce.pick`,{label:i(t)}):e===`cancel`?this.t(`ui.announce.cancel`,{label:i(t)}):e===`target`?n===pb?this.t(`ui.announce.tray`):a(n):n===pb?this.t(`ui.announce.back`,{label:i(t)}):o(t,n)}#_(e){let t=this.#r.picked;if(t===null||this.#l(t)||this.disabled)return;let n=e.composedPath(),r=n.slice(0,n.indexOf(e.currentTarget));if(r.some(e=>e instanceof HTMLButtonElement||e instanceof HTMLAnchorElement))return;let i=r.find(e=>e instanceof HTMLElement&&e.dataset.zone!==void 0);i!==void 0&&this.#r.put(i.dataset.zone??pb)}#v(e,t){for(let n of this.renderRoot.elementsFromPoint(e,t)){let e=n instanceof HTMLElement?n.closest(`[data-zone]`):null;if(e!==null&&this.renderRoot.contains(e))return e.dataset.zone??null}return null}},vb={manifest:Bm,element:_b,messages:db},yb=`astl.image-label`,bb=[{namespace:yb,locale:`en`,messages:sh},{namespace:yb,locale:`pl`,messages:ch}],xb=E({ImageLabelElement:()=>Cb,imageLabelElement:()=>wb}),Sb=500,Cb=class extends Q{static manifest=ih;static messages=bb;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={values:{state:!0},active:{state:!0},loaded:{state:!0}};static styles=[S`
      fieldset {
        container-type: inline-size;
      }
      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--astl-space-3);
        align-items: start;
      }
      @container (inline-size >= 34rem) {
        .layout {
          grid-template-columns: minmax(0, 3fr) minmax(12rem, 2fr);
        }
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,S`
      .pin {
        --size: 2rem;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        inline-size: var(--size);
        block-size: var(--size);
        border: var(--astl-focus-width) solid var(--astl-outline);
        border-radius: 50%;
        background: var(--astl-surface);
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
        color: var(--astl-ink);
        font-size: var(--astl-size-ui);
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
        transition: scale var(--astl-duration-fast);
      }
      .pin[data-active] {
        border-color: var(--astl-selected);
        background: var(--astl-selected);
        color: var(--astl-surface);
        scale: 1.25;
        z-index: 1;
        forced-color-adjust: none;
      }
      @container (inline-size < 34rem) {
        .pin {
          --size: 1.5rem;
          border-width: var(--astl-outline-width);
          font-size: var(--astl-size-small);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pin {
          transition: none;
        }
      }
      @media (forced-colors: active) {
        .pin[data-active] {
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
      }
    `,S`
      .answers {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) 1.1em;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
      }
      .number {
        display: grid;
        place-items: center;
        min-inline-size: 2rem;
        block-size: 2rem;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 50%;
        font-weight: 700;
      }
      .control {
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-inline: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
      }
      .control {
        text-overflow: ellipsis;
      }
      .control[readonly] {
        cursor: default;
      }
      .control[readonly]:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
      .control[data-verdict] {
        background: var(--astl-verdict-soft);
      }
      .control::placeholder {
        color: var(--astl-ink-muted);
        opacity: 1;
      }
      .astl-solution {
        margin-block-start: var(--astl-space-1);
        margin-inline-start: calc(2rem + var(--astl-space-2));
      }
    `,rb,$];constructor(){super(),this.values=new Map,this.active=null,this.loaded=null}get pins(){return this.childElements(`astl-image-label-pin`)}get slotIds(){return this.id===``?[]:this.pins.map(e=>e.id)}getAnswers(){return this.id===``?{}:Object.fromEntries([...this.values].filter(([,e])=>e!==``))}setAnswers(e){let t=new Set(this.pins.map(e=>e.id)),n=new Map(this.values);for(let[r,i]of Object.entries(e))t.has(r)&&n.set(r,i);this.values=n}units(){return{answered:this.pins.filter(e=>(this.values.get(e.id)??``).trim()!==``).length,total:this.pins.length}}render(){let e=this.uiLanguage,t=this.pins;return x`<fieldset part="image-label">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(`ui.hint`)}</bdi></span>
      </legend>
      <div class="layout">
        ${eb(this,$y(this,this.loaded),e=>{this.loaded=e},t.map((e,t)=>x`<span
              class="pin point"
              part="pin"
              aria-hidden="true"
              data-pin=${e.id}
              ?data-active=${this.active===e.id}
              ${Qy(tb({x:Number(e.getAttribute(`x`))||0,y:Number(e.getAttribute(`y`))||0}))}
              @click=${()=>this.renderRoot.querySelector(`input[data-pin="${CSS.escape(e.id)}"]`)?.focus()}
              >${t+1}</span
            >`),{alt:this.getAttribute(`alt`)??``})}
        <ol class="answers" part="answers">
          ${ty(t,e=>e.id,(e,t)=>this.#e(e.id,t))}
        </ol>
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`}#e(e,t){let n=this.uiLanguage,r=Object.keys(this.feedback?.slots??{}).length>0,i=this.slotVerdict(e)??(r&&(this.values.get(e)??``)===``?`empty`:null),a=i===`correct`?void 0:this.solution?.[e],o=[i===null?``:`verdict-${t}`,a===void 0?``:`solution-${t}`].filter(e=>e!==``).join(` `),s=this.contentLang;return x`<li>
      <label class="row">
        <span class="number" aria-hidden="true">${t+1}</span>
        <input
          part="input"
          class="control astl-box"
          type="text"
          data-pin=${e}
          data-verdict=${Y(i??void 0)}
          maxlength=${Sb}
          lang=${Y(s===``?void 0:s)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          ?readonly=${this.disabled}
          aria-label=${this.t(`ui.input`,{n:t+1})}
          aria-invalid=${i===`incorrect`?`true`:C}
          aria-describedby=${o===``?C:o}
          .value=${Gd(this.values.get(e)??``)}
          @input=${t=>this.#t(e,t.target.value)}
          @focus=${()=>{this.active=e}}
          @blur=${()=>{this.active===e&&(this.active=null)}}
        />
        ${this.renderVerdict(i,{hiddenWord:!0,id:`verdict-${t}`})}
      </label>
      ${a===void 0?C:x`<p class="astl-solution" part="solution" id="solution-${t}" lang=${n.lang} dir=${n.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
              <bdi lang=${Y(s===``?void 0:s)}>${a}</bdi>
            </p>`}
    </li>`}#t(e,t){this.disabled||t===(this.values.get(e)??``)||(this.values=new Map(this.values).set(e,t),this.emitChange({[e]:t}))}},wb={manifest:ih,element:Cb,messages:bb},Tb=`astl.long-answer`,Eb=[{namespace:Tb,locale:`en`,messages:Ch},{namespace:Tb,locale:`pl`,messages:wh}],Db=E({LongAnswerElement:()=>Ab,longAnswerElement:()=>jb}),Ob=2e3,kb=1e3,Ab=class extends jd{static manifest=bh;static messages=Eb;static shadowRootOptions={...T.shadowRootOptions,delegatesFocus:!0};static styles=[S`
      label,
      .prompt {
        display: block;
      }
      .prompt {
        margin-block-end: var(--astl-space-3);
        font-weight: 600;
      }
      textarea {
        box-sizing: border-box;
        display: block;
        inline-size: 100%;
        margin: 0;
        padding-block: 0;
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        resize: vertical;
      }
      textarea::placeholder {
        color: var(--astl-ink-muted);
        opacity: 1;
      }
    `,S`
      textarea[readonly] {
        field-sizing: content;
        resize: none;
        cursor: default;
      }
      .notes {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-1) var(--astl-space-4);
        margin-block-start: var(--astl-space-2);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
      .notes p {
        margin-block: 0;
      }
      .counter {
        margin-inline-start: auto;
      }
    `,$];#e;disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.#e)}#t(){let e=this.numberAttribute(`maxlength`)??Ob,t=this.value.length,n=(this.numberAttribute(`minlength`)??0)-t;return{counter:t>=e?this.t(`ui.full`,{max:e}):this.t(`ui.count`,{count:t,max:e}),hint:n>0&&!this.disabled?this.t(`ui.more`,{count:n}):null}}render(){let e=this.numberAttribute(`rows`)??5,{counter:t,hint:n}=this.#t(),r=this.uiLanguage;return x`<div part="long-answer">
      <label>
        <span class="prompt" part="prompt"><slot></slot></span>
        <textarea
          part="input"
          rows=${e}
          maxlength=${this.numberAttribute(`maxlength`)??Ob}
          placeholder=${Y(this.stringAttribute(`placeholder`)??void 0)}
          lang=${Y(this.contentLang||void 0)}
          spellcheck="false"
          ?readonly=${this.disabled}
          aria-describedby=${n===null?`counter`:`counter hint`}
          .value=${Gd(this.value)}
          @input=${e=>this.#n(e.target.value)}
          @keydown=${t=>{e===1&&t.key===`Enter`&&t.preventDefault()}}
          @blur=${()=>clearTimeout(this.#e)}
        ></textarea>
      </label>
      <div class="notes" lang=${r.lang} dir=${r.dir}>
        ${n===null?C:x`<p id="hint" part="hint">${n}</p>`}
        <p class="counter" id="counter" part="counter">${t}</p>
      </div>
    </div>`}#n(e){this.updateValue(e),clearTimeout(this.#e),this.#e=setTimeout(()=>{if(this.disabled)return;let{counter:e,hint:t}=this.#t();this.announce(t===null?e:`${e} ${t}`)},kb)}},jb={manifest:bh,element:Ab,messages:Eb},Mb=`astl.mark-words`,Nb=[{namespace:Mb,locale:`en`,messages:Ph},{namespace:Mb,locale:`pl`,messages:Fh}],Pb=E({MarkWordsElement:()=>Ib,markWordsElement:()=>Lb}),Fb=`astl-mark-word`,Ib=class extends Q{static manifest=jh;static messages=Nb;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={selected:{state:!0}};static styles=[S`
      .text {
        line-height: 2.2;
      }
      .text :where(p, ul, ol, blockquote, figure) {
        margin-block: 0 var(--astl-space-3);
      }
      .text :where(h2, h3, h4) {
        margin-block: var(--astl-space-4) var(--astl-space-2);
        font-family: var(--astl-font-display);
        line-height: 1.25;
      }
      .text > :first-child {
        margin-block-start: 0;
      }
      .text > :last-child {
        margin-block-end: 0;
      }
      .text :where(ul, ol) {
        padding-inline-start: var(--astl-space-5);
      }
      .text blockquote {
        margin-inline: 0;
        padding-inline-start: var(--astl-space-4);
        border-inline-start: var(--astl-outline-width) solid var(--astl-line);
      }
      .text img {
        max-inline-size: 100%;
        block-size: auto;
        vertical-align: middle;
      }
      .text figure {
        margin-inline: 0;
        line-height: var(--astl-line-height-content);
      }
      .text figure img {
        display: block;
      }
      .text figcaption {
        margin-block-start: var(--astl-space-2);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .text a[href] {
        color: var(--astl-accent);
      }
      .text code {
        font-family: var(--astl-font-mono);
        font-size: 0.9em;
      }
      .text mark {
        background: var(--astl-warning-soft);
        color: var(--astl-ink);
      }
    `,S`
      .place {
        white-space: nowrap;
      }
      .word {
        display: inline-block;
        box-sizing: border-box;
        max-inline-size: 100%;
        margin-block: 1px;
        padding-block: 0.1em;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        line-height: 1.4;
        white-space: normal;
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
      }
      .word[aria-disabled] {
        cursor: default;
      }
      .word[data-picked] {
        border-color: var(--astl-selected);
        border-block-end-width: max(calc(2 * var(--astl-outline-width)), var(--astl-selected-bar));
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      :host([variant='strike']) .word[data-picked]:not([data-verdict]) {
        background: none;
        color: var(--astl-ink-muted);
      }
      :host([variant='strike']) .word[data-picked],
      .word[data-verdict='incorrect'] {
        text-decoration: line-through var(--astl-outline-width);
      }
      .word + .astl-verdict {
        padding-inline-start: var(--astl-space-1);
        vertical-align: middle;
      }
      .group-verdict,
      .solution {
        margin-block: var(--astl-space-3) 0;
      }
      .solution {
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
    `,$];#e;#t=null;constructor(){super(),this.selected=new Set,this.#e=new Jd(this,{axis:`inline`,count:()=>this.slotIds.length,item:e=>this.renderRoot.querySelectorAll(`[part~="word"]`)[e]??null})}get words(){return[...this.querySelectorAll(Fb)].filter(e=>e.id!==``)}get slotIds(){return this.id===``?[]:this.words.map(e=>e.id)}getAnswers(){return Object.fromEntries([...this.selected].map(e=>[e,Me]))}setAnswers(e){let t=new Set(this.slotIds),n=new Set(this.selected);for(let[r,i]of Object.entries(e))t.has(r)&&(i===`true`?n.add(r):n.delete(r));this.selected=n}units(){return{answered:+(this.selected.size>0),total:1}}render(){this.#t??=this.#r();let{text:e,places:t,words:n}=this.#t,r=this.slotIds;t.forEach((e,t)=>{we(this.#i(r[t]??``,t,n[t]??[]),e,{host:this})});let i=this.uiLanguage,a=this.stringAttribute(`variant`);return x`<fieldset>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" id="hint" part="hint" lang=${i.lang} dir=${i.dir}>${this.t(`ui.hint.${a}`)}</span>
      </legend>
      ${e}${this.renderGroupVerdict()}${this.solution===null?C:this.#n(a)}
    </fieldset>`}#n(e){let t=this.words.filter(e=>this.solution?.[e.id]===Me).map(e=>(e.textContent??``).replace(/\s+/g,` `).trim()),n=this.uiLanguage;return x`<p class="solution astl-solution" part="solution">
      ${X(`correct`)}<span class="astl-solution-label" lang=${n.lang} dir=${n.dir}
        >${this.t(`ui.solution.${e}`)}</span
      >
      <bdi lang=${this.contentLang||C}>${t.join(`, `)}</bdi>
    </p>`}#r(){let e=document.createElement(`div`);e.className=`text`,e.setAttribute(`part`,`mark-words`),e.setAttribute(`role`,`group`),e.setAttribute(`aria-labelledby`,`hint`),this.contentLang!==``&&(e.lang=this.contentLang);let t=[],n=[],r=e=>{if(e instanceof Element&&e.localName===Fb&&e.id!==``){let r=document.createElement(`span`);return r.className=`place`,t.push(r),n.push(Array.from(e.childNodes,e=>e.cloneNode(!0))),r}let i=e.cloneNode(!1);for(let t of e.childNodes)i.appendChild(r(t));return i};for(let t of this.childNodes)t instanceof Element&&t.localName===`astl-prompt`||e.append(r(t));return{text:e,places:t,words:n}}#i(e,t,n){let r=this.selected.has(e),i=r?this.slotVerdict(e):null;return x`<span
        class="word astl-box"
        part="word"
        role="checkbox"
        data-id=${e}
        aria-checked=${r?`true`:`false`}
        aria-disabled=${this.disabled?`true`:C}
        aria-describedby=${i===null?C:`verdict-${t}`}
        tabindex=${this.disabled?C:this.#e.tabIndex(t)}
        data-verdict=${i??C}
        ?data-picked=${r}
        @click=${()=>this.#a(e,t)}
        @keydown=${n=>this.#o(n,e,t)}
        >${n}</span
      >${this.renderVerdict(i,{hiddenWord:!0,id:`verdict-${t}`})}`}#a(e,t){if(this.disabled)return;this.#e.focus(t);let n=new Set(this.selected),r=!n.delete(e);r&&n.add(e),this.selected=n,this.emitChange({[e]:r?Me:``})}#o(e,t,n){e.key!==` `&&e.key!==`Enter`?this.#e.keydown(e,n):(e.preventDefault(),e.repeat||this.#a(t,n))}},Lb={manifest:jh,element:Ib,messages:Nb},Rb=`astl.match`,zb=[{namespace:Rb,locale:`en`,messages:Kh},{namespace:Rb,locale:`pl`,messages:qh}],Bb=E({MatchElement:()=>Gb,matchElement:()=>Kb}),Vb=``,Hb=250,Ub=e=>(e?.textContent??``).replace(/\s+/g,` `).trim(),Wb=e=>e%8+1,Gb=class extends Q{static manifest=Uh;static messages=zb;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={joined:{state:!0}};static styles=[S`
      .fit {
        --astl-match-k: max(1, var(--astl-match-columns) / 5);
        container-type: inline-size;
        inline-size: calc(100% / var(--astl-match-k));
      }
      .table {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        inline-size: calc(100% * var(--astl-match-k));
      }
      .head {
        display: none;
      }
      .row,
      .tile {
        position: relative;
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .row {
        display: grid;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
      }
      .tile {
        border-color: var(--astl-outline);
      }
      .label,
      .column,
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .options {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
    `,S`
      .option {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        font-size: var(--astl-size-ui);
        cursor: pointer;
        overflow: clip;
      }
      .option:has(input:disabled) {
        cursor: default;
      }
      .option[data-selected],
      .tile[data-picked] {
        font-weight: var(--astl-selected-weight);
      }
      .tile[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
      }
      .tile[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
    `,S`
      .options > .astl-solution {
        flex-basis: 100%;
      }
      .options > .astl-verdict {
        position: absolute;
        inset-block-start: var(--astl-space-3);
        inset-inline-end: var(--astl-space-3);
        block-size: 1lh;
      }
      .row:has(.options > .astl-verdict) > .label {
        margin-inline-end: calc(1.1em + var(--astl-space-2));
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,S`
      @container (min-inline-size: 34rem) {
        .table {
          display: grid;
          grid-template-columns:
            minmax(0, 1fr) repeat(var(--astl-match-columns), minmax(var(--astl-target-min), 0.5fr))
            auto;
          column-gap: var(--astl-space-1);
        }
        .head,
        .row,
        .cell,
        .options {
          display: grid;
          grid-column: 1 / -1;
          grid-template-columns: subgrid;
          align-items: center;
        }
        .head {
          align-items: end;
          padding-inline: calc(var(--astl-space-3) + var(--astl-outline-width));
          font-size: var(--astl-size-ui);
          font-weight: 600;
        }
        .cell {
          grid-column: 2 / -1;
        }
        .options > .astl-verdict {
          position: static;
          grid-column: -2;
        }
        .row:has(.options > .astl-verdict) > .label {
          margin-inline-end: 0;
        }
        .options > .astl-solution {
          grid-column: 1 / -1;
        }
        .option,
        .cell .option[data-selected] {
          padding-inline: var(--astl-space-1) var(--astl-space-3);
          border-color: transparent;
          background: none;
          box-shadow: none !important;
        }
        .cell .option[data-selected]::before {
          content: none;
        }
        .name {
          display: none;
        }
      }
    `,S`
      .board {
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(var(--astl-space-7), 0.4fr) minmax(0, 1fr);
        align-items: center;
      }
      .side {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .side + .side {
        grid-column: 3;
      }
      .lines {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        pointer-events: none;
      }
      .lines line {
        stroke: var(--astl-match-ink);
        stroke-width: 3px;
        stroke-linecap: round;
      }
      .lines .hit {
        stroke: transparent;
        stroke-width: 24px;
        pointer-events: stroke;
        cursor: pointer;
      }
      .lines .draft {
        stroke: var(--astl-selected);
        opacity: 0.6;
      }
    `,S`
      .tile {
        --astl-match-ink: var(--astl-outline);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
      }
      .tile[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
      }
      .tile > button {
        flex: 1 1 auto;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .tile > .astl-verdict {
        margin-inline-start: auto;
        padding-inline-end: var(--astl-space-3);
      }
      .tile > .astl-solution {
        flex-basis: 100%;
        padding-inline: var(--astl-space-3);
        padding-block-end: var(--astl-space-2);
      }
      .dot {
        position: absolute;
        inset-block-start: calc(50% - 0.5rem);
        inset-inline-end: -0.5rem;
        box-sizing: border-box;
        inline-size: 1rem;
        block-size: 1rem;
        border: 3px solid var(--astl-match-ink);
        border-radius: 50%;
        background: var(--astl-surface);
        forced-color-adjust: none;
      }
      .side + .side .dot {
        inset-inline: -0.5rem auto;
      }
      [data-joined] > .dot {
        background: var(--astl-match-ink);
      }
    `,S`
      .fallback {
        margin-block-start: var(--astl-space-4);
        font-size: var(--astl-size-ui);
      }
      summary {
        min-block-size: var(--astl-target-min);
        align-content: center;
        color: var(--astl-accent);
        cursor: pointer;
      }
      .pick {
        display: grid;
        gap: var(--astl-space-1);
        margin-block-start: var(--astl-space-3);
      }
      select {
        min-block-size: var(--astl-target-min);
        max-inline-size: 100%;
        font: inherit;
      }
    `,Te(Array.from({length:8},(e,t)=>`[data-palette='${t+1}']{--astl-match-ink:var(--astl-palette-${t+1})}`).join(``)),py,$];#e=null;#t=null;#n=!1;#r=null;#i=new qd(this,{destinations:e=>[Vb,...this.#f(e).map(e=>e.id)],current:e=>this.joined.get(e)??Vb,at:(e,t,n)=>(this.#n=!0,this.#e=[e,t],this.#t=this.#f(n).find(n=>{let r=this.#m(n.id)?.getBoundingClientRect();return r!==void 0&&e>=r.left&&e<=r.right&&t>=r.top&&t<=r.bottom})?.id??null,this.#b(),this.#t),commit:(e,t)=>this.#d(e)?this.#h(e,t):this.#h(t,e),say:(e,t,n)=>this.#y(e,t,n),wrap:!0,hold:Hb});constructor(){super(),this.joined=new Map}get rows(){return this.shuffled(this.#u(`astl-row`))}get columns(){return this.#u(`astl-column`)}get slotIds(){return this.rows.map(e=>e.id)}getAnswers(){return Object.fromEntries(this.joined)}setAnswers(e){let t=new Set(this.slotIds),n=new Set(this.columns.map(e=>e.id)),r=new Map(this.joined);for(let[i,a]of Object.entries(e))t.has(i)&&r.get(i)!==a&&(r.delete(i),n.has(a)&&r.set(i,a));this.joined=r,this.#i.reset()}units(){return{answered:this.joined.size,total:this.rows.length}}connectedCallback(){super.connectedCallback(),this.#r?.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.#r?.disconnect()}render(){let e=this.uiLanguage,t=this.#l,n=this.groupVerdict;return x`<fieldset part="match">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(t?`ui.hint.lines`:`ui.hint.grid`)}</bdi></span>
      </legend>
      ${t?this.#o():this.#a()}
      ${n===null?C:x`<p class="group-verdict" part="verdict" data-verdict=${n}>
              ${Ql(n,(e,t)=>this.t(e,t),e)}
            </p>`}
    </fieldset>`}#a(){let e=this.columns,t=e.map(Ub),n=this.contentLang||void 0;return x`<div class="fit"><div class="table" role="table">
      <div class="head" role="row">
        <span role="cell"></span>
        ${e.map(e=>x`<span class="column" part="column" role="columnheader"><slot data-item=${e.id}></slot></span>`)}
      </div>
      ${this.rows.map((r,i)=>{let a=this.joined.get(r.id),{verdict:o,refs:s,notes:c}=this.#c(r.id,i),l=Ub(r);return x`<div class="row astl-box" part="row" role="row" data-verdict=${Y(o)}>
          <span class="label" role="rowheader" id="row-${i}"><slot data-item=${r.id}></slot></span>
          <div class="cell" role="cell" aria-colspan=${e.length}>
            <div class="options" role="radiogroup" aria-labelledby="row-${i}">
              ${e.map((e,i)=>x`<label class="option astl-ring" part="option" ?data-selected=${a===e.id}>
                  <input
                    part="control"
                    type="radio"
                    name=${r.id}
                    value=${e.id}
                    .checked=${a===e.id}
                    ?disabled=${this.disabled}
                    aria-label=${this.t(`ui.option`,{row:l,column:t[i]??``})}
                    aria-describedby=${s||C}
                    @change=${()=>this.#h(r.id,e.id)}
                  /><span class="name" lang=${Y(n)} aria-hidden="true">${t[i]}</span>
                </label>`)}
              ${c}
            </div>
          </div>
        </div>`})}
    </div></div>`}#o(){let e=this.uiLanguage,t=this.rows,n=this.columns,r=this.#i,i=r.dragging??r.picked,a=i!==null&&(r.dragging!==null||(r.target??Vb)!==Vb),o=this.contentLang||void 0;return x`<span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      <div class="board">
        <svg class="lines" part="line" aria-hidden="true" focusable="false">
          ${[...this.joined].map(([e,t])=>w`<g data-palette=${this.#p(e)} data-from=${e} data-to=${t}><line></line>${this.disabled?C:w`<line class="hit" @click=${()=>this.#g(e)}></line>`}</g>`)}
          ${a?w`<g data-from=${i}><line class="draft"></line></g>`:C}
        </svg>
        <div class="side">${t.map(e=>this.#s(e,!0))}</div>
        <div class="side">${n.map(e=>this.#s(e,!1))}</div>
      </div>
      <details class="fallback" part="fallback">
        <summary lang=${e.lang} dir=${e.dir}>${this.t(`ui.fallback`)}</summary>
        ${t.map((t,r)=>{let i=this.joined.get(t.id)??Vb;return x`<label class="pick">
            <span lang=${Y(o)}>${Ub(t)}</span>
            <select
              part="control"
              lang=${Y(o)}
              ?disabled=${this.disabled}
              aria-describedby=${this.#c(t.id,r).refs||C}
              @change=${e=>this.#h(t.id,e.target.value)}
            >
              <option value="" lang=${e.lang} .selected=${i===Vb}>${this.t(`ui.choose`)}</option>
              ${n.map(e=>x`<option value=${e.id} .selected=${i===e.id}>${Ub(e)}</option>`)}
            </select>
          </label>`})}
      </details>`}#s(e,t){let n=e.id,r=this.#i,i=this.rows.indexOf(e),a=t?this.columns.filter(e=>e.id===this.joined.get(n)):this.rows.filter(e=>this.joined.get(e.id)===n),o=t?n:[...this.joined].find(([,e])=>e===n)?.[0],{verdict:s,refs:c,notes:l}=t?this.#c(n,i):{verdict:void 0,refs:``,notes:C},u=this.uiLanguage,d=new Intl.ListFormat(u.lang).format(a.map(Ub));return x`<div
      class="tile astl-box astl-ring"
      part=${t?`row`:`column`}
      data-item=${n}
      data-palette=${Y(o===void 0?void 0:this.#p(o))}
      data-verdict=${Y(s)}
      ?data-joined=${a.length>0}
      ?data-picked=${r.picked===n||r.dragging===n}
      ?data-target=${r.target===n||r.dragging!==null&&r.over===n}
    >
      <button
        type="button"
        data-item=${n}
        aria-pressed=${r.picked===n?`true`:`false`}
        aria-describedby=${this.disabled?c||C:`instructions ${c}`.trim()}
        ?disabled=${this.disabled}
        @click=${e=>this.#_(e,n)}
        @keydown=${e=>this.#v(e,n)}
        @pointerdown=${e=>{this.#n=!1,this.#e=null,r.pointerdown(e,n)}}
        @touchmove=${r.touchmove}
      >
        <span class="text"><slot data-item=${n}></slot></span
        ><span class="astl-vh" lang=${u.lang} dir=${u.dir}
          >, ${a.length>0?this.t(`ui.joined`,{names:d}):this.t(`ui.notJoined`)}</span
        >
      </button>
      <span class="dot" part="dot"></span>
      ${l}
    </div>`}#c(e,t){let n=this.joined.get(e),r=Object.keys(this.feedback?.slots??{}).length>0,i=(n===void 0?r?`empty`:null:this.slotVerdict(e))??void 0,a=this.solution?.[e],o=a===n?void 0:this.columns.find(e=>e.id===a),s=this.uiLanguage,c=this.contentLang||void 0;return{verdict:i,refs:[i&&`verdict-${t}`,o&&`solution-${t}`].filter(Boolean).join(` `),notes:x`${i===void 0?C:Ql(i,(e,t)=>this.t(e,t),{hiddenWord:!0,id:`verdict-${t}`,part:`verdict`,...s})}${o===void 0?C:x`<p class="astl-solution" part="solution" id="solution-${t}" data-column=${o.id} lang=${s.lang} dir=${s.dir}>
            ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
            <bdi lang=${Y(c)}>${Ub(o)}</bdi>
          </p>`}`}}updated(){let e=this.renderRoot,t=Array.from(this.children).find(e=>e.localName===`astl-prompt`);e.querySelector(`slot.prompt-slot`)?.assign(...t?[t]:[]);let n=new Map([...this.rows,...this.columns].map(e=>[e.id,e]));for(let t of e.querySelectorAll(`slot[data-item]`)){let e=n.get(t.dataset.item??``);t.assign(...e?[e]:[])}e.querySelector(`.fit`)?.style.setProperty(`--astl-match-columns`,`${this.columns.length}`),this.#l&&this.#r===null&&(this.#r=new ResizeObserver(()=>this.#b()),this.#r.observe(this),document.fonts.ready.then(()=>this.#b())),this.#b()}get#l(){return this.stringAttribute(`variant`)===`lines`}#u(e){return Array.from(this.children).filter(t=>t.localName===e&&t.id!==``)}#d(e){return this.rows.some(t=>t.id===e)}#f(e){return this.#d(e)?this.columns:this.rows}#p(e){return Wb(this.rows.findIndex(t=>t.id===e))}#m(e){return[...this.renderRoot.querySelectorAll(`.tile`)].find(t=>t.dataset.item===e)}#h(e,t){if(this.disabled||(this.joined.get(e)??Vb)===t)return;let n=new Map(this.joined);n.delete(e),t!==Vb&&n.set(e,t),this.joined=n,this.emitChange({[e]:t})}#g(e){!this.disabled&&this.joined.has(e)&&(this.#i.reset(),this.#h(e,Vb),this.announce(this.#y(`put`,e,Vb)))}#_(e,t){let n=this.#i,r=n.picked,i=this.#n&&e.detail!==0;this.#n=!1,!i&&r===t&&n.target===null&&this.joined.has(t)?this.#g(t):n.click(e,t,r!==null&&this.#d(r)!==this.#d(t)?t:void 0)}#v(e,t){(e.key===`Delete`||e.key===`Backspace`)&&this.joined.has(t)?(e.preventDefault(),this.#g(t)):this.#i.keydown(e,t)}#y(e,t,n){let r=e=>Ub([...this.rows,...this.columns].find(t=>t.id===e)),[i,a]=this.#d(t)?[t,n]:[n,t],o=e===`put`?a===Vb?`unjoin`:`join`:e===`target`&&n===Vb?`none`:e;return this.t(`ui.announce.${o}`,{item:r(e===`target`?n:t),row:r(i),column:r(a),joined:this.joined.size,total:this.rows.length})}#b(){let e=this.renderRoot.querySelector(`svg.lines`);if(e===null)return;let t=e.getBoundingClientRect();e.setAttribute(`viewBox`,`0 0 ${t.width} ${t.height}`);let n=e=>{let t=e?this.#m(e)?.querySelector(`.dot`)?.getBoundingClientRect():void 0;return t?[t.x+t.width/2,t.y+t.height/2]:null},r=this.#i,i=n(r.dragging===null?r.target:this.#t)??this.#e;for(let r of e.querySelectorAll(`g`)){let e=n(r.dataset.from),a=(r.dataset.to===void 0?i:n(r.dataset.to))??e,[o,s,c,l]=e&&a?[e[0]-t.x,e[1]-t.y,a[0]-t.x,a[1]-t.y]:[0,0,0,0];for(let e of r.querySelectorAll(`line`))e.setAttribute(`x1`,`${o}`),e.setAttribute(`y1`,`${s}`),e.setAttribute(`x2`,`${c}`),e.setAttribute(`y2`,`${l}`)}}},Kb={manifest:Uh,element:Gb,messages:zb},qb=`astl.memory`,Jb=[{namespace:qb,locale:`en`,messages:ug},{namespace:qb,locale:`pl`,messages:dg}],Yb=E({MemoryElement:()=>tx,memoryElement:()=>nx}),Xb={a:null,b:null},Zb=e=>e.localName===`astl-card-a`?`a`:`b`,Qb=e=>e instanceof HTMLImageElement?` ${e.alt} `:e.nodeType===Node.TEXT_NODE?e.textContent??``:[...e.childNodes].map(Qb).join(``),$b=e=>(e?Qb(e):``).replace(/\s+/g,` `).trim();function ex(e,t){let n=e.indexOf(null);return n<0?[...e,t]:e.map((e,r)=>r===n?t:e)}var tx=class extends Q{static manifest=sg;static messages=Jb;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={pairs:{state:!0},open:{state:!0}};static styles=[S`
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, max(8rem, 22%)), 1fr));
        grid-auto-rows: 1fr;
        gap: var(--astl-space-5) var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .cards[data-solution] {
        grid-auto-rows: auto;
      }
      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-accent-soft);
      }
      .card[data-up] {
        background: var(--astl-surface);
      }
      .card[data-open] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .card[data-open]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .card[data-palette] {
        border-color: var(--astl-memory-ink);
        background: var(--astl-memory-soft);
      }
      .card > button {
        flex: 1 1 auto;
        display: grid;
        min-block-size: 5.5rem;
        margin: 0;
        padding: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
      }
      .card > button:disabled {
        cursor: default;
      }
      .back,
      .face {
        grid-area: 1 / 1;
        display: grid;
        place-content: center;
        min-inline-size: 0;
        text-align: center;
      }
      .back {
        color: var(--astl-accent);
        font-size: 1.75rem;
        font-weight: 700;
      }
      .face,
      [aria-pressed='true'] > .back {
        visibility: hidden;
      }
      [aria-pressed='true'] > .face {
        visibility: visible;
        animation: turn var(--astl-duration-normal) ease-out;
      }
      @keyframes turn {
        from {
          transform: rotateY(90deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        [aria-pressed='true'] > .face {
          animation: none;
        }
      }
    `,S`
      .number,
      .card > .astl-verdict {
        position: absolute;
        inset-block-start: 0;
        translate: 0 -50%;
        border-radius: var(--astl-radius-pill);
        background: var(--astl-surface);
        font-size: var(--astl-size-small);
      }
      .number {
        inset-inline-start: var(--astl-space-2);
        min-inline-size: 1.5rem;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-memory-ink);
        background: var(--astl-memory-soft);
        color: var(--astl-memory-ink);
        font-weight: 700;
        line-height: 1.4;
      }
      .card > .astl-verdict {
        inset-inline-end: var(--astl-space-2);
        padding: 0.125rem;
      }
      .card > .astl-solution {
        padding-inline: var(--astl-space-2);
        padding-block-end: var(--astl-space-2);
        text-align: center;
      }
      .actions {
        position: sticky;
        inset-block-end: 0;
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
        margin-block-start: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        background: var(--astl-surface);
      }
      .actions > button {
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,Te(Array.from({length:8},(e,t)=>`[data-palette='${t+1}']{--astl-memory-ink:var(--astl-palette-${t+1});--astl-memory-soft:var(--astl-palette-${t+1}-soft)}`).join(``)),$];#e;constructor(){super(),this.pairs=[],this.open=Xb;let e=this;this.#e=new Jd(this,{count:()=>this.cards.length,item:e=>this.#n.querySelector(`button[data-index="${e}"]`),axis:`grid`,wrap:!0,get columns(){let t=e.#n.querySelector(`.cards`);return t===null?1:getComputedStyle(t).gridTemplateColumns.split(` `).length}})}get cards(){return this.shuffled(Array.from(this.children).filter(e=>(e.localName===`astl-card-a`||e.localName===`astl-card-b`)&&e.id!==``))}get slotIds(){return this.cards.filter(e=>Zb(e)===`a`).map(e=>e.id)}getAnswers(){return Object.fromEntries(this.pairs.filter(e=>e!==null))}setAnswers(e){let t=new Set(this.cards.filter(e=>Zb(e)===`b`).map(e=>e.id)),n=this.getAnswers(),r=this.slotIds.filter(t=>Object.hasOwn(e,t)&&e[t]!==(n[t]??``)),i=this.pairs.map(e=>e!==null&&r.includes(e[0])?null:e);for(let n of r){let r=e[n]??``;t.has(r)&&!i.some(e=>e?.[1]===r)&&(i=ex(i,[n,r]))}this.pairs=i,this.open=Xb}units(){return{answered:this.pairs.filter(e=>e!==null).length,total:this.slotIds.length}}render(){let e=this.uiLanguage,t=this.#r;return x`<fieldset part="memory">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${e.lang}><bdi>${this.t(`ui.hint`)}</bdi></span>
      </legend>
      <div class="cards" part="cards" ?data-solution=${this.solution!==null}>
        ${this.cards.map((e,t)=>this.#t(e,t))}
      </div>
      ${t.a===null||t.b===null?C:x`<div class="actions" part="actions" lang=${e.lang} dir=${e.dir}>
              <button type="button" @click=${this.#c}>${this.t(`ui.confirm`)}</button>
              <button type="button" @click=${this.#l}>${this.t(`ui.turnBack`)}</button>
            </div>`}
      ${this.renderGroupVerdict()}
    </fieldset>`}#t(e,t){let n=this.uiLanguage,r=e.id,i=Zb(e),a=this.pairs.findIndex(e=>e?.includes(r))+1,o=this.pairs[a-1]??null,s=o===null&&this.#r[i]===r,c=o!==null||s||this.solution!==null,l=Object.keys(this.feedback?.slots??{}).length>0,u=o===null?l?`empty`:null:this.slotVerdict(o[0]),d=i===`a`?this.solution?.[r]:void 0,f=d===o?.[1]?void 0:this.cards.find(e=>e.id===d),p=[u&&`verdict-${t}`,f&&`solution-${t}`].filter(Boolean).join(` `),m=c?this.t(`ui.cardUp`,{number:t+1,set:this.t(`ui.set.${i}`),state:o===null?this.t(`ui.notPaired`):this.t(`ui.paired`,{number:a})}):this.#i(e,t);return x`<div
      class="card astl-box astl-ring"
      part="card"
      data-palette=${Y(o===null?void 0:(a-1)%8+1)}
      data-verdict=${Y(u??void 0)}
      ?data-up=${c}
      ?data-open=${s}
    >
      <button
        type="button"
        data-item=${r}
        data-index=${t}
        aria-pressed=${c?`true`:`false`}
        aria-describedby=${p||C}
        tabindex=${this.disabled?-1:this.#e.tabIndex(t)}
        ?disabled=${this.disabled}
        @click=${()=>this.#s(e,t)}
        @keydown=${e=>this.#e.keydown(e,t)}
      >
        <span class="astl-vh" lang=${n.lang} dir=${n.dir}>${m}</span>
        <span class="back" part="back" aria-hidden="true" lang=${n.lang}>${this.t(`ui.set.${i}`)}</span>
        <span class="face" part="face"><slot data-card=${r}></slot></span>
        ${o===null?C:x`<span class="number" part="number" aria-hidden="true">${a}</span>`}
      </button>
      ${this.renderVerdict(u,{hiddenWord:!0,id:`verdict-${t}`})}
      ${f===void 0?C:x`<p class="astl-solution" part="solution" id="solution-${t}" data-card=${f.id} lang=${n.lang} dir=${n.dir}>
              ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
              <bdi lang=${Y(this.contentLang||void 0)}>${$b(f)}</bdi>
            </p>`}
    </div>`}get#n(){return this.renderRoot}get#r(){return this.disabled?Xb:this.open}#i(e,t){return this.t(`ui.card`,{number:t+1,set:this.t(`ui.set.${Zb(e)}`)})}#a(e){return $b(this.cards.find(t=>t.id===e))}#o(e,t,[n,r]){let i=this.pairs.filter(e=>e!==null).length,a={number:t,a:this.#a(n),b:this.#a(r),paired:i,total:this.slotIds.length};this.announce(this.t(`ui.announce.${e}`,a))}#s(e,t){if(this.disabled)return;this.#e.focus(t);let n=this.pairs.findIndex(t=>t?.includes(e.id))+1,r=this.pairs[n-1];if(r){this.pairs=this.pairs.map(e=>e===r?null:e),this.emitChange({[r[0]]:``}),this.#o(`unpair`,n,r);return}let i=Zb(e),a={...this.open,[i]:this.open[i]===e.id?null:e.id};this.open=a;let o={card:this.#i(e,t),label:$b(e)},s=a[i]===null?`down`:a.a!==null&&a.b!==null?`decide`:`turn`;this.announce(this.t(`ui.announce.${s}`,o))}#c=()=>{let{a:e,b:t}=this.#r;e!==null&&t!==null&&(this.pairs=ex(this.pairs,[e,t]),this.open=Xb,this.emitChange({[e]:t}),this.#o(`pair`,this.pairs.findIndex(t=>t?.[0]===e)+1,[e,t]),this.#e.focus(this.#e.active))};#l=()=>{this.open=Xb,this.announce(this.t(`ui.announce.back`)),this.#e.focus(this.#e.active)}},nx={manifest:sg,element:tx,messages:Jb},rx=`astl.order`,ix=[{namespace:rx,locale:`en`,messages:Ag},{namespace:rx,locale:`pl`,messages:jg}],ax=E({OrderElement:()=>fx,orderElement:()=>px}),ox=2,sx=w`<g fill="currentColor"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></g>`,cx=w`<path d="M10 2.5v15M6 6.5l4-4 4 4M6 13.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,lx=w`<path d="M2.5 10h15M6.5 6l-4 4 4 4M13.5 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;function ux(e,t,n){let r=e.filter(e=>e!==t);return r.splice(n,0,t),r}function dx(e,t){let n=[];for(let r of t){let i=e.get(r)??``,a=/^[1-9]\d*$/.test(i)?Number(i)-1:-1;if(a<0||a>=t.length||n[a]!==void 0)return null;n[a]=r}return n}var fx=class extends Q{static manifest=Dg;static messages=ix;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={placed:{state:!0}};static styles=[S`
      .hints {
        display: grid;
        margin-block-start: var(--astl-space-1);
        color: var(--astl-ink-muted);
        font-family: var(--astl-font-body);
        font-size: var(--astl-size-ui);
        font-weight: 400;
      }
      .hints > * {
        grid-area: 1 / 1;
      }
      .hints > [data-off] {
        visibility: hidden;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .horizontal .items {
        flex-direction: row;
        flex-wrap: wrap;
      }
      .row {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        user-select: none;
        hyphens: auto;
        -webkit-user-select: none;
        transition:
          background-color var(--astl-duration-fast),
          box-shadow var(--astl-duration-fast);
      }
      .horizontal .row {
        flex: 0 1 auto;
        max-inline-size: 100%;
      }
    `,S`
      .horizontal .item {
        padding-inline: var(--astl-space-2);
      }
      .horizontal .row > .astl-verdict {
        margin-inline-end: var(--astl-space-2);
      }
      .row:not([data-verdict]):not([data-lifted]):has(.item:enabled:hover) {
        border-color: var(--astl-selected);
      }
    `,S`
      .row[data-lifted] {
        z-index: 1;
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: 0 var(--astl-space-1) var(--astl-space-3) color-mix(in srgb, var(--astl-ink) 30%, transparent);
      }
      .row[data-lifted]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .row[data-lifted] .text {
        font-weight: var(--astl-selected-weight);
      }
    `,S`
      .lifting .row:not([data-lifted]):has(.item:hover) {
        border-color: var(--astl-selected);
      }
      .item {
        flex: 1 1 auto;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-2);
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: 0;
        border-radius: inherit;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: grab;
      }
      .item:disabled {
        cursor: default;
      }
      .row[data-lifted] .item {
        cursor: grabbing;
      }
    `,S`
      .grip,
      .horizontal .item {
        touch-action: none;
      }
      .number {
        flex: none;
        min-inline-size: 1.5em;
        color: var(--astl-ink-muted);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
      .grip {
        flex: none;
        display: inline-flex;
        align-items: center;
        block-size: 1lh;
        color: var(--astl-ink-muted);
      }
      .row[data-lifted] .grip {
        color: var(--astl-selected);
      }
    `,S`
      .item:disabled .grip {
        color: var(--astl-line);
      }
      .grip svg {
        inline-size: 1em;
        block-size: 1em;
      }
      .text {
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      .row > .astl-verdict {
        flex: none;
        block-size: 1lh;
        margin-block-start: var(--astl-space-2);
        margin-inline-end: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
      .solution {
        margin-block-start: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .solution-list {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin: var(--astl-space-2) 0 0;
        padding: 0;
        list-style: none;
      }
    `,S`
      .horizontal .solution-list {
        flex-flow: row wrap;
        column-gap: var(--astl-space-2);
      }
      .solution-item {
        display: flex;
        gap: var(--astl-space-2);
      }
      @media (prefers-reduced-motion: reduce) {
        .row {
          transition: none;
        }
      }
    `,$];#e;#t;constructor(){super(),this.placed=null;let e=this;this.#e=new Jd(this,{count:()=>this.slotIds.length,item:e=>this.renderRoot.querySelector(`button[data-position="${e}"]`),get axis(){return e.horizontal?`inline`:`block`}}),this.#t=new qd(this,{destinations:()=>this.slotIds.map((e,t)=>t),current:e=>(this.placed??this.slotIds).indexOf(e),at:(e,t,n)=>this.#u(e,t,n),commit:(e,t)=>this.#s(e,t),say:(e,t,n,r)=>this.#c(e===`pick`?`ui.pickedUp`:e===`cancel`?`ui.cancelled`:e===`target`||n!==r?`ui.moved`:`ui.dropped`,t,n),changed:e=>this.#e.focus(this.shown.indexOf(e)),preview:`live`,leave:`drop`,get axis(){return e.horizontal?`inline`:`block`},get handle(){return e.horizontal?null:`.grip`}})}get horizontal(){return this.stringAttribute(`variant`)===`horizontal`}get items(){return this.childElements(`astl-item`)}get slotIds(){return this.id===``?[]:this.items.map(e=>e.id)}get shown(){let e=this.placed??this.slotIds,t=this.#t.picked,n=this.#t.target;return t===null||n===null?e:ux(e,t,n)}getAnswers(){let e=this.placed;return e===null?{}:Object.fromEntries(e.map((e,t)=>[e,String(t+1)]))}setAnswers(e){let t=this.slotIds,n=t.filter(t=>Object.hasOwn(e,t));if(n.length===0)return;if(this.#t.reset(),n.length===t.length&&n.every(t=>e[t]===``)){this.placed=null;return}let r=new Map((this.placed??t).map((e,t)=>[e,String(t+1)]));for(let t of n)r.set(t,e[t]??``);let i=dx(r,t);i!==null&&(this.placed=i)}units(){return{answered:this.placed===null?0:1,total:1}}render(){let e=this.uiLanguage,t=this.shown,n=!this.horizontal,r=this.#o(),i=this.#t.picked!==null;return x`<fieldset part="order" class=${`${n?`vertical`:`horizontal`}${i?` lifting`:``}`}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hints" lang=${e.lang}
          ><span class="hint" ?data-off=${i}><bdi>${this.t(`ui.hint`,{count:t.length})}</bdi></span
          ><span class="moving" ?data-off=${!i}><bdi>${this.t(`ui.moving`)}</bdi></span></span
        >
      </legend>
      <ol class="items" part="list" role="list" @keydown=${this.#l}>
        ${t.map((e,r)=>this.#n(e,r,t.length,n))}
      </ol>
      ${this.renderGroupVerdict()}
      ${r===null?C:this.#r(r,n)}
      <span id="instructions" hidden lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
    </fieldset>`}#n(e,t,n,r){let i=this.#t.picked===e,a=this.#a(t,e),o=this.uiLanguage,s=[`position-${t}`,a===null?``:`verdict-${t}`,`instructions`].filter(e=>e!==``).join(` `);return x`<li class="row astl-box astl-ring" part="item" data-verdict=${Y(a??void 0)} ?data-lifted=${i}>
      <button
        type="button"
        class="item"
        data-item=${e}
        data-position=${t}
        tabindex=${this.disabled?-1:this.#e.tabIndex(t)}
        ?disabled=${this.disabled}
        aria-describedby=${s}
        @click=${n=>this.#t.click(n,e,t)}
        @pointerdown=${t=>this.#t.pointerdown(t,e)}
      >
        ${r?x`<span class="number" aria-hidden="true">${t+1}</span>`:C}
        <span class="grip" aria-hidden="true"
          ><svg viewBox="0 0 20 20" focusable="false">${i?r?cx:lx:sx}</svg></span
        >
        <span class="text"><slot data-item=${e}></slot></span>
      </button>
      <span id="position-${t}" hidden lang=${o.lang} dir=${o.dir}
        >${this.t(`ui.position`,{position:t+1,count:n})}</span
      >
      ${this.renderVerdict(a,{hiddenWord:!0,id:`verdict-${t}`})}
    </li>`}#r(e,t){let n=this.uiLanguage,r=new Map(this.items.map(e=>[e.id,e]));return x`<div class="solution astl-solution" part="solution">
      ${X(`correct`)}<span class="astl-solution-label" lang=${n.lang} dir=${n.dir}>${this.t(`ui.solution`)}</span>
      <ol class="solution-list" role="list">
        ${e.map((e,n)=>x`<li class="solution-item" data-item=${e}>
            ${t?x`<span class="number" aria-hidden="true">${n+1}</span>`:C}
            <span class="text">${this.#i(r.get(e))}</span>
          </li>`)}
      </ol>
    </div>`}#i(e){return e===void 0?C:x`<span lang=${Y(e.getAttribute(`lang`)??void 0)} dir=${Y(e.getAttribute(`dir`)??void 0)}
      >${Array.from(e.childNodes,e=>e.cloneNode(!0))}</span
    >`}#a(e,t){let n=this.slotVerdict(t);return n!==null&&(this.placed??this.slotIds)[e]===t?n:null}#o(){let e=this.solution;if(e===null||this.groupVerdict===`correct`)return null;let t=this.slotIds;return dx(new Map(t.map(t=>[t,e[t]??``])),t)}#s(e,t){let n=this.getAnswers();this.placed=ux(this.placed??this.slotIds,e,t);let r=Object.fromEntries(Object.entries(this.getAnswers()).filter(([e,t])=>n[e]!==t));Object.keys(r).length>0&&this.emitChange(r)}#c(e,t,n){let r=(this.items.find(e=>e.id===t)?.textContent??``).replace(/\s+/g,` `).trim();return this.t(e,{item:r,position:n+1,count:this.slotIds.length})}#l=e=>{let t=e.target instanceof HTMLElement?e.target.closest(`button`):null;if(t===null||this.disabled)return;let n=Number(t.dataset.position);this.#t.keydown(e,this.shown[n]??``)||this.#e.keydown(e,n)};#u(e,t,n){let r=this.shown.indexOf(n),i=getComputedStyle(this).direction===`rtl`,a=[...this.renderRoot.querySelectorAll(`.items > .row`)];for(let[n,o]of a.entries()){if(n===r)continue;let a=o.getBoundingClientRect();if(e<a.left||e>a.right||t<a.top||t>a.bottom)continue;let s=this.horizontal?(i?-1:1)*(e-(a.left+a.width/2)):t-(a.top+a.height/2);return(n>r?s>=-2:s<=ox)?n:null}return null}},px={manifest:Dg,element:fx,messages:ix},mx=`astl.select`,hx=[{namespace:mx,locale:`en`,messages:qg},{namespace:mx,locale:`pl`,messages:Jg}],gx=E({SelectElement:()=>Ax,selectElement:()=>jx}),_x=String.fromCodePoint(8288),vx=1e3,yx=10,bx=/\p{M}/gu,xx={ł:`l`,ø:`o`,đ:`d`,ß:`ss`,æ:`ae`,œ:`oe`,ı:`i`},Sx=/[łøđßæœı]/gu;function Cx(e,t){let n;try{n=e.normalize(`NFKC`).toLocaleLowerCase(t===``?void 0:t)}catch{n=e.normalize(`NFKC`).toLowerCase()}return n.normalize(`NFD`).replace(bx,``).replace(Sx,e=>xx[e]??e).replace(/\s+/gu,` `).trim()}var wx=(e,t)=>Cx(e,t)+(/\s$/u.test(e)&&e.trim()!==``?` `:``),Tx=w`<path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,Ex=w`<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.5 12.5l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,Dx=w`<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,Ox=(e,t)=>x`<svg class=${e} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${t}</svg>`,kx=x`<span class="separator" part="separator" aria-hidden="true">/</span>`,Ax=class extends jd{static manifest=Wg;static messages=hx;static shadowRootOptions={...T.shadowRootOptions,delegatesFocus:!0};static properties={query:{state:!0},expanded:{state:!0},active:{state:!0}};static styles=[S`
      :host {
        --astl-select-icon: 0px;
        --astl-select-tail: 1ch;
        --astl-select-indicator: 1em;
        --astl-select-pad-end: calc(2 * var(--astl-space-2) + var(--astl-select-indicator));
      }
      .field.verdict {
        --astl-select-icon: calc(1.1em + var(--astl-space-1));
      }
    `,S`
      .box {
        position: relative;
        display: inline-grid;
        max-inline-size: calc(100% - var(--astl-select-icon) - var(--astl-select-tail));
        vertical-align: baseline;
      }
      .box > :not(.listbox) {
        grid-area: 1 / 1;
      }
    `,S`
      .sizer {
        block-size: 0;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        border-inline: var(--astl-outline-width) solid transparent;
        overflow: hidden;
        visibility: hidden;
        white-space: normal;
        line-height: 1.4;
      }
    `,S`
      :is(select, input, textarea, div, .shown).control {
        inline-size: 0;
        min-inline-size: 100%;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        text-overflow: ellipsis;
      }
      select.control {
        appearance: none;
        cursor: pointer;
      }
      .indicator {
        justify-self: end;
        align-self: center;
        inline-size: var(--astl-select-indicator);
        block-size: var(--astl-select-indicator);
        margin-inline-end: calc(var(--astl-space-2) + var(--astl-outline-width));
        color: var(--astl-ink);
        pointer-events: none;
      }
    `,S`
      div.control {
        display: flex;
        align-items: center;
        align-self: last baseline;
        white-space: normal;
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
      }
      .placeholder {
        color: var(--astl-ink-muted);
      }
    `,S`
      span.control.shown {
        display: flex;
        align-items: center;
        align-self: last baseline;
        border-color: transparent;
        background: transparent;
        white-space: normal;
        overflow-wrap: anywhere;
        hyphens: auto;
        pointer-events: none;
      }
      .box:has(> .shown) > input.control:not(:focus) {
        color: transparent;
      }
      .box:has(> input.control:focus) > .shown {
        visibility: hidden;
      }
    `,S`
      .box.locked {
        vertical-align: bottom;
      }
      textarea.control {
        padding-inline-end: var(--astl-space-2);
        overflow-y: hidden;
        field-sizing: content;
      }
    `,S`
      .listbox {
        position: absolute;
        z-index: 2;
        inset-block-start: calc(100% + var(--astl-space-1));
        inset-inline: 0;
        box-sizing: border-box;
        max-block-size: calc(6 * var(--astl-target-min) + 2 * var(--astl-outline-width));
        overflow-y: auto;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface-raised);
        color: var(--astl-ink);
        white-space: normal;
        line-height: 1.4;
      }
      .listbox[hidden] {
        display: none;
      }
      .option {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-2);
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
      }
      .option:hover {
        background: var(--astl-accent-soft);
      }
    `,S`
      .option[data-active] {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: calc(-1 * var(--astl-focus-width));
        background: var(--astl-selected-soft);
      }
      .option[data-picked] {
        position: relative;
        font-weight: 600;
      }
      .option[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .check {
        flex: none;
        inline-size: 1em;
        block-size: 1em;
      }
      .option:not([data-picked]) .check {
        visibility: hidden;
      }
    `,S`
      .control.tray {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
        max-inline-size: calc(100% - var(--astl-select-icon) - var(--astl-select-tail));
        padding: var(--astl-space-1);
        border-color: transparent;
        background: var(--astl-canvas);
        white-space: normal;
      }
      .chip {
        position: relative;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
      }
      .chip:has(:enabled):hover {
        background: var(--astl-accent-soft);
      }
      .chip:has(:disabled) {
        cursor: default;
      }
      .chip:has(:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
      .separator {
        display: var(--astl-separator-display, none);
        color: var(--astl-ink-muted);
      }
    `,S`
      .chip:has(:checked) {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 var(--astl-outline-width) var(--astl-selected);
      }
      .chip:has(:checked)::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
    `,S`
      @media (forced-colors: active) {
        .chip:has(:checked) {
          forced-color-adjust: none;
          background: var(--astl-selected);
          color: var(--astl-on-accent);
        }
      }
    `,Oy];#e=``;#t=-1/0;constructor(){super(),this.query=null,this.expanded=!1,this.active=-1}get variant(){return this.stringAttribute(`variant`)??`dropdown`}get options(){let e=this.childElements(`astl-option`).map(e=>({id:e.id,label:(e.textContent??``).replace(/\s+/gu,` `).trim(),lang:e.getAttribute(`lang`)??void 0,dir:e.getAttribute(`dir`)??void 0}));return this.booleanAttribute(`shuffle`)?this.shuffled(e):e}setAnswers(e){let t=e[this.id];t!==void 0&&(this.value=this.options.some(e=>e.id===t)?t:``,this.#p())}willUpdate(e){e.has(`disabled`)&&this.disabled&&this.#p()}updated(){!this.expanded||this.active<0||this.renderRoot.querySelector(`.option[data-active]`)?.scrollIntoView({block:`nearest`})}render(){let e=this.options,t=this.verdict,n=t===`correct`?null:this.solutionValue,r=e.find(e=>e.id===n)??null,i=this.uiLanguage,{number:a}=this.context,o=[t===null?``:`verdict`,r===null?``:`solution`].filter(e=>e!==``).join(` `),s=this.contentLang,c={label:a>0?this.t(`ui.label`,{n:a}):this.t(`ui.labelPlain`),verdict:t,describedBy:o===``?void 0:o,lang:s===``?void 0:s},l=this.variant,u=l===`buttons`?this.#s(e,c):this.#n(e,c,l);return x`<span class="select" part="select"
        ><span class=${t===null?`field`:`field verdict`}
          >${u}${this.renderVerdict(t,{hiddenWord:!0,id:`verdict`})}</span
        >${r===null?C:x`<span class="solution" part="solution" id="solution"
                >${X(`correct`)}<span class="astl-vh" lang=${i.lang} dir=${i.dir}
                  >${this.t(`ui.solution`,{answer:r.label})}</span
                ><span aria-hidden="true" lang=${Y(r.lang)} dir=${Y(r.dir)}
                  >${r.label}</span
                ></span
              >`}</span
      >${_x}`}#n(e,t,n){let r=this.t(`ui.choose`),i=this.disabled?this.#l(e,t):n===`search`?this.#i(e,t):this.booleanAttribute(`native`)?this.#r(e,t,r):this.#a(e,t,r),a=[r,...e.map(e=>e.label)];return x`<span class=${this.disabled?`box locked`:`box`}
      >${i}<span class="sizer" aria-hidden="true"
        >${a.map((e,t)=>x`${t>0?x`<br />`:C}<span>${e}</span>`)}</span
      ></span
    >`}#r(e,t,n){let r=this.value,i=this.uiLanguage;return x`<select
        part="control"
        class="control"
        data-verdict=${Y(t.verdict??void 0)}
        lang=${Y(t.lang)}
        aria-label=${t.label}
        aria-invalid=${t.verdict===`incorrect`?`true`:C}
        aria-describedby=${Y(t.describedBy)}
        @change=${e=>this.updateValue(e.target.value)}
      ><option value="" lang=${i.lang} dir=${i.dir} .selected=${Gd(r===``)}>${n}</option
      >${e.map(e=>x`<option
            value=${e.id}
            lang=${Y(e.lang)}
            dir=${Y(e.dir)}
            .selected=${Gd(e.id===r)}
          >${e.label}</option>`)}</select
      >${Ox(`indicator`,Tx)}`}#i(e,t){let n=this.#u(e),r=this.expanded?n[this.active]:void 0,i=e.find(e=>e.id===this.value);return x`<input
        part="control"
        class="control"
        type="text"
        role="combobox"
        size="1"
        data-verdict=${Y(t.verdict??void 0)}
        lang=${Y(t.lang)}
        aria-label=${t.label}
        aria-autocomplete="list"
        aria-expanded=${this.expanded?`true`:`false`}
        aria-controls="listbox"
        aria-activedescendant=${r===void 0?C:(t=>`option-${e.indexOf(t)}`)(r)}
        aria-invalid=${t.verdict===`incorrect`?`true`:C}
        aria-describedby=${Y(t.describedBy)}
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        placeholder=${this.t(`ui.choose`)}
        .value=${Gd(this.query??i?.label??``)}
        @input=${e=>this.#m(e.target.value)}
        @keydown=${e=>this.#S(e)}
        @click=${()=>this.expanded?this.#f():this.#d(-1)}
        @blur=${()=>this.#p()}
      />${t.verdict!==null&&this.query===null&&i!==void 0?x`<span class="control shown" aria-hidden="true" lang=${Y(i.lang)} dir=${Y(i.dir)}
              >${i.label}</span
            >`:C}${Ox(`indicator`,Ex)}${this.#o(e,n,t,`active`)}`}#a(e,t,n){let r=e.find(e=>e.id===this.value),i=this.uiLanguage;return x`<div
        part="control"
        class="control"
        role="combobox"
        tabindex="0"
        data-verdict=${Y(t.verdict??void 0)}
        lang=${Y(t.lang)}
        aria-label=${t.label}
        aria-expanded=${this.expanded?`true`:`false`}
        aria-controls="listbox"
        aria-activedescendant=${this.expanded&&this.active>=0?`option-${this.active}`:C}
        aria-invalid=${t.verdict===`incorrect`?`true`:C}
        aria-describedby=${Y(t.describedBy)}
        @keydown=${this.#x}
        @click=${()=>this.expanded?this.#f():this.#_(this.#g())}
        @blur=${()=>this.#f()}
      >${r===void 0?x`<span class="placeholder" lang=${i.lang} dir=${i.dir}>${n}</span>`:x`<span lang=${Y(r.lang)} dir=${Y(r.dir)}>${r.label}</span>`}</div
      >${Ox(`indicator`,Tx)}${this.#o(e,e,t,`picked`)}`}#o(e,t,n,r){return x`<div
        class="listbox"
        part="listbox"
        role="listbox"
        id="listbox"
        lang=${Y(n.lang)}
        aria-label=${n.label}
        ?hidden=${!this.expanded}
        @mousedown=${e=>e.preventDefault()}
      >${t.map((t,n)=>{let i=n===this.active,a=t.id===this.value;return x`<div
            class="option"
            part=${`option${i?` option-active`:``}${a?` option-picked`:``}`}
            role="option"
            id="option-${e.indexOf(t)}"
            lang=${Y(t.lang)}
            dir=${Y(t.dir)}
            aria-selected=${(r===`picked`?a:i)?`true`:`false`}
            ?data-active=${i}
            ?data-picked=${a}
            @click=${()=>this.#h(t)}
          >${Ox(`check`,Dx)}<span>${t.label}</span></div>`})}</div>`}#s(e,t){let n=e.findIndex(e=>e.id===this.value),r=this.disabled?-1:Math.max(0,n);return x`<span
      part="control"
      class="control tray"
      role="radiogroup"
      data-verdict=${Y(t.verdict??void 0)}
      lang=${Y(t.lang)}
      aria-label=${t.label}
      aria-invalid=${t.verdict===`incorrect`?`true`:C}
      @keydown=${this.#c}
      >${e.map((e,n)=>x`${n>0?kx:C}<label class="chip" part="option"
              ><input
                class="astl-vh"
                type="radio"
                name="option"
                value=${e.id}
                tabindex=${n===r?0:-1}
                .checked=${Gd(e.id===this.value)}
                ?disabled=${this.disabled}
                aria-describedby=${Y(t.describedBy)}
                @change=${()=>this.updateValue(e.id)}
              /><span lang=${Y(e.lang)} dir=${Y(e.dir)}>${e.label}</span></label
            >`)}</span
    >`}#c=e=>{if(e.key!==`Home`&&e.key!==`End`||e.altKey||e.ctrlKey||e.metaKey)return;let t=this.renderRoot.querySelectorAll(`input`),n=t[e.key===`Home`?0:t.length-1];e.preventDefault(),n?.focus(),n?.click()};#l(e,t){let n=e.find(e=>e.id===this.value);return x`<textarea
      part="control"
      class="control"
      data-verdict=${Y(t.verdict??void 0)}
      rows="1"
      cols="1"
      lang=${Y(n?.lang??t.lang)}
      spellcheck="false"
      readonly
      aria-label=${t.label}
      aria-invalid=${t.verdict===`incorrect`?`true`:C}
      aria-describedby=${Y(t.describedBy)}
      .value=${Gd(n?.label??``)}
    ></textarea>`}#u(e){let t=this.contentLang,n=Cx(this.query??``,t);return n===``?e:e.filter(e=>Cx(e.label,t).includes(n))}#d(e){let t=this.#u(this.options).length;this.expanded=t>0,this.active=this.expanded?Math.min(e,t-1):-1,this.announce(this.t(`ui.results`,{count:t}))}#f(){this.expanded=!1,this.active=-1}#p(){this.query=null,this.#f()}#m(e){this.query=e,this.#d(-1);let t=this.contentLang,n=Cx(e,t),r=this.options.filter(e=>n!==``&&Cx(e.label,t)===n);this.updateValue(r.length===1?r[0]?.id??``:``)}#h(e){this.#p(),this.updateValue(e.id)}#g(){return this.options.findIndex(e=>e.id===this.value)}#_(e){this.expanded=this.options.length>0,this.active=this.expanded?e:-1}#v(){let e=this.options[this.active];this.#f(),e!==void 0&&this.updateValue(e.id)}#y(e){return this.#e!==``&&e-this.#t<=vx}#b(e,t){let n=this.contentLang,r=this.options.map(e=>Cx(e.label,n)),i=e=>{let t=[...e],i=t.every(e=>e===t[0]),a=wx(i?t[0]??``:e,n),o=i?this.active+1:Math.max(this.active,0);for(let e=0;e<r.length;e++){let t=(o+e)%r.length;if(a!==``&&r[t]?.startsWith(a))return t}return-1},a=this.#y(t)?this.#e:``,o=a+e,s=i(o);return s<0&&a!==``&&(o=e,s=i(o)),this.#e=s<0?``:o,this.#t=t,s>=0&&(this.active=s),s>=0}#x=e=>{if(e.ctrlKey||e.metaKey||e.isComposing)return;let{key:t}=e,n=this.options.length-1,r=this.expanded,i=()=>e.preventDefault();if(t===`Tab`)r&&this.#v();else if(t===`Escape`){if(!r)return;i(),e.stopPropagation(),this.#f()}else if(t===`ArrowDown`||t===`ArrowUp`)i(),r?e.altKey?t===`ArrowUp`&&this.#v():this.active=t===`ArrowDown`?this.active<0?0:Math.min(this.active+1,n):this.active<0?n:Math.max(this.active-1,0):this.#_(this.#g());else if(t===`Home`||t===`End`)i(),this.#_(t===`Home`?0:n);else if(t===`PageUp`||t===`PageDown`){if(!r)return;i(),this.active=t===`PageDown`?Math.min(this.active+yx,n):Math.max(this.active-yx,0)}else t===` `&&r&&this.#y(e.timeStamp)&&this.#b(t,e.timeStamp)?i():t===`Enter`||t===` `?(i(),r?this.#v():this.#_(this.#g())):[...t].length===1&&!e.altKey&&(i(),r||this.#_(this.#g()),this.#b(t,e.timeStamp))};#S(e){let t=this.#u(this.options),n=t.length-1,r=()=>e.preventDefault();switch(e.key){case`ArrowDown`:r(),e.altKey?this.#d(-1):this.expanded?this.active=Math.min(this.active+1,n):this.#d(0);break;case`ArrowUp`:r(),e.altKey?this.#f():this.expanded?this.active=Math.max(this.active-1,0):this.#d(n);break;case`Home`:case`End`:if(!this.expanded||this.active<0)break;r(),this.active=e.key===`Home`?0:n;break;case`Enter`:{let e=this.expanded?t[this.active]:void 0;e===void 0?this.expanded&&(r(),this.#f()):(r(),this.#h(e));break}case`Escape`:this.expanded?(r(),e.stopPropagation(),this.#f()):((this.query??``)!==``||this.value!==``)&&(r(),this.query=``,this.updateValue(``))}}},jx={manifest:Wg,element:Ax,messages:hx},Mx=`astl.true-false`,Nx=[{namespace:Mx,locale:`en`,messages:l_},{namespace:Mx,locale:`pl`,messages:u_}],Px=E({TrueFalseElement:()=>Lx,trueFalseElement:()=>Rx}),Fx=[`true`,`false`],Ix=e=>e===`true`||e===`false`,Lx=class extends Q{static manifest=o_;static messages=Nx;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={picked:{state:!0}};static styles=[S`
      :host {
        container-type: inline-size;
      }
      .statements {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,S`
      .statement {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        gap: var(--astl-space-2) var(--astl-space-4);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .text {
        display: flex;
        align-items: baseline;
        gap: var(--astl-space-2);
        min-inline-size: 0;
        overflow-wrap: break-word;
      }
      .text > :last-child {
        min-inline-size: 0;
      }
      .pair {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .pair .option {
        flex: 1 1 0;
        max-inline-size: 100%;
        hyphens: manual;
        overflow-wrap: break-word;
      }
      @container (min-inline-size: 36rem) {
        .statement {
          grid-template-columns: minmax(0, 1fr) fit-content(50%);
        }
        .pair {
          display: grid;
          grid-template-columns: 1fr 1fr;
        }
      }
    `,S`
      .number {
        flex: none;
        min-inline-size: 1.5em;
        color: var(--astl-ink-muted);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
    `,S`
      .option {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        font-size: var(--astl-size-ui);
        cursor: pointer;
        overflow: clip;
      }
      .option[data-selected] {
        font-weight: var(--astl-selected-weight);
      }
    `,S`
      .label {
        display: inline-grid;
      }
      .label > * {
        grid-area: 1 / 1;
      }
      .sizer {
        visibility: hidden;
        font-weight: var(--astl-selected-weight);
      }
      .option:has(input:disabled) {
        cursor: default;
      }
    `,S`
      .note {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-4);
        font-size: var(--astl-size-ui);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,py,$];constructor(){super(),this.picked=new Map}get statements(){return this.childElements(`astl-statement`)}get slotIds(){return this.statements.map(e=>e.id)}getAnswers(){let e={};for(let t of this.slotIds){let n=this.picked.get(t);n!==void 0&&(e[t]=n)}return e}setAnswers(e){let t=new Map(this.picked);for(let n of this.slotIds){let r=e[n];r!==void 0&&(Ix(r)?t.set(n,r):t.delete(n))}this.picked=t}units(){let e=this.slotIds;return{answered:e.filter(e=>this.picked.has(e)).length,total:e.length}}get#e(){let[e=``,t=``]=Fx.map(e=>(this.getAttribute(`${e}-label`)??``).trim());return e!==``&&t!==``?{true:e,false:t}:null}render(){let e=this.statements,[t]=e.length===1?e:[],n=t!==void 0&&this.picked.has(t.id)&&this.slotVerdict(t.id)!==null,r=this.uiLanguage,i=this.#e,a=e.length,o=i===null?this.t(`ui.hint`,{count:a}):this.t(`ui.hintNamed`,{count:a,yes:i.true,no:i.false});return x`<fieldset part="true-false">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${r.lang}><bdi>${o}</bdi></span>
      </legend>
      <div class="statements">
        ${ty(e,e=>e.id,(e,t)=>this.#t(e.id,t,i,a>1))}
      </div>
      ${this.renderGroupVerdict(n?null:this.groupVerdict)}
    </fieldset>`}#t(e,t,n,r){let i=this.picked.get(e)??null,a=Object.keys(this.feedback?.slots??{}).length>0,o=i===null?a?`empty`:null:this.slotVerdict(e),s=this.solution?.[e],c=Ix(s)&&o!==`correct`?s:null,l=this.uiLanguage,u=n===null?l:{lang:void 0,dir:void 0},d=e=>n?.[e]??this.t(`ui.${e}`),f=[o===null?``:`verdict-${t}`,c===null?``:`solution-${t}`].filter(e=>e!==``).join(` `);return x`<div class="statement astl-box" part="statement" data-verdict=${Y(o??void 0)}>
      <span class="text" id="text-${t}"
        >${r?x`<span class="number">${t+1}</span>`:C}<span
          ><slot data-statement=${e}></slot></span
      ></span>
      <div class="pair" role="radiogroup" aria-labelledby="text-${t}">
        ${Fx.map(t=>{let n=d(t);return x`<label class="option astl-ring" part="option" ?data-selected=${i===t}>
            <input
              part="control"
              type="radio"
              name=${e}
              value=${t}
              .checked=${Gd(i===t)}
              ?disabled=${this.disabled}
              aria-describedby=${f===``?C:f}
              @change=${()=>this.#n(e,t)}
            />
            <span class="label" lang=${Y(u.lang)} dir=${Y(u.dir)}
              ><span>${n}</span>${Fx.map(e=>x`<span class="sizer" aria-hidden="true">${d(e)}</span>`)}</span
            >
          </label>`})}
      </div>
      ${o===null&&c===null?C:x`<div class="note">
              ${this.renderVerdict(o,{id:`verdict-${t}`})}
              ${c===null?C:x`<p class="astl-solution" part="solution" id="solution-${t}" lang=${l.lang} dir=${l.dir}>
                      ${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`)}</span>
                      <bdi lang=${Y(n===null?void 0:this.contentLang||void 0)}>${d(c)}</bdi>
                    </p>`}
            </div>`}
    </div>`}#n(e,t){if(this.disabled||this.picked.get(e)===t)return;let n=new Map(this.picked);n.set(e,t),this.picked=n,this.emitChange({[e]:t})}},Rx={manifest:o_,element:Lx,messages:Nx},zx=`astl.video`,Bx=[{namespace:zx,locale:`en`,messages:C_},{namespace:zx,locale:`pl`,messages:w_}],Vx=E({VideoElement:()=>Wx,videoElement:()=>Gx}),Hx={youtube:e=>`https://www.youtube-nocookie.com/embed/${encodeURIComponent(e)}?autoplay=1`,vimeo:e=>`https://player.vimeo.com/video/${encodeURIComponent(e)}?autoplay=1&dnt=1`};function Ux(e,t){try{return new Intl.DisplayNames([t],{type:`language`}).of(e)??e}catch{return e}}var Wx=class extends Q{static manifest=b_;static messages=Bx;static properties={playing:{state:!0}};static styles=[S`
      .title {
        margin-block: 0 var(--astl-space-2);
        font-weight: 600;
      }
      .frame {
        box-sizing: border-box;
        display: block;
        inline-size: 100%;
        aspect-ratio: 16 / 9;
        border: 0;
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface-raised);
      }
    `,S`
      .facade {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--astl-space-2);
        margin: 0;
        padding: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        color: var(--astl-ink);
        font: inherit;
        cursor: pointer;
      }
      .facade:hover {
        border-color: var(--astl-accent);
      }
      .facade svg {
        inline-size: 4rem;
        block-size: 4rem;
      }
      .facade circle {
        fill: var(--astl-accent);
      }
      .facade path {
        fill: var(--astl-on-accent);
      }
      .play {
        font-size: 1.25rem;
        font-weight: 600;
      }
      .loads {
        margin-block: var(--astl-space-2) 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
    `,$];constructor(){super(),this.playing=!1}get slotIds(){return[]}getAnswers(){return{}}setAnswers(){}units(){return{answered:0,total:0}}render(){let e=this.stringAttribute(`label`)??``,t=[`youtube`,`vimeo`].find(e=>this.stringAttribute(e));return x`<div part="video">
      <p class="title" part="title" id="title">${e}</p>
      ${t===void 0?this.#e():this.#t(t,e)}
    </div>`}#e(){let e=this.stringAttribute(`captions`),t=this.stringAttribute(`captions-lang`)??`en`;return x`<video
      class="frame"
      part="player"
      controls
      preload="metadata"
      src=${Y(this.stringAttribute(`src`)??void 0)}
      poster=${Y(this.stringAttribute(`poster`)??void 0)}
      crossorigin=${Y(e===null?void 0:`anonymous`)}
      aria-labelledby="title"
    >
      ${e===null?C:x`<track
              kind="captions"
              src=${e}
              srclang=${t}
              label=${Ux(t,this.context.locale)}
              default
            />`}
    </video>`}#t(e,t){if(this.playing)return x`<iframe
        class="frame"
        part="player"
        src=${Hx[e](this.stringAttribute(e)??``)}
        title=${t}
        sandbox="allow-scripts allow-same-origin"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>`;let n=this.uiLanguage;return x`<button
        type="button"
        class="frame facade"
        part="play"
        lang=${n.lang}
        dir=${n.dir}
        aria-labelledby="play title"
        aria-describedby="loads"
        @click=${()=>{this.playing=!0}}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle cx="32" cy="32" r="32"></circle>
          <path d="M25 19v26l21-13z"></path>
        </svg>
        <span class="play" id="play">${this.t(`ui.play`)}</span>
      </button>
      <p class="loads" id="loads" lang=${n.lang} dir=${n.dir} aria-hidden="true">
        ${this.t(`ui.loads`,{provider:e})}
      </p>`}updated(e){e.has(`playing`)&&this.playing&&this.renderRoot.querySelector(`iframe`)?.focus()}},Gx={manifest:b_,element:Wx,messages:Bx},Kx=`astl.word-bank`,qx=[{namespace:Kx,locale:`en`,messages:U_},{namespace:Kx,locale:`pl`,messages:W_}],Jx=E({WordBankElement:()=>$x,wordBankElement:()=>eS}),Yx=``,Xx=250,Zx=w`<path d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,Qx=e=>(e?.textContent??``).replace(/\s+/g,` `).trim(),$x=class extends Q{static manifest=B_;static messages=qx;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static styles=[S`
      .tray {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
      }
      legend {
        float: inline-start;
        inline-size: 100%;
        margin: 0;
        font-size: var(--astl-size-ui);
        line-height: 1.4;
      }
      .words {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      button {
        max-inline-size: 100%;
        overflow-wrap: anywhere;
      }
      .chip:has(button:disabled) {
        border-color: var(--astl-line);
      }
    `,S`
      .chip[data-placed] {
        text-decoration: line-through;
      }
      .chip[data-picked] {
        color: var(--astl-ink);
        font-weight: var(--astl-selected-weight);
      }
      .chip[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .chip[data-dragging] {
        pointer-events: none;
      }
    `,ny,$];#e=new qd(this,{destinations:e=>this.#i(e)===void 0?[Yx,...this.drops.map(e=>e.id)]:[e,...this.words.map(e=>e.id)],current:e=>this.#i(e)===void 0?this.#a(e)?.id??Yx:e,at:(e,t,n)=>{let r=this.getRootNode().elementsFromPoint(e,t);return this.drops.find(e=>e.id!==n&&r.includes(e))?.id??(r.includes(this)?Yx:null)},commit:(e,t)=>this.#s(e,t),say:(e,t,n)=>this.#c(e,t,n),box:`.chip`,hold:Xx,wrap:!0,parts:()=>this.drops});#t=null;#n=``;get pick(){return this.#e}get reuse(){return this.booleanAttribute(`reuse`)}get words(){return this.shuffled(Array.from(this.children).filter(e=>e.localName===`astl-word`&&e.id!==``))}get drops(){return this.id===``||!this.isConnected?[]:[...this.getRootNode().querySelectorAll(`astl-drop`)].filter(e=>e.getAttribute(`bank`)===this.id)}get slotIds(){return[]}getAnswers(){return{}}setAnswers(e){this.#e.reset()}units(){return{answered:0,total:0}}activate(e,t){let n=this.#e;if(!n.tap(t)||this.disabled)return;let r=n.picked;if(r!==null&&this.#i(r)===void 0)n.put(e.id);else if(e.word!==``){let t=e.word;e.place(``),this.#t=e,n.pick(t),this.#t=null}else n.click(t,e.id)}render(){let e=this.uiLanguage,t=this.#e.picked,n=t===null?void 0:this.#i(t),r=n===void 0?t===null?this.t(`ui.hint`):this.t(`ui.hintPicked`,{word:this.#o(t)}):this.t(`ui.hintWaiting`,{n:n.number}),i=new Map(this.reuse?[]:[...this.drops].reverse().map(e=>[e.word,e]));return x`<fieldset class="tray" part="word-bank">
      <legend part="label" lang=${e.lang} dir=${e.dir}>
        <bdi>${this.t(`ui.label`)}</bdi><span class="hint" part="hint"><bdi>${r}</bdi></span>
      </legend>
      <div class="words">
        ${ty(this.words,e=>e.id,e=>this.#r(e.id,n!==void 0,i.get(e.id)))}
      </div>
    </fieldset>`}#r(e,t,n){let r=this.#e,i=this.uiLanguage;return x`<span
      class="chip astl-ring"
      part="word"
      data-word=${e}
      ?data-picked=${r.picked===e}
      ?data-target=${t&&r.target===e}
      ?data-placed=${n!==void 0}
      ?data-dragging=${r.dragging===e}
    >
      <button
        type="button"
        data-word=${e}
        aria-pressed=${r.picked===e?`true`:`false`}
        aria-describedby=${n===void 0?C:`placed-${e}`}
        ?disabled=${this.disabled}
        @click=${n=>r.click(n,e,t?e:void 0)}
        @keydown=${t=>r.keydown(t,e)}
        @pointerdown=${t=>r.pointerdown(t,e)}
        @touchmove=${r.touchmove}
      >
        ${r.picked===e?x`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${Zx}</svg>`:C}<slot data-word=${e}></slot>
      </button>
      ${n===void 0?C:x`<span class="astl-vh" id="placed-${e}" lang=${i.lang} dir=${i.dir}
              >${this.t(`ui.placed`,{n:n.number})}</span
            >`}
    </span>`}updated(){let e=new Map(this.words.map(e=>[e.id,e]));for(let t of this.renderRoot.querySelectorAll(`slot[data-word]`)){let n=e.get(t.dataset.word??``);t.assign(...n?[n]:[])}for(let e of this.drops)e.requestUpdate()}#i(e){return this.drops.find(t=>t.id===e)}#a(e){return this.reuse?void 0:this.drops.find(t=>t.word===e)}#o(e){return Qx(this.words.find(t=>t.id===e))}#s(e,t){let n=this.#i(e),r=n!==void 0&&n.word===``,i=r?t:n?.word??e,a=r?n:this.#i(t);if(this.#n=i,r||n?.place(``),a===void 0)n===void 0&&this.#a(i)?.place(``);else{if(!this.reuse)for(let e of this.drops)e!==a&&e.word===i&&e.place(``);a.place(i)}}#c(e,t,n){let r=e=>this.#i(e)?.number??0,i=this.#o(t),a=this.#t;if(a!==null)return this.t(`ui.announce.out`,{word:i,n:a.number});if(e===`put`){let e=this.#o(this.#n);return n===Yx?this.t(`ui.announce.back`,{word:e}):this.t(`ui.announce.put`,{word:e,n:r(this.#i(n)===void 0?t:n)})}let o=e=>{let t=this.#i(e)?.word??``;return t===``?this.t(`ui.announce.gapEmpty`,{n:r(e)}):this.t(`ui.announce.gap`,{n:r(e),word:this.#o(t)})};if(this.#i(t)!==void 0){if(e===`pick`)return this.t(`ui.announce.wait`,{n:r(t)});if(e===`cancel`)return this.t(`ui.announce.stayEmpty`,{n:r(t)});if(n===t)return o(t);let i=this.#a(n);return i===void 0?this.t(`ui.announce.word`,{word:this.#o(n)}):this.t(`ui.announce.wordPlaced`,{word:this.#o(n),n:i.number})}return e===`pick`?this.t(`ui.announce.pick`,{word:i}):e===`target`?n===Yx?this.t(`ui.announce.bank`):o(n):n===Yx?this.t(`ui.announce.stay`,{word:i}):this.t(`ui.announce.stayGap`,{word:i,n:r(n)})}},eS={manifest:B_,element:$x,messages:qx},tS=`astl.word-search`,nS=[{namespace:tS,locale:`en`,messages:iv},{namespace:tS,locale:`pl`,messages:av}],rS=E({WordSearchElement:()=>lS,wordSearchElement:()=>uS}),iS=e=>(e.textContent??``).replace(/\s+/g,` `).trim(),aS=e=>iS(e)||[...e.querySelectorAll(`img`)].map(e=>e.alt).join(` `).trim(),oS=(e,t)=>e[0]===t[0]&&e[1]===t[1];function sS(e,t){let n=uv(t);return e===t||n!==null&&e===cv(n[1],n[0])}var cS=w`<path d="M4 10h12" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>`,lS=class extends Q{static manifest=tv;static messages=nS;static shadowRootOptions={...T.shadowRootOptions,slotAssignment:`manual`};static properties={lines:{state:!0},anchor:{state:!0},clue:{state:!0},status:{state:!0}};static styles=[S`
      .board {
        --astl-ws-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset));
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--astl-space-4);
      }
      .field {
        flex: 0 1 calc(var(--astl-ws-size) * var(--astl-target-min) + 2 * var(--astl-ws-edge));
        min-inline-size: 0;
        container-type: inline-size;
      }
      .paper {
        --astl-ws-cell: clamp(1.5rem, (100cqi - 2 * var(--astl-ws-edge)) / var(--astl-ws-size), var(--astl-target-min));
        position: relative;
        inline-size: calc(var(--astl-ws-cell) * var(--astl-ws-size));
        padding: var(--astl-ws-edge);
      }
      .grid {
        display: flex;
        flex-direction: column;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .row {
        display: flex;
      }
      .cell {
        box-sizing: border-box;
        display: grid;
        place-items: center;
        flex: none;
        inline-size: var(--astl-ws-cell);
        block-size: var(--astl-ws-cell);
        font-family: var(--astl-font-mono);
        font-size: max(var(--astl-size-small), calc(var(--astl-ws-cell) * 0.55));
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        scroll-margin: var(--astl-ws-edge);
      }
      .grid[aria-disabled] .cell {
        cursor: default;
      }
      .cell[data-first] {
        border-radius: var(--astl-radius-m);
        box-shadow: inset 0 0 0 var(--astl-focus-width) var(--astl-selected);
        font-weight: 800;
      }
      .status {
        margin-block: var(--astl-space-2) 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
    `,S`
      .field {
        overflow-x: auto;
        background:
          linear-gradient(to right, var(--astl-surface) 40%, transparent) left / 2rem 100% no-repeat local,
          linear-gradient(to left, var(--astl-surface) 40%, transparent) right / 2rem 100% no-repeat local,
          radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            left / 0.75rem 100% no-repeat scroll,
          radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            right / 0.75rem 100% no-repeat scroll;
        scrollbar-color: var(--astl-outline) transparent;
      }
    `,S`
      @media (forced-colors: active) {
        .cell[data-first] {
          outline: var(--astl-focus-width) solid var(--astl-selected);
          outline-offset: calc(-1 * var(--astl-focus-width));
        }
      }
    `,S`
      .grid {
        position: relative;
      }
      .lines {
        position: absolute;
        inset: var(--astl-ws-edge);
        inline-size: calc(100% - 2 * var(--astl-ws-edge));
        block-size: calc(100% - 2 * var(--astl-ws-edge));
        overflow: visible;
        pointer-events: none;
        forced-color-adjust: none;
      }
      .lines line {
        stroke: var(--astl-ws-ink);
        stroke-width: 0.76;
        stroke-linecap: round;
      }
      .lines .fill {
        stroke: var(--astl-ws-soft);
        stroke-width: 0.6;
      }
      .lines .draft {
        stroke: var(--astl-selected);
      }
      .lines .draft.fill {
        stroke: var(--astl-selected-soft);
      }
      .lines circle {
        fill: var(--astl-success-soft);
        stroke: var(--astl-success);
        stroke-width: 0.08;
      }
    `,S`
      .words {
        flex: 1 1 12rem;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr));
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .entry {
        position: relative;
        box-sizing: border-box;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
      }
      .entry:has(> [data-clue], > .astl-solution) {
        grid-column: 1 / -1;
      }
      .entry > button {
        flex: 1 1 auto;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .entry > button:disabled {
        cursor: default;
      }
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .sign {
        flex: none;
        display: inline-flex;
        inline-size: 1.1em;
        color: var(--astl-ws-ink);
      }
      .sign > svg {
        inline-size: 1.1em;
        block-size: 1.1em;
      }
      .entry[data-marked] {
        background: var(--astl-ws-soft);
      }
      .entry[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .entry[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .entry > .astl-verdict {
        margin-inline-start: auto;
        padding-inline-end: var(--astl-space-3);
      }
      .entry > .astl-solution {
        flex-basis: 100%;
        padding-inline: var(--astl-space-3);
        padding-block-end: var(--astl-space-2);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,Te(Array.from({length:8},(e,t)=>`[data-palette='${t+1}']{--astl-ws-ink:var(--astl-palette-${t+1});--astl-ws-soft:var(--astl-palette-${t+1}-soft)}`).join(``)),$];#e=null;#t={value:``,rows:[]};#n;constructor(){super(),this.lines=new Map,this.anchor=null,this.clue=null,this.status=``;let e=this;this.#n=new Jd(this,{count:()=>this.#s**2,item:e=>this.renderRoot.querySelector(`[data-cell="${e}"]`),axis:`grid`,get columns(){return e.#s}})}get slotIds(){return this.#c.map(e=>e.id)}getAnswers(){return Object.fromEntries(this.lines)}setAnswers(e){let t=new Map(this.lines);for(let n of this.#c){let r=e[n.id];if(r===void 0)continue;t.delete(n.id);let i=uv(r),a=i===null?null:dv(i[0],i[1],this.#s);a!==null&&(n.clue||this.#f(a,n.letters))&&t.set(n.id,r)}this.lines=t,this.anchor=null,this.clue=null,this.status=``}units(){return{answered:this.lines.size,total:this.#c.length}}render(){let e=this.uiLanguage,t=this.#o,n=t.length,r=this.#c,i=this.#e?.from??this.anchor,a=new Set([...this.lines.values()].flatMap(e=>this.#u(e).map(([e,t])=>e*n+t))),o=this.groupVerdict;return x`<fieldset part="word-search">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${e.lang} dir=${e.dir}>${this.#T(`ui.hint`)}</span>
      </legend>
      <div class="board">
        <div class="field">
          <div class="paper">
            <svg class="lines" part="line" viewBox="0 0 ${n} ${n}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              ${this.#a()}
            </svg>
            <div
              class="grid"
              part="grid"
              role="grid"
              lang=${e.lang}
              aria-label=${this.t(`ui.grid`,{size:n})}
              aria-describedby="instructions"
              aria-disabled=${this.disabled?`true`:C}
              tabindex=${this.disabled?`0`:C}
              @pointerdown=${this.#h}
              @pointermove=${this.#g}
              @pointerup=${this.#_}
              @pointercancel=${this.#v}
              @lostpointercapture=${this.#v}
              @keydown=${this.#y}
            >
              ${t.map((e,t)=>x`<div class="row" role="row">
                  ${e.map((e,r)=>{let o=t*n+r,s=i!==null&&oS(i,[t,r])?`first`:a.has(o)?`marked`:`other`;return x`<div
                      class="cell"
                      part="cell"
                      role="gridcell"
                      data-cell=${o}
                      tabindex=${this.disabled?C:this.#n.tabIndex(o)}
                      aria-label=${this.t(`ui.cell`,{letter:e,row:t+1,column:r+1,state:s})}
                      ?data-first=${s===`first`}
                    >${e}</div>`})}
                </div>`)}
            </div>
          </div>
          <p class="status" part="status" lang=${e.lang} dir=${e.dir} ?hidden=${this.status===``}>${this.status}</p>
        </div>
        <ul class="words" part="words" role="list" aria-label=${this.t(`ui.words`)}>
          ${r.map((e,t)=>this.#r(e,t))}
        </ul>
      </div>
      <span class="astl-vh" id="instructions" lang=${e.lang} dir=${e.dir}>${this.t(`ui.instructions`)}</span>
      <span class="astl-vh" id="list-help" lang=${e.lang} dir=${e.dir}>${this.t(`ui.listHelp`)}</span>
      ${o===null?C:x`<p class="group-verdict" part="verdict" data-verdict=${o}>${Ql(o,(e,t)=>this.t(e,t),e)}</p>`}
    </fieldset>`}#r(e,t){let n=this.uiLanguage,r=this.lines.get(e.id),i=Object.keys(this.feedback?.slots??{}).length>0,a=(r===void 0?i?`empty`:null:this.slotVerdict(e.id))??void 0,o=this.solution?.[e.id],s=o===void 0||r!==void 0&&sS(r,o)?null:o,c=e.clue?r?`ui.marked`:`ui.notMarked`:r?`ui.found`:`ui.notFound`,l=[a&&`verdict-${t}`,s&&`solution-${t}`,this.disabled?``:`list-help`];return x`<li
      class="entry astl-box astl-ring"
      part="word"
      data-item=${e.id}
      data-palette=${Y(r===void 0?void 0:t%8+1)}
      data-verdict=${Y(a)}
      ?data-marked=${r!==void 0}
      ?data-picked=${this.clue===e.id}
    >
      <button
        type="button"
        data-item=${e.id}
        ?data-clue=${e.clue}
        aria-pressed=${e.clue?String(this.clue===e.id):C}
        aria-describedby=${l.filter(Boolean).join(` `)||C}
        ?disabled=${this.disabled}
        @click=${()=>this.#S(e)}
      >
        <span class="sign" aria-hidden="true"
          >${r===void 0?C:x`<svg viewBox="0 0 20 20">${cS}</svg>`}</span
        ><span class="text"><slot data-item=${e.id}></slot></span
        ><span class="astl-vh" lang=${n.lang} dir=${n.dir}>, ${this.t(c)}</span>
      </button>
      ${a===void 0?C:Ql(a,(e,t)=>this.t(e,t),{hiddenWord:!0,id:`verdict-${t}`,part:`verdict`,...n})}
      ${s===null?C:this.#i(s,t,e.clue)}
    </li>`}#i(e,t,n){let r=this.uiLanguage,[[i,a],[o,s]]=uv(e),c={clue:n?`yes`:`no`,word:this.#d(this.#u(e)),fromRow:i+1,fromColumn:a+1,toRow:o+1,toColumn:s+1};return x`<p class="astl-solution" part="solution" id="solution-${t}" data-span=${e} lang=${r.lang} dir=${r.dir}
      >${X(`correct`)}<span class="astl-solution-label">${this.t(`ui.solution`,c)}</span></p
    >`}#a(){let e=(e,t,n,r)=>{let i=uv(e);if(i===null)return C;let[[a,o],[s,c]]=i,l={x1:o+.5,y1:a+.5,x2:c+.5,y2:s+.5};return w`<line class=${t} data-span=${e} data-item=${Y(n)} data-palette=${Y(r)} x1=${l.x1} y1=${l.y1} x2=${l.x2} y2=${l.y2}></line><line class="${t} fill" data-palette=${Y(r)} x1=${l.x1} y1=${l.y1} x2=${l.x2} y2=${l.y2}></line>`},t=e=>w`<g class="solution" data-span=${e}>${this.#u(e).map(([e,t])=>w`<circle cx=${t+.5} cy=${e+.5} r="0.4"></circle>`)}</g>`,n=this.#c,r=this.#e,i=this.#l(this.#n.active),a=r?.from??this.anchor,o=r?.to??i,s=a!==null&&dv(a,o,this.#s)!==null?cv(a,o):null;return w`${n.map((t,n)=>{let r=this.lines.get(t.id);return r===void 0?C:e(r,`found`,t.id,n%8+1)})}${n.map(e=>{let n=this.solution?.[e.id],r=this.lines.get(e.id);return n===void 0||r!==void 0&&sS(r,n)?C:t(n)})}${s===null?C:e(s,`draft`)}`}updated(){let e=this.renderRoot,t=Array.from(this.children).find(e=>e.localName===`astl-prompt`);e.querySelector(`slot.prompt-slot`)?.assign(...t?[t]:[]);let n=new Map(this.#c.map(e=>[e.id,e.el]));for(let t of e.querySelectorAll(`slot[data-item]`)){let e=n.get(t.dataset.item??``);t.assign(...e?[e]:[])}e.querySelector(`.board`)?.style.setProperty(`--astl-ws-size`,`${this.#s}`)}get#o(){let e=this.getAttribute(`grid`)??``;return e!==this.#t.value&&(this.#t={value:e,rows:e.split(` `).filter(e=>e!==``).map(e=>[...e])}),this.#t.rows}get#s(){return this.#o.length}get#c(){return Array.from(this.children).filter(e=>e.localName===`astl-search-word`&&e.id!==``).map(e=>{let t=e.hasAttribute(`clue`);return{id:e.id,el:e,clue:t,letters:t?``:iS(e)}})}#l(e){let t=Math.max(1,this.#s);return[Math.floor(e/t),e%t]}#u(e){let t=uv(e);return(t===null?null:dv(t[0],t[1],this.#s))??[]}#d(e){return e.map(([e,t])=>this.#o[e]?.[t]??``).join(``)}#f(e,t){let n=this.#d(e);return t!==``&&(n===t||[...n].reverse().join(``)===t)}#p(e,t=!1){let n=e.currentTarget.getBoundingClientRect(),r=this.#s,i=Math.floor((e.clientY-n.top)/n.height*r),a=Math.floor((e.clientX-n.left)/n.width*r),o=e=>e>=0&&e<r;if(!t&&!(o(i)&&o(a)))return null;let s=e=>Math.min(Math.max(e,0),r-1);return[s(i),s(a)]}#m(e,t){let n=t[0]-e[0],r=t[1]-e[1],[i,a]=[Math.abs(n),Math.abs(r)],o=i*2<a?[0,Math.sign(r)]:a*2<i?[Math.sign(n),0]:[Math.sign(n),Math.sign(r)],s=o[0]!==0&&o[1]!==0?Math.round((i+a)/2):Math.max(i,a),c=this.#s-1,l=t=>[e[0]+o[0]*t,e[1]+o[1]*t].every(e=>e>=0&&e<=c);for(;s>0&&!l(s);)s--;return[e[0]+o[0]*s,e[1]+o[1]*s]}#h(e){if(this.disabled||e.button!==0||!e.isPrimary)return;let t=this.#p(e);t!==null&&(e.currentTarget.setPointerCapture(e.pointerId),this.#e={pointer:e.pointerId,from:t,to:t},this.#n.focus(t[0]*this.#s+t[1]))}#g(e){let t=this.#e;if(t===null||e.pointerId!==t.pointer)return;let n=this.#m(t.from,this.#p(e,!0));oS(n,t.to)||(this.#e={...t,to:n},this.requestUpdate())}#_(e){let t=this.#e;t!==null&&e.pointerId===t.pointer&&(this.#e=null,oS(t.from,t.to)?this.#b(t.from):(this.anchor=null,this.#x(t.from,t.to)),this.requestUpdate())}#v(e){this.#e?.pointer===e.pointerId&&(this.#e=null,this.requestUpdate())}#y(e){this.disabled||(e.key===`Enter`||e.key===` `?(e.preventDefault(),e.repeat||this.#b(this.#l(this.#n.active))):e.key===`Escape`&&(this.anchor!==null||this.clue!==null)?(e.preventDefault(),this.anchor===null?this.clue=null:this.anchor=null,this.#E(`cancel`)):this.#n.keydown(e))}#b(e){let t=this.anchor;if(t===null){this.anchor=e;let t=this.#d([e]);this.#E(`first`,{letter:t,row:e[0]+1,column:e[1]+1})}else oS(t,e)?(this.anchor=null,this.#E(`cancel`)):(this.anchor=null,this.#x(t,e))}#x(e,t){let n=dv(e,t,this.#s);if(n===null){this.#E(`notStraight`);return}let r=cv(e,t),i=this.#c,a=i.find(e=>e.id===this.clue);if(a!==void 0){this.clue=null,this.#C(a.id,r),this.#E(`saved`,{clue:aS(a.el),...this.#w()});return}let o=i.find(e=>!e.clue&&this.#f(n,e.letters));o===void 0?this.#E(`none`,{letters:this.#d(n)}):this.lines.has(o.id)?this.#E(`again`,{word:o.letters}):(this.#C(o.id,r),this.#E(`found`,{word:o.letters,...this.#w()}))}#S(e){this.disabled||(this.lines.has(e.id)?(this.#C(e.id,``),this.#E(`released`,{word:e.clue?aS(e.el):e.letters,...this.#w()})):e.clue?this.clue===e.id?(this.clue=null,this.#E(`cancel`)):(this.clue=e.id,this.anchor=null,this.#E(`clue`,{clue:aS(e.el)}),this.#n.focus(this.#n.active)):this.#E(`find`,{word:e.letters}))}#C(e,t){let n=new Map(this.lines);t===``?n.delete(e):n.set(e,t),this.lines=n,this.emitChange({[e]:t})}#w(){return{count:this.lines.size,total:this.#c.length}}#T(e,t){let n=this.t(e,t);return this.#c.some(e=>e.clue)?`${n} ${this.t(`ui.hintClues`)}`:n}#E(e,t){this.status=e===`none`?this.#T(`ui.status.none`,t):this.t(`ui.status.${e}`,t),this.announce(this.status)}},uS={manifest:tv,element:lS,messages:nS},dS=E({audioEditor:()=>fS}),fS={manifest:Yd,messages:tf,label:`editor.label`,description:`editor.description`,icon:`speaker-high`,idPrefix:`audio`,template:`<astl-audio id="{{id}}" label="{{t:template.label}}"><astl-transcript>{{t:template.transcript}}</astl-transcript></astl-audio>`,fields:[{kind:`attribute`,name:`label`,label:`editor.title`,help:`editor.titleHelp`},{kind:`attribute`,name:`src`,label:`editor.src`,help:`editor.srcHelp`,accept:`audio/*`},{kind:`text-list`,tag:`astl-transcript`,label:`editor.transcript`,help:`editor.transcriptHelp`,multiline:!0}]},pS=E({calloutEditor:()=>mS}),mS={manifest:cf,messages:mf,label:`editor.label`,description:`editor.description`,icon:`info`,idPrefix:`callout`,template:`<astl-callout id="{{id}}" kind="tip"><p>{{t:template.text}}</p></astl-callout>`,fields:[{kind:`attribute`,name:`kind`,label:`editor.kind`}]},hS=E({categoriseEditor:()=>gS}),gS={manifest:_f,messages:Cf,label:`editor.label`,description:`editor.description`,icon:`kanban`,idPrefix:`cat`,template:`<astl-categorise id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-category id="a">{{t:template.categoryA}}</astl-category><astl-category id="b">{{t:template.categoryB}}</astl-category><astl-card id="a1" category="a">{{t:template.cardA1}}</astl-card><astl-card id="a2" category="a">{{t:template.cardA2}}</astl-card><astl-card id="b1" category="b">{{t:template.cardB1}}</astl-card><astl-card id="b2" category="b">{{t:template.cardB2}}</astl-card></astl-categorise>`,templates:[{id:`sort-into-groups`,label:`template.sort.label`,description:`template.sort.description`,template:`<h3>{{t:template.sort.heading}}</h3><p>{{t:template.sort.instruction}}</p><astl-categorise id="{{id}}"><astl-prompt>{{t:template.sort.prompt}}</astl-prompt><astl-category id="a">{{t:template.sort.groupA}}</astl-category><astl-category id="b">{{t:template.sort.groupB}}</astl-category><astl-card id="a1" category="a">{{t:template.sort.card1}}</astl-card><astl-card id="b1" category="b">{{t:template.sort.card2}}</astl-card><astl-card id="a2" category="a">{{t:template.sort.card3}}</astl-card><astl-card id="b2" category="b">{{t:template.sort.card4}}</astl-card></astl-categorise>`}],fields:[{kind:`child-choice`,tag:`astl-card`,attribute:`category`,options:`astl-category`,label:`editor.cardCategories`,help:`editor.cardCategoriesHelp`},{kind:`child-table`,tag:`astl-category`,columns:[{attribute:`palette`,label:`editor.palette`}],label:`editor.groups`,help:`editor.groupsHelp`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},_S=E({choiceEditor:()=>vS}),vS={manifest:Pf,messages:Bf,label:`editor.label`,description:`editor.description`,icon:`list-checks`,idPrefix:`choice`,template:`<astl-choice id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-option id="a" correct>{{t:template.option1}}</astl-option><astl-option id="b">{{t:template.option2}}</astl-option><astl-option id="c">{{t:template.option3}}</astl-option></astl-choice>`,templates:[{id:`multiple-choice`,label:`template.choice.label`,description:`template.choice.description`,template:`<h3>{{t:template.choice.heading}}</h3><p>{{t:template.choice.instruction}}</p><astl-choice id="{{id}}"><astl-prompt>{{t:template.choice.prompt}}</astl-prompt><astl-option id="a">{{t:template.choice.option1}}</astl-option><astl-option id="b" correct>{{t:template.choice.option2}}</astl-option><astl-option id="c">{{t:template.choice.option3}}</astl-option></astl-choice>`}],fields:[{kind:`child-flag`,tag:`astl-option`,attribute:`correct`,label:`editor.correctOptions`},{kind:`attribute`,name:`multiple`,label:`editor.multiple`},{kind:`attribute`,name:`shuffle`,label:`editor.shuffle`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},yS=E({crosswordEditor:()=>xS}),bS=e=>`<astl-crossword id="{{id}}" rows="5" columns="5">${e}<astl-crossword-word id="w1" answer="{{t:template.crossword.across}}" row="0" column="0" direction="across">{{t:template.crossword.acrossClue}}</astl-crossword-word><astl-crossword-word id="w2" answer="{{t:template.crossword.down}}" row="0" column="0" direction="down">{{t:template.crossword.downClue}}</astl-crossword-word></astl-crossword>`,xS={manifest:Qf,messages:ip,label:`editor.label`,description:`editor.description`,icon:`grid-four`,idPrefix:`crossword`,template:bS(`<astl-prompt>{{t:template.crossword.prompt}}</astl-prompt>`),templates:[{id:`crossword`,label:`template.crossword`,description:`template.crossword.description`,template:`<h3>{{t:template.crossword.heading}}</h3><p>{{t:template.crossword.prompt}}</p>${bS(``)}`}],fields:[{kind:`attribute`,name:`rows`,label:`editor.rows`},{kind:`attribute`,name:`columns`,label:`editor.columns`},{kind:`child-table`,tag:`astl-crossword-word`,label:`editor.words`,help:`editor.wordsHelp`,columns:[{attribute:`answer`,label:`editor.answer`},{attribute:`row`,label:`editor.row`},{attribute:`column`,label:`editor.column`},{attribute:`direction`,label:`editor.direction`}]},{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}]},SS=E({dropEditor:()=>CS}),CS={manifest:Sp,messages:Op,label:`editor.label`,description:`editor.description`,icon:`arrow-square-in`,idPrefix:`drop`,template:`<astl-drop id="{{id}}" answer="a" bank=""></astl-drop>`,companion:{tag:`astl-word-bank`,attribute:`bank`},fields:[{kind:`attribute`,name:`answer`,label:`editor.answer`,help:`editor.answerHelp`,options:{from:`bank`,tag:`astl-word`}},{kind:`attribute`,name:`bank`,label:`editor.bank`,help:`editor.bankHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},wS=E({flashCardsEditor:()=>OS}),TS=`https://assets.example.org/flash-cards/`,ES=(e,t)=>`<astl-front>${e}</astl-front><astl-back>{{t:template.cards.${t}}}</astl-back>`,DS=e=>`<img src="${TS}${e}.svg" alt="{{t:template.cards.${e}}}" width="96" height="96">`,OS={manifest:Lp,messages:Up,label:`editor.label`,description:`editor.description`,icon:`cards`,idPrefix:`cards`,template:`<astl-flash-cards id="{{id}}"><astl-front>{{t:template.front}}</astl-front><astl-back>{{t:template.back}}</astl-back></astl-flash-cards>`,templates:[{id:`flash-cards`,label:`editor.template.cards`,description:`editor.template.cards.description`,template:`<h3>{{t:template.cards.title}}</h3><p>{{t:template.cards.instruction}}</p><astl-flash-cards id="{{id}}">`+ES(DS(`sun`),`sunBack`)+ES(DS(`moon`),`moonBack`)+ES(`{{t:template.cards.mars}}`,`marsBack`)+ES(`{{t:template.cards.saturn}}`,`saturnBack`)+`</astl-flash-cards>`}],fields:[{kind:`text-list`,tag:`astl-back`,label:`editor.backs`,help:`editor.backsHelp`}]},kS=E({gapEditor:()=>AS}),AS={manifest:Yp,messages:tm,label:`editor.label`,description:`editor.description`,icon:`text-t`,idPrefix:`gap`,template:`<astl-gap id="{{id}}" answer="{{selection}}"></astl-gap>`,templates:[{id:`fill-the-gaps`,label:`template.fill.label`,description:`template.fill.description`,template:`<h3>{{t:template.fill.heading}}</h3><p>{{t:template.fill.instruction}}</p><p>{{t:template.fill.start}} <astl-gap id="{{id}}" answer="{{t:template.fill.answer1}}"></astl-gap> {{t:template.fill.middle}} <astl-gap answer="{{t:template.fill.answer2}}"></astl-gap>{{t:template.fill.end}}</p>`}],fields:[{kind:`attribute`,name:`answer`,label:`editor.answer`},{kind:`text-list`,tag:`astl-alt`,label:`editor.alternatives`,help:`editor.alternativesHelp`},{kind:`attribute`,name:`type`,label:`editor.type`},{kind:`attribute`,name:`case`,label:`editor.case`},{kind:`attribute`,name:`marks`,label:`editor.marks`,help:`editor.marksHelp`},{kind:`attribute`,name:`tolerance`,label:`editor.tolerance`},{kind:`attribute`,name:`width`,label:`editor.width`},{kind:`attribute`,name:`points`,label:`editor.points`}]},jS=E({hotspotEditor:()=>MS}),MS={manifest:Cm,messages:km,label:`editor.label`,description:`editor.description`,icon:`crosshair`,idPrefix:`hotspot`,template:`<astl-hotspot id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-hotspot-region id="r1" x="5" y="10" width="40" height="80" label="{{t:template.place1}}" correct></astl-hotspot-region><astl-hotspot-region id="r2" x="55" y="10" width="40" height="80" label="{{t:template.place2}}"></astl-hotspot-region></astl-hotspot>`,templates:[{id:`find-it-in-the-picture`,label:`template.find.label`,description:`template.find.description`,template:`<h3>{{t:template.find.heading}}</h3><p>{{t:template.find.instruction}}</p><astl-hotspot id="{{id}}" multiple><astl-prompt>{{t:template.find.prompt}}</astl-prompt><astl-hotspot-region id="r1" x="4" y="6" width="22" height="26" label="{{t:template.find.topLeft}}" correct></astl-hotspot-region><astl-hotspot-region id="r2" shape="circle" x="85" y="18" r="10" label="{{t:template.find.topRight}}"></astl-hotspot-region><astl-hotspot-region id="r3" shape="circle" x="50" y="50" r="12" label="{{t:template.find.centre}}" correct></astl-hotspot-region><astl-hotspot-region id="r4" shape="circle" x="15" y="82" r="10" label="{{t:template.find.bottomLeft}}"></astl-hotspot-region><astl-hotspot-region id="r5" x="74" y="68" width="22" height="26" label="{{t:template.find.bottomRight}}" correct></astl-hotspot-region></astl-hotspot>`}],fields:[{kind:`picture-regions`,tag:`astl-hotspot-region`,src:`src`,label:`editor.regions`,help:`editor.regionsHelp`},{kind:`attribute`,name:`alt`,label:`editor.alt`,help:`editor.altHelp`},{kind:`child-flag`,tag:`astl-hotspot-region`,attribute:`correct`,label:`editor.correct`,help:`editor.correctHelp`},{kind:`attribute`,name:`multiple`,label:`editor.multiple`},{kind:`attribute`,name:`outline`,label:`editor.outline`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},NS=E({imageDropEditor:()=>PS}),PS={manifest:Bm,messages:Km,label:`editor.label`,description:`editor.description`,icon:`tag`,idPrefix:`image-drop`,template:`<astl-image-drop id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-image-drop-zone id="z1" x="10" y="35" width="30" height="30" answer="l1"></astl-image-drop-zone><astl-image-drop-zone id="z2" x="60" y="35" width="30" height="30" answer="l2"></astl-image-drop-zone><astl-image-drop-label id="l1">{{t:template.label1}}</astl-image-drop-label><astl-image-drop-label id="l2">{{t:template.label2}}</astl-image-drop-label></astl-image-drop>`,templates:[{id:`drag-labels-onto-the-picture`,label:`template.drag.label`,description:`template.drag.description`,template:`<h3>{{t:template.drag.heading}}</h3><p>{{t:template.drag.instruction}}</p><astl-image-drop id="{{id}}"><astl-prompt>{{t:template.drag.prompt}}</astl-prompt><astl-image-drop-zone id="z1" x="20" y="5" width="60" height="25" answer="l1"></astl-image-drop-zone><astl-image-drop-zone id="z2" x="20" y="37.5" width="60" height="25" answer="l2"></astl-image-drop-zone><astl-image-drop-zone id="z3" x="20" y="70" width="60" height="25" answer="l3"></astl-image-drop-zone><astl-image-drop-label id="l1">{{t:template.drag.label1}}</astl-image-drop-label><astl-image-drop-label id="l2">{{t:template.drag.label2}}</astl-image-drop-label><astl-image-drop-label id="l3">{{t:template.drag.label3}}</astl-image-drop-label><astl-image-drop-label id="l4">{{t:template.drag.label4}}</astl-image-drop-label></astl-image-drop>`}],fields:[{kind:`picture-regions`,tag:`astl-image-drop-zone`,src:`src`,label:`editor.zones`,help:`editor.zonesHelp`},{kind:`attribute`,name:`alt`,label:`editor.alt`,help:`editor.altHelp`},{kind:`child-choice`,tag:`astl-image-drop-zone`,attribute:`answer`,options:`astl-image-drop-label`,label:`editor.answers`,help:`editor.answersHelp`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},FS=E({imageLabelEditor:()=>IS}),IS={manifest:ih,messages:uh,label:`editor.label`,description:`editor.description`,icon:`map-pin`,idPrefix:`image-label`,template:`<astl-image-label id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-image-label-pin id="p1" x="30" y="50" label="{{t:template.answer1}}"></astl-image-label-pin><astl-image-label-pin id="p2" x="70" y="50" label="{{t:template.answer2}}"></astl-image-label-pin></astl-image-label>`,templates:[{id:`label-the-picture`,label:`template.label.label`,description:`template.label.description`,template:`<h3>{{t:template.label.heading}}</h3><p>{{t:template.label.instruction}}</p><astl-image-label id="{{id}}"><astl-prompt>{{t:template.label.prompt}}</astl-prompt><astl-image-label-pin id="p1" x="50" y="15" label="{{t:template.label.top}}"></astl-image-label-pin><astl-image-label-pin id="p2" x="50" y="50" label="{{t:template.label.centre}}" alternatives="{{t:template.label.centreAlternative}}"></astl-image-label-pin><astl-image-label-pin id="p3" x="50" y="85" label="{{t:template.label.bottom}}"></astl-image-label-pin></astl-image-label>`}],fields:[{kind:`picture-points`,tag:`astl-image-label-pin`,src:`src`,label:`editor.pins`,help:`editor.pinsHelp`},{kind:`attribute`,name:`alt`,label:`editor.alt`,help:`editor.altHelp`},{kind:`child-text`,tag:`astl-image-label-pin`,attribute:`alternatives`,label:`editor.alternatives`,help:`editor.alternativesHelp`},{kind:`attribute`,name:`case`,label:`editor.case`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},LS=E({longAnswerEditor:()=>RS}),RS={manifest:bh,messages:Eh,label:`editor.label`,description:`editor.description`,icon:`note-pencil`,idPrefix:`answer`,template:`<astl-long-answer id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-long-answer>`,templates:[{id:`write-your-answer`,label:`editor.template.write`,description:`editor.template.write.description`,template:`<h3>{{t:template.write.title}}</h3><p>{{t:template.write.instruction}}</p><astl-long-answer id="{{id}}" rows="6" minlength="100" maxlength="800" placeholder="{{t:template.write.placeholder}}"><astl-prompt>{{t:template.write.question}}</astl-prompt></astl-long-answer>`}],fields:[{kind:`attribute`,name:`rows`,label:`editor.rows`,help:`editor.rowsHelp`},{kind:`attribute`,name:`minlength`,label:`editor.minlength`,help:`editor.minlengthHelp`},{kind:`attribute`,name:`maxlength`,label:`editor.maxlength`,help:`editor.maxlengthHelp`},{kind:`attribute`,name:`placeholder`,label:`editor.placeholder`}]},zS=E({markWordsEditor:()=>HS}),BS=(e,t,n=!1)=>`<astl-mark-word id="${e}"${n?` correct`:``}>{{t:template.${t}}}</astl-mark-word>`,VS=(e,t)=>`<p>${[1,2,3,4].map(n=>BS(`${e}${n}`,`odd.${e}${n}`,n===t)).join(` `)}</p>`,HS={manifest:jh,messages:Lh,label:`editor.label`,description:`editor.description`,icon:`highlighter`,idPrefix:`mark-words`,template:`<astl-mark-words id="{{id}}"><p>{{t:template.before}} ${BS(`w1`,`word`,!0)} {{t:template.after}}</p></astl-mark-words>`,templates:[{id:`select-words`,label:`template.select.label`,description:`template.select.description`,template:`<h3>{{t:template.select.heading}}</h3><p>{{t:template.select.instruction}}</p><astl-mark-words id="{{id}}"><astl-prompt>{{t:template.select.prompt}}</astl-prompt><p>{{t:template.select.before}} ${BS(`w1`,`select.word1`,!0)} {{t:template.select.middle}} ${BS(`w2`,`select.word2`)} {{t:template.select.and}} ${BS(`w3`,`select.word3`,!0)} {{t:template.select.after}}</p></astl-mark-words>`},{id:`odd-word`,label:`template.odd.label`,description:`template.odd.description`,icon:`strikethrough`,template:`<h3>{{t:template.odd.heading}}</h3><p>{{t:template.odd.instruction}}</p><astl-mark-words id="{{id}}" variant="strike"><astl-prompt>{{t:template.odd.prompt}}</astl-prompt>${VS(`a`,3)}${VS(`b`,4)}${VS(`c`,2)}</astl-mark-words>`}],fields:[{kind:`attribute`,name:`variant`,label:`editor.variant`},{kind:`child-flag`,tag:`astl-mark-word`,attribute:`correct`,label:`editor.correct`,help:`editor.correctHelp`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}],wrap:{label:`editor.wrap`,child:`astl-mark-word`,attributes:{correct:``}}},US=E({matchEditor:()=>KS}),WS=(e,t,n)=>`<astl-match id="{{id}}"${t}>${n}`+[`1`,`2`,`3`].map((t,n)=>`<astl-row id="r${t}" column="${`abc`[n]}">{{t:template.${e}.row${t}}}</astl-row>`).join(``)+[`A`,`B`,`C`].map(t=>`<astl-column id="${t.toLowerCase()}">{{t:template.${e}.column${t}}}</astl-column>`).join(``)+`</astl-match>`,GS=(e,t=``)=>`<h3>{{t:template.${e}.heading}}</h3><p>{{t:template.${e}.prompt}}</p>${WS(e,t,``)}`,KS={manifest:Uh,messages:Yh,label:`editor.label`,description:`editor.description`,icon:`arrows-left-right`,idPrefix:`match`,template:WS(`matching`,``,`<astl-prompt>{{t:template.matching.prompt}}</astl-prompt>`),templates:[{id:`matching`,label:`template.matching`,description:`template.matching.description`,template:GS(`matching`)},{id:`join-the-lines`,label:`template.lines`,description:`template.lines.description`,template:GS(`lines`,` variant="lines"`)}],fields:[{kind:`child-choice`,tag:`astl-row`,attribute:`column`,options:`astl-column`,label:`editor.answers`,help:`editor.answersHelp`},{kind:`attribute`,name:`variant`,label:`editor.layout`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}]},qS=E({memoryEditor:()=>YS}),JS=e=>`<astl-memory id="{{id}}">${e}`+[`1`,`2`,`3`].map(e=>`<astl-card-a id="a${e}">{{t:template.memory.a${e}}}</astl-card-a><astl-card-b id="b${e}" pair="a${e}">{{t:template.memory.b${e}}}</astl-card-b>`).join(``)+`</astl-memory>`,YS={manifest:sg,messages:pg,label:`editor.label`,description:`editor.description`,icon:`cards`,idPrefix:`memory`,template:JS(`<astl-prompt>{{t:template.memory.prompt}}</astl-prompt>`),templates:[{id:`memory`,label:`template.memory`,description:`template.memory.description`,template:`<h3>{{t:template.memory.heading}}</h3><p>{{t:template.memory.prompt}}</p>${JS(``)}`}],fields:[{kind:`child-choice`,tag:`astl-card-b`,attribute:`pair`,options:`astl-card-a`,label:`editor.pairs`,help:`editor.pairsHelp`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}]},XS=E({orderEditor:()=>ZS}),ZS={manifest:Dg,messages:Ng,label:`editor.label`,description:`editor.description`,icon:`list-numbers`,idPrefix:`order`,template:`<astl-order id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-item id="a">{{t:template.item1}}</astl-item><astl-item id="b">{{t:template.item2}}</astl-item><astl-item id="c">{{t:template.item3}}</astl-item></astl-order>`,templates:[{id:`ordering`,label:`template.cycle.label`,description:`template.cycle.description`,template:`<h3>{{t:template.cycle.heading}}</h3><p>{{t:template.cycle.instruction}}</p><astl-order id="{{id}}"><astl-prompt>{{t:template.cycle.prompt}}</astl-prompt><astl-item id="a">{{t:template.cycle.item1}}</astl-item><astl-item id="b">{{t:template.cycle.item2}}</astl-item><astl-item id="c">{{t:template.cycle.item3}}</astl-item><astl-item id="d">{{t:template.cycle.item4}}</astl-item></astl-order>`}],fields:[{kind:`attribute`,name:`scoring`,label:`editor.scoring`,help:`editor.scoringHelp`},{kind:`attribute`,name:`variant`,label:`editor.variant`,help:`editor.variantHelp`},{kind:`attribute`,name:`points`,label:`editor.points`}]},QS=E({selectEditor:()=>$S}),$S={manifest:Wg,messages:Xg,label:`editor.label`,description:`editor.description`,icon:`caret-circle-down`,idPrefix:`select`,template:`<astl-select id="{{id}}"><astl-option id="a" correct>{{t:template.option1}}</astl-option><astl-option id="b">{{t:template.option2}}</astl-option><astl-option id="c">{{t:template.option3}}</astl-option></astl-select>`,templates:[{id:`choose-from-a-list`,label:`template.list.label`,description:`template.list.description`,template:`<h3>{{t:template.list.heading}}</h3><p>{{t:template.list.instruction}}</p><p>{{t:template.list.start}} <astl-select id="{{id}}"><astl-option id="a">{{t:template.list.option1}}</astl-option><astl-option id="b" correct>{{t:template.list.option2}}</astl-option><astl-option id="c">{{t:template.list.option3}}</astl-option></astl-select>{{t:template.list.end}}</p>`},{id:`click-the-right-word`,label:`template.click.label`,description:`template.click.description`,template:`<h3>{{t:template.click.heading}}</h3><p>{{t:template.click.instruction}}</p><p>{{t:template.click.start1}} <astl-select id="{{id}}" variant="buttons"><astl-option id="a">{{t:template.click.option1a}}</astl-option><astl-option id="b" correct>{{t:template.click.option1b}}</astl-option><astl-option id="c">{{t:template.click.option1c}}</astl-option></astl-select>{{t:template.click.end}}</p><p>{{t:template.click.start2}} <astl-select variant="buttons"><astl-option id="a">{{t:template.click.option2a}}</astl-option><astl-option id="b" correct>{{t:template.click.option2b}}</astl-option></astl-select>{{t:template.click.end}}</p>`}],fields:[{kind:`child-flag`,tag:`astl-option`,attribute:`correct`,label:`editor.correctOption`,help:`editor.correctOptionHelp`},{kind:`attribute`,name:`shuffle`,label:`editor.shuffle`},{kind:`attribute`,name:`points`,label:`editor.points`},{kind:`attribute`,name:`variant`,label:`editor.variant`},{kind:`attribute`,name:`native`,label:`editor.native`,help:`editor.nativeHelp`,variants:[`dropdown`]}]},eC=E({trueFalseEditor:()=>tC}),tC={manifest:o_,messages:f_,label:`editor.label`,description:`editor.description`,icon:`toggle-left`,idPrefix:`tf`,template:`<astl-true-false id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt><astl-statement id="s1" answer="true">{{t:template.statement1}}</astl-statement><astl-statement id="s2" answer="false">{{t:template.statement2}}</astl-statement></astl-true-false>`,templates:[{id:`true-or-false`,label:`template.tf.label`,description:`template.tf.description`,template:`<h3>{{t:template.tf.heading}}</h3><p>{{t:template.tf.instruction}}</p><astl-true-false id="{{id}}"><astl-statement id="s1" answer="true">{{t:template.tf.statement1}}</astl-statement><astl-statement id="s2" answer="false">{{t:template.tf.statement2}}</astl-statement><astl-statement id="s3" answer="true">{{t:template.tf.statement3}}</astl-statement></astl-true-false>`}],fields:[{kind:`child-choice`,tag:`astl-statement`,attribute:`answer`,label:`editor.answers`},{kind:`attribute`,name:`true-label`,label:`editor.trueLabel`,help:`editor.labelsHelp`},{kind:`attribute`,name:`false-label`,label:`editor.falseLabel`},{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}]},nC=E({videoEditor:()=>rC}),rC={manifest:b_,messages:E_,label:`editor.label`,description:`editor.description`,icon:`film-strip`,idPrefix:`video`,template:`<astl-video id="{{id}}" label="{{t:template.label}}"></astl-video>`,templates:[{id:`watch-then-answer`,label:`editor.template.watch`,description:`editor.template.watch.description`,template:`<h3>{{t:template.watch.title}}</h3><p>{{t:template.watch.instruction}}</p><astl-callout kind="tip"><p>{{t:template.watch.tip}}</p></astl-callout><astl-video id="{{id}}" label="{{t:template.watch.label}}" youtube="https://youtu.be/Bq7mT2kWx4E"></astl-video><p>{{t:template.watch.sentence}} <astl-gap answer="{{t:template.watch.gap}}"></astl-gap>.</p>`}],fields:[{kind:`attribute`,name:`label`,label:`editor.title`,help:`editor.titleHelp`},{kind:`attribute`,name:`youtube`,label:`editor.youtube`,help:`editor.youtubeHelp`},{kind:`attribute`,name:`vimeo`,label:`editor.vimeo`,help:`editor.vimeoHelp`},{kind:`attribute`,name:`src`,label:`editor.src`,help:`editor.srcHelp`,accept:`video/mp4,video/webm`},{kind:`attribute`,name:`poster`,label:`editor.poster`,help:`editor.posterHelp`,accept:`image/*`},{kind:`attribute`,name:`captions`,label:`editor.captions`,help:`editor.captionsHelp`,accept:`.vtt,text/vtt`},{kind:`attribute`,name:`captions-lang`,label:`editor.captionsLang`,help:`editor.captionsLangHelp`}]},iC=E({wordBankEditor:()=>aC}),aC={manifest:B_,messages:K_,label:`editor.label`,description:`editor.description`,icon:`cards`,idPrefix:`bank`,template:`<astl-word-bank id="{{id}}"><astl-word id="a">{{t:template.word1}}</astl-word><astl-word id="b">{{t:template.word2}}</astl-word><astl-word id="c" distractor>{{t:template.word3}}</astl-word></astl-word-bank>`,templates:[{id:`drag-words`,label:`editor.template.dragWords`,description:`editor.template.dragWords.description`,template:`<h3>{{t:template.dragWords.heading}}</h3><p>{{t:template.dragWords.instruction}}</p><astl-word-bank id="{{id}}"><astl-word id="a">{{t:template.dragWords.answer1}}</astl-word><astl-word id="b">{{t:template.dragWords.answer2}}</astl-word><astl-word id="c" distractor>{{t:template.dragWords.distractor}}</astl-word></astl-word-bank><p>{{t:template.dragWords.start}} <astl-drop answer="a"></astl-drop>{{t:template.dragWords.middle}} <astl-drop answer="b"></astl-drop>{{t:template.dragWords.end}}</p>`}],fields:[{kind:`child-flag`,tag:`astl-word`,attribute:`distractor`,label:`editor.distractors`,help:`editor.distractorsHelp`},{kind:`attribute`,name:`reuse`,label:`editor.reuse`,help:`editor.reuseHelp`}]},oC=E({wordSearchEditor:()=>uC}),sC=[`right`,`down`,`down-right`,`left`,`up`,`up-left`,`down-left`,`up-right`],cC=`<astl-word-search id="{{id}}" right down down-right>`,lC=[1,2,3].map(e=>`<astl-search-word id="w${e}">{{t:template.word${e}}}</astl-search-word>`).join(``),uC={manifest:tv,messages:sv,label:`editor.label`,description:`editor.description`,icon:`magnifying-glass`,idPrefix:`word-search`,template:`${cC}<astl-prompt>{{t:template.instruction}}</astl-prompt>${lC}</astl-word-search>`,templates:[{id:`word-search`,label:`editor.template.wordSearch`,description:`editor.template.wordSearch.description`,template:`<h3>{{t:template.title}}</h3><p>{{t:template.instruction}}</p>${cC}${lC}</astl-word-search>`}],fields:[{kind:`child-text`,tag:`astl-search-word`,attribute:`word`,label:`editor.words`,help:`editor.wordsHelp`},{kind:`attribute`,name:`size`,label:`editor.size`,help:`editor.sizeHelp`},...sC.map(e=>({kind:`attribute`,name:e,label:`editor.${e}`,...e===`right`?{help:`editor.rightHelp`}:{}})),{kind:`attribute`,name:`scoring`,label:`editor.scoring`},{kind:`attribute`,name:`points`,label:`editor.points`}]},dC=Object.assign({"../../../../packages/components/src/audio/definition.ts":nf,"../../../../packages/components/src/callout/definition.ts":hf,"../../../../packages/components/src/categorise/definition.ts":wf,"../../../../packages/components/src/choice/definition.ts":Vf,"../../../../packages/components/src/crossword/definition.ts":ap,"../../../../packages/components/src/drop/definition.ts":kp,"../../../../packages/components/src/flash-cards/definition.ts":Wp,"../../../../packages/components/src/gap/definition.ts":nm,"../../../../packages/components/src/hotspot/definition.ts":Am,"../../../../packages/components/src/image-drop/definition.ts":qm,"../../../../packages/components/src/image-label/definition.ts":dh,"../../../../packages/components/src/long-answer/definition.ts":Dh,"../../../../packages/components/src/mark-words/definition.ts":Rh,"../../../../packages/components/src/match/definition.ts":Xh,"../../../../packages/components/src/memory/definition.ts":mg,"../../../../packages/components/src/order/definition.ts":Pg,"../../../../packages/components/src/select/definition.ts":Zg,"../../../../packages/components/src/true-false/definition.ts":p_,"../../../../packages/components/src/video/definition.ts":D_,"../../../../packages/components/src/word-bank/definition.ts":q_,"../../../../packages/components/src/word-search/definition.ts":fv}),fC=Object.assign({"../../../../packages/components/src/audio/element.ts":Gv,"../../../../packages/components/src/callout/element.ts":Xv,"../../../../packages/components/src/categorise/element.ts":ay,"../../../../packages/components/src/choice/element.ts":gy,"../../../../packages/components/src/crossword/element.ts":Sy,"../../../../packages/components/src/drop/element.ts":jy,"../../../../packages/components/src/flash-cards/element.ts":Ry,"../../../../packages/components/src/gap/element.ts":Wy,"../../../../packages/components/src/hotspot/element.ts":ob,"../../../../packages/components/src/image-drop/element.ts":fb,"../../../../packages/components/src/image-label/element.ts":xb,"../../../../packages/components/src/long-answer/element.ts":Db,"../../../../packages/components/src/mark-words/element.ts":Pb,"../../../../packages/components/src/match/element.ts":Bb,"../../../../packages/components/src/memory/element.ts":Yb,"../../../../packages/components/src/order/element.ts":ax,"../../../../packages/components/src/select/element.ts":gx,"../../../../packages/components/src/true-false/element.ts":Px,"../../../../packages/components/src/video/element.ts":Vx,"../../../../packages/components/src/word-bank/element.ts":Jx,"../../../../packages/components/src/word-search/element.ts":rS}),pC=Object.assign({"../../../../packages/components/src/audio/editor.ts":dS,"../../../../packages/components/src/callout/editor.ts":pS,"../../../../packages/components/src/categorise/editor.ts":hS,"../../../../packages/components/src/choice/editor.ts":_S,"../../../../packages/components/src/crossword/editor.ts":yS,"../../../../packages/components/src/drop/editor.ts":SS,"../../../../packages/components/src/flash-cards/editor.ts":wS,"../../../../packages/components/src/gap/editor.ts":kS,"../../../../packages/components/src/hotspot/editor.ts":jS,"../../../../packages/components/src/image-drop/editor.ts":NS,"../../../../packages/components/src/image-label/editor.ts":FS,"../../../../packages/components/src/long-answer/editor.ts":LS,"../../../../packages/components/src/mark-words/editor.ts":zS,"../../../../packages/components/src/match/editor.ts":US,"../../../../packages/components/src/memory/editor.ts":qS,"../../../../packages/components/src/order/editor.ts":XS,"../../../../packages/components/src/select/editor.ts":QS,"../../../../packages/components/src/true-false/editor.ts":eC,"../../../../packages/components/src/video/editor.ts":nC,"../../../../packages/components/src/word-bank/editor.ts":iC,"../../../../packages/components/src/word-search/editor.ts":oC}),mC=e=>typeof e==`object`&&!!e,hC=e=>mC(e)&&mC(e.manifest)&&typeof e.manifest.tag==`string`,gC=(e,t)=>e.manifest.display===t.manifest.display?e.manifest.tag.localeCompare(t.manifest.tag):e.manifest.display===`inline`?-1:1;function _C(e,t){return Object.values(e).flatMap(e=>Object.values(e).filter(t)).sort(gC)}var vC=_C(dC,e=>hC(e)&&typeof e.slots==`function`&&typeof e.toView==`function`),yC=_C(fC,e=>hC(e)&&typeof e.element==`function`&&Array.isArray(e.messages)),bC=_C(pC,e=>hC(e)&&typeof e.template==`string`);function xC(){return document.documentElement.dataset.theme===`dark`?`dark`:`light`}function SC(e){e(xC()),new MutationObserver(()=>e(xC())).observe(document.documentElement,{attributes:!0,attributeFilter:[`data-theme`]})}export{Ze as A,Ve as B,Wl as C,Jo as D,Kc as E,zt as F,D as H,Gt as I,mt as L,nt as M,Ht as N,us as O,tt as P,Kt as R,Y as S,zl as T,O as U,Be as V,Le as W,pu as _,yC as a,Xl as b,Hd as c,jd as d,Ed as f,Z as g,Du as h,bC as i,Rt as j,ln as k,Nd as l,Mu as m,xC as n,Jd as o,id as p,vC as r,Gd as s,SC as t,Pd as u,mu as v,J as w,Yl as x,Ql as y,Bt as z};