var e=`<astl-doc lang="en">
  <astl-page id="p1" label="Animals">
    <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>, and a trout is a <astl-gap id="g2" answer="fish"></astl-gap>.</p>
    <astl-choice id="q1" multiple scoring="per-option">
      <astl-prompt>Which animals are mammals?</astl-prompt>
      <astl-option id="a" correct>Otter</astl-option>
      <astl-option id="b">Trout</astl-option>
      <astl-option id="c" correct>Mole</astl-option>
    </astl-choice>
  </astl-page>
  <astl-page id="p2" label="Numbers">
    <p>Half of one is <astl-gap id="g3" type="number" answer="0.5"></astl-gap>.</p>
    <astl-choice id="q2">
      <astl-prompt>How many legs does a spider have?</astl-prompt>
      <astl-option id="a">Six</astl-option>
      <astl-option id="b" correct>Eight</astl-option>
      <astl-option id="c">Ten</astl-option>
    </astl-choice>
  </astl-page>
</astl-doc>
`,t=`<!doctype html>
<html lang="en" data-theme="auto">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Animals and numbers</title>
    <link rel="icon" href="data:," />
    <!-- The bundle registers <astl-player>, the built-in components and the in-browser compiler. -->
    <script type="module" src="../../packages/astrolabe/dist/cdn/astrolabe.js"><\/script>
    <!-- Optional: the same --astl-* tokens for the page around the player (light, dark, high contrast). -->
    <link rel="stylesheet" href="../../packages/astrolabe/dist/cdn/astrolabe.css" />
    <style>
      astl-player:not(:defined) {
        visibility: hidden;
      }
      body {
        margin: 0;
        background: var(--astl-canvas, #f3f4f6);
        color: var(--astl-ink, #16191d);
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif;
        line-height: 1.5;
      }
      main {
        box-sizing: border-box;
        max-inline-size: 760px;
        margin-inline: auto;
        padding-block: 32px 48px;
      }
      /* The player pads its own content by 16px: the header uses the same gutter, so both line up. */
      header {
        padding-inline: 16px;
      }
      h1 {
        margin-block: 0 8px;
        font-size: 1.75rem;
        line-height: 1.2;
      }
      header p {
        margin-block: 0;
        color: var(--astl-ink-muted, #4f5763);
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <h1>Animals and numbers</h1>
        <p>Fill in the gaps, tick the answers and press “Check”. Your answers stay in this browser.</p>
      </header>
      <astl-player locale="en" persist>
        <astl-doc lang="en">
          <astl-page id="p1" label="Animals">
            <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>, and a trout is a <astl-gap id="g2" answer="fish"></astl-gap>.</p>
            <astl-choice id="q1" multiple scoring="per-option">
              <astl-prompt>Which animals are mammals?</astl-prompt>
              <astl-option id="a" correct>Otter</astl-option>
              <astl-option id="b">Trout</astl-option>
              <astl-option id="c" correct>Mole</astl-option>
            </astl-choice>
          </astl-page>
          <astl-page id="p2" label="Numbers">
            <p>Half of one is <astl-gap id="g3" type="number" answer="0.5"></astl-gap>.</p>
            <astl-choice id="q2">
              <astl-prompt>How many legs does a spider have?</astl-prompt>
              <astl-option id="a">Six</astl-option>
              <astl-option id="b" correct>Eight</astl-option>
              <astl-option id="c">Ten</astl-option>
            </astl-choice>
          </astl-page>
        </astl-doc>
      </astl-player>
    </main>
  </body>
</html>
`;function n(e){let t=/^([ \t]*)<astl-doc[\s\S]*?<\/astl-doc>/m.exec(e);if(t===null)throw Error(`no <astl-doc> in the page`);let n=t[1]??``;return t[0].split(`
`).map(e=>e.startsWith(n)?e.slice(n.length):e).join(`
`)}var r=n(t);n(e);var i=`<astl-doc lang="en">
  <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>How many legs does a spider have?</astl-prompt>
    <astl-option id="a" correct>Eight</astl-option>
    <astl-option id="b">Six</astl-option>
  </astl-choice>
</astl-doc>`;export{r as n,i as t};