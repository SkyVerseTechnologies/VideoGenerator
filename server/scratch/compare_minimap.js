const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 400, deviceScaleFactor: 1 });
  
  const testCodeHtml = `
    <span style="color:#569cd6;">function</span> <span style="color:#dcdcaa;">runExample</span>() {<br>
    &nbsp;&nbsp;<span style="color:#569cd6;">const</span> <span style="color:#4fc1ff;">data</span> = [<span style="color:#b5cea8;">10</span>, <span style="color:#b5cea8;">20</span>, <span style="color:#b5cea8;">30</span>, <span style="color:#b5cea8;">40</span>, <span style="color:#b5cea8;">50</span>];<br>
    &nbsp;&nbsp;<span style="color:#569cd6;">const</span> <span style="color:#4fc1ff;">total</span> = <span style="color:#4fc1ff;">data</span>.<span style="color:#dcdcaa;">reduce</span>((<span style="color:#9cdcfe;">a</span>, <span style="color:#9cdcfe;">b</span>) =&gt; <span style="color:#9cdcfe;">a</span> + <span style="color:#9cdcfe;">b</span>, <span style="color:#b5cea8;">0</span>);<br>
    &nbsp;&nbsp;<span style="color:#9cdcfe;">console</span>.<span style="color:#dcdcaa;">log</span>(<span style="color:#ce9178;">"Computed total:"</span>, <span style="color:#4fc1ff;">total</span>);<br>
    }<br><br>
    <span style="color:#dcdcaa;">runExample</span>();
  `;
  
  await page.setContent(`
    <html>
      <body style="background:#131314; margin:0; padding:30px; display:flex; gap:30px;">
        <!-- Option A: Direct tiny font-size: 2.5px -->
        <div style="background:#131314; width:72px; padding:4px; border:1px solid #333;">
          <div style="color:#888; font-size:9px; margin-bottom:5px;">Direct 2.5px</div>
          <div id="optA" style="font-family:'Cascadia Code', Consolas, monospace; font-size:2.5px; line-height:3.5px; white-space:pre-wrap; word-break:break-all;">
            ${testCodeHtml}
          </div>
        </div>

        <!-- Option B: Direct tiny font-size: 3px -->
        <div style="background:#131314; width:72px; padding:4px; border:1px solid #333;">
          <div style="color:#888; font-size:9px; margin-bottom:5px;">Direct 3px</div>
          <div id="optB" style="font-family:'Cascadia Code', Consolas, monospace; font-size:3px; line-height:4.2px; white-space:pre-wrap; word-break:break-all;">
            ${testCodeHtml}
          </div>
        </div>

        <!-- Option C: Scale transform 0.25 from 10px -->
        <div style="background:#131314; width:72px; padding:4px; border:1px solid #333; overflow:hidden;">
          <div style="color:#888; font-size:9px; margin-bottom:5px;">Scale 0.25</div>
          <div id="optC" style="font-family:'Cascadia Code', Consolas, monospace; font-size:10px; line-height:14px; transform:scale(0.25); transform-origin:top left; width:280px; white-space:pre-wrap;">
            ${testCodeHtml}
          </div>
        </div>

        <!-- Option D: Direct 2px -->
        <div style="background:#131314; width:72px; padding:4px; border:1px solid #333;">
          <div style="color:#888; font-size:9px; margin-bottom:5px;">Direct 2px</div>
          <div id="optD" style="font-family:'Cascadia Code', Consolas, monospace; font-size:2px; line-height:2.8px; white-space:pre-wrap; word-break:break-all;">
            ${testCodeHtml}
          </div>
        </div>
      </body>
    </html>
  `);
  
  await page.screenshot({
    path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/compare_minimap_fonts.png'
  });
  console.log('Saved compare_minimap_fonts.png');
  await browser.close();
})();
