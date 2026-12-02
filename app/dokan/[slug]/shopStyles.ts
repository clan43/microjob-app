/** Styles of the public shop page only; every selector is scoped under .shop-page. */
export const SHOP_CSS = `
.shop-page{--sp-ink:#14213d;min-height:100vh;background:#f3f6fb;color:var(--sp-ink);overflow-x:clip}
.shop-page *{box-sizing:border-box}
.shop-page h1,.shop-page h2,.shop-page h3,.shop-page p,.shop-page ul,.shop-page dl,.shop-page dd{margin:0;padding:0}
.shop-page ul{list-style:none}
.shop-page a{color:inherit;text-decoration:none}
.shop-page a:focus-visible{outline:3px solid #ffc145;outline-offset:3px}
.shop-page svg{flex:none}
.shop-page .sp-wrap{width:100%;margin:0;padding:0 clamp(20px,5vw,110px)}
.shop-page .sp-hero{position:relative;background:var(--sp-accent);color:var(--sp-on);padding-bottom:70px}
.shop-page .sp-hero>.sp-wrap{display:flex;flex-direction:column}
.shop-page .sp-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0}
.shop-page .sp-brand{display:flex;align-items:center;gap:12px;font-weight:800;font-size:18px;min-width:0}
.shop-page .sp-brand img,.shop-page .sp-brand b{width:48px;height:48px;border-radius:12px;background:#fff;color:var(--sp-ink);object-fit:contain;padding:4px;display:grid;place-items:center}
.shop-page .sp-links{display:flex;gap:26px;font-weight:600;font-size:15px}
.shop-page .sp-links a:hover{text-decoration:underline;text-underline-offset:6px}
.shop-page .sp-hero-grid{display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:32px;padding:36px 0 20px;flex:1}
.shop-page h1{font-size:clamp(36px,5.5vw,100px);line-height:1.12;font-weight:800;overflow-wrap:anywhere}
.shop-page .sp-tagline{font-size:clamp(20px,1.5vw,28px);line-height:1.6;margin-top:12px}
.shop-page .sp-hours,.shop-page .sp-where{display:flex;align-items:center;gap:9px;font-weight:600;font-size:15px;line-height:1.5}
.shop-page .sp-hours{margin-top:18px}
.shop-page .sp-where{margin-top:20px}
.shop-page .sp-hours{flex-wrap:wrap}
.shop-page .sp-off{background:#ffc145;color:#14213d;border-radius:999px;padding:1px 12px;font-size:.92em}
.shop-page .sp-contact dd{grid-column:2}
.shop-page .sp-contact dd.sp-off-line{color:#ffc145}
.shop-page .sp-hours svg,.shop-page .sp-where svg{width:20px;height:20px}
.shop-page .sp-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}
.shop-page .sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:12px 26px;border-radius:999px;font-weight:700;font-size:16px}
.shop-page .sp-btn svg{width:19px;height:19px}
.shop-page .sp-btn-wa{background:#15803d;color:#fff;box-shadow:0 0 0 2px #fff}
.shop-page .sp-btn-call{background:#fff;color:#14213d}
.shop-page .sp-art{width:100%;max-width:680px;justify-self:end}
.shop-page .sp-wave{position:absolute;left:0;bottom:-1px;width:100%;height:70px;fill:#f3f6fb}
.shop-page .sp-section{padding:56px 0;scroll-margin-top:12px}
.shop-page h2{font-size:clamp(26px,3.4vw,36px);font-weight:800;line-height:1.3}
.shop-page .sp-sub{margin-top:6px;color:#55627a;font-size:16px}
.shop-page .sp-services{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:28px}
.shop-page .sp-services li{display:flex;flex-direction:column;background:#fff;border:1px solid #e1e7f0;border-radius:18px;padding:22px}
.shop-page .sp-icon{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--sp-accent);color:var(--sp-on)}
.shop-page .sp-icon svg{width:28px;height:28px}
.shop-page h3{font-size:18px;font-weight:700;line-height:1.45;margin:16px 0;overflow-wrap:anywhere}
.shop-page .sp-card-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:auto;padding-top:14px;border-top:1px dashed #d3dbe8;font-size:14px}
.shop-page .sp-card-foot strong{font-size:18px}
.shop-page .sp-card-foot span{color:#55627a}
.shop-page .sp-card-foot a{font-weight:700;padding:6px 14px;border-radius:999px;border:1.5px solid var(--sp-ink)}
.shop-page .sp-card-foot a:hover{background:var(--sp-ink);color:#fff}
.shop-page .sp-about{background:#fff}
.shop-page .sp-about p{margin-top:16px;max-width:68ch;font-size:18px;line-height:1.9;white-space:pre-line;overflow-wrap:anywhere}
.shop-page .sp-contact{background:var(--sp-ink);color:#fff}
.shop-page .sp-contact dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:28px;margin-top:30px}
.shop-page .sp-contact dl div{display:grid;grid-template-columns:28px minmax(0,1fr);column-gap:14px;align-content:start}
.shop-page .sp-contact dl svg{width:26px;height:26px;grid-row:span 2;color:#ffc145}
.shop-page .sp-contact dt{font-size:14px;color:#b9c4d6}
.shop-page .sp-contact dd{font-size:17px;font-weight:700;overflow-wrap:anywhere}
.shop-page .sp-btn-map{margin-top:32px;background:#ffc145;color:#14213d}
.shop-page .sp-footer{position:relative;background:var(--sp-accent);color:var(--sp-on);padding:40px 20px 18px;text-align:center}
.shop-page .sp-footer-wave{position:absolute;left:0;top:-1px;width:100%;height:30px;fill:var(--sp-ink)}
.shop-page .sp-footer-text{position:relative;display:flex;align-items:center;justify-content:center;gap:14px;font-size:20px;font-weight:700;line-height:1.5;overflow-wrap:anywhere}
.shop-page .sp-spark{width:18px;height:18px;fill:#ffc145}
.shop-page .sp-footer-meta{position:relative;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 24px;margin-top:6px;font-size:13px}
.shop-page .sp-mobile-bar{display:none}
@media (min-width:761px){.shop-page .sp-hero{display:flex;flex-direction:column;min-height:100vh}.shop-page .sp-hero>.sp-wrap{flex:1}}
@media (max-width:760px){
.shop-page{padding-bottom:76px}
.shop-page .sp-links,.shop-page .sp-hero .sp-actions{display:none}
.shop-page .sp-hero-grid{grid-template-columns:1fr;padding-top:12px}
.shop-page .sp-art{max-width:340px;justify-self:center}
.shop-page .sp-section{padding:40px 0}
.shop-page .sp-services{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.shop-page .sp-services li{padding:16px}
.shop-page .sp-mobile-bar{display:flex;gap:10px;position:fixed;left:0;right:0;bottom:0;z-index:20;padding:10px 12px;background:#fff;border-top:1px solid #e1e7f0}
.shop-page .sp-mobile-bar .sp-btn{flex:1;padding:10px}
.shop-page .sp-mobile-bar .sp-btn-call{background:var(--sp-ink);color:#fff}
}
@media (max-width:380px){.shop-page .sp-services{grid-template-columns:1fr}}
.shop-page .sp-about-icon{display:none}
/* Computer screens: every size follows the screen (--u = 1% of a 16:9 view), so the page with up to
   three services fits in one view. More services add rows and the page scrolls normally. */
@media (min-width:1000px) and (min-height:560px){
.shop-page{--u:min(1vh,.5625vw);display:flex;flex-direction:column;min-height:100vh;min-height:100dvh}
.shop-page .sp-wrap{padding:0 max(24px,calc(50vw - var(--u)*68))}
.shop-page .sp-hero{min-height:0;padding:0 0 calc(var(--u)*3.5);flex:none}
.shop-page .sp-top{position:relative;height:calc(var(--u)*7.2);padding:0}
.shop-page .sp-top::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:100vw;transform:translateX(-50%);background:rgba(0,0,0,.14)}
.shop-page .sp-brand,.shop-page .sp-links{position:relative}
.shop-page .sp-brand{font-size:max(14px,calc(var(--u)*2.1))}
.shop-page .sp-brand img,.shop-page .sp-brand b{width:calc(var(--u)*5);height:calc(var(--u)*5)}
.shop-page .sp-links{font-size:max(13px,calc(var(--u)*1.8))}
.shop-page .sp-hero-grid{height:calc(var(--u)*35);padding:0;grid-template-columns:1.1fr .9fr}
.shop-page h1{font-size:calc(var(--u)*8);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:calc(var(--u)*76)}
.shop-page .sp-tagline{font-size:max(14px,calc(var(--u)*2.4));margin:0;line-height:1.5}
.shop-page .sp-hours,.shop-page .sp-where{font-size:max(12px,calc(var(--u)*1.8));margin-top:calc(var(--u)*1.4)}
.shop-page .sp-actions{margin-top:calc(var(--u)*2.2);gap:calc(var(--u)*1.5)}
.shop-page .sp-btn{min-height:calc(var(--u)*5.5);padding:0 calc(var(--u)*2.6);font-size:max(13px,calc(var(--u)*1.8))}
.shop-page .sp-art{width:auto;max-width:100%;height:calc(var(--u)*35);justify-self:center}
.shop-page .sp-wave{height:calc(var(--u)*3.5)}
.shop-page .sp-section{padding:calc(var(--u)*1.5) 0}
.shop-page h2{font-size:max(18px,calc(var(--u)*3))}
.shop-page #services .sp-wrap{display:grid;grid-template-columns:calc(var(--u)*33) minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:calc(var(--u)*2)}
.shop-page #services h2{align-self:end}
.shop-page .sp-sub{grid-row:2;font-size:max(12px,calc(var(--u)*1.5));margin-top:calc(var(--u)*.8)}
.shop-page .sp-services{grid-column:2;grid-row:1/3;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(var(--u)*2);margin:0}
.shop-page .sp-services li{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;align-items:center;column-gap:calc(var(--u)*2);padding:calc(var(--u)*2);min-height:calc(var(--u)*17.5)}
.shop-page .sp-icon{width:calc(var(--u)*6);height:calc(var(--u)*6)}
.shop-page .sp-icon svg{width:55%;height:55%}
.shop-page h3{margin:0;font-size:max(14px,calc(var(--u)*1.9))}
.shop-page .sp-card-foot{grid-column:1/-1;flex-wrap:nowrap;margin-top:calc(var(--u)*1.6);padding-top:calc(var(--u)*1.4);font-size:max(12px,calc(var(--u)*1.55))}
.shop-page .sp-card-foot strong{font-size:max(14px,calc(var(--u)*1.9))}
.shop-page .sp-card-foot a{white-space:nowrap;padding:calc(var(--u)*.5) calc(var(--u)*1.6)}
/* More than three services: heading on top, cards in full-width rows of four. */
.shop-page:has(#services li:nth-child(4)) .sp-contact{padding-bottom:calc(var(--u)*2)}
.shop-page #services:has(li:nth-child(4)) .sp-wrap{display:block}
.shop-page #services:has(li:nth-child(4)) .sp-sub{margin-top:0}
.shop-page #services:has(li:nth-child(4)) .sp-services{grid-template-columns:repeat(4,minmax(0,1fr));margin-top:calc(var(--u)*2)}
.shop-page .sp-about{padding:calc(var(--u)*1.6) 0}
.shop-page .sp-about .sp-wrap{display:flex;align-items:center;gap:calc(var(--u)*2.4)}
.shop-page .sp-about-icon{display:grid;place-items:center;flex:none;width:calc(var(--u)*5.4);height:calc(var(--u)*5.4);border-radius:50%;background:#e8eefb;color:var(--sp-ink)}
.shop-page .sp-about-icon svg{width:55%;height:55%}
.shop-page .sp-about h2{flex:none}
.shop-page .sp-about p{margin:0 0 0 calc(var(--u)*2);font-size:max(13px,calc(var(--u)*1.8));line-height:1.7}
.shop-page .sp-contact{flex:1;padding:calc(var(--u)*1.2) 0 0}
.shop-page .sp-contact .sp-wrap{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:calc(var(--u)*3);align-items:center}
.shop-page .sp-contact h2{grid-column:1;grid-row:1}
.shop-page .sp-contact dl{grid-column:1/-1;grid-row:2;display:flex;flex-wrap:wrap;justify-content:space-between;gap:calc(var(--u)*1.2) calc(var(--u)*2);margin-top:calc(var(--u)*1.8)}
.shop-page .sp-contact dl div{grid-template-columns:auto minmax(0,1fr);column-gap:calc(var(--u)*1.2)}
.shop-page .sp-contact dl svg{width:calc(var(--u)*3);height:calc(var(--u)*3)}
.shop-page .sp-contact dt{font-size:max(11px,calc(var(--u)*1.5))}
.shop-page .sp-contact dd{font-size:max(12px,calc(var(--u)*1.7))}
.shop-page .sp-btn-map{grid-column:2;grid-row:1;margin:0;min-height:calc(var(--u)*4.4);white-space:nowrap}
.shop-page .sp-footer{padding:calc(var(--u)*3.4) 20px calc(var(--u)*1.2)}
.shop-page .sp-footer-wave{height:calc(var(--u)*3)}
.shop-page .sp-footer-text{font-size:max(14px,calc(var(--u)*2.2));line-height:1.4}
.shop-page .sp-footer-meta{margin-top:calc(var(--u)*.4);line-height:1.5;font-size:max(11px,calc(var(--u)*1.4))}
}
/* Light theme: white top and bottom, the shop colour only as an accent. */
.shop-page[data-theme=light] .sp-hero{background:#fff;color:#14213d}
.shop-page[data-theme=light] .sp-top::before{background:#fff;border-bottom:1px solid #e1e7f0}
.shop-page[data-theme=light] .sp-art>circle:first-child{fill:var(--sp-accent);opacity:1}
.shop-page[data-theme=light] .sp-art{filter:drop-shadow(0 8px 14px rgba(20,33,61,.18))}
.shop-page[data-theme=light] .sp-btn-call{background:var(--sp-accent);color:var(--sp-on)}
.shop-page[data-theme=light] .sp-brand img,.shop-page[data-theme=light] .sp-brand b{border:1px solid #e1e7f0}
.shop-page[data-theme=light] .sp-btn-wa{box-shadow:none}
.shop-page[data-theme=light] .sp-footer{background:#fff;color:#14213d}
/* Dark theme. */
.shop-page[data-theme=dark]{background:#0f1420;color:#eef2f8}
.shop-page[data-theme=dark] .sp-hero{background:#1a2338;color:#fff}
.shop-page[data-theme=dark] .sp-art>circle:first-child{fill:var(--sp-accent);opacity:.75}
.shop-page[data-theme=dark] .sp-art rect[fill="#14213d"]{fill:#05080f}
.shop-page[data-theme=dark] .sp-wave{fill:#0f1420}
.shop-page[data-theme=dark] .sp-sub,.shop-page[data-theme=dark] .sp-card-foot span{color:#aab6cc}
.shop-page[data-theme=dark] .sp-services li{background:#1a2338;border-color:#2b3753}
.shop-page[data-theme=dark] .sp-card-foot{border-top-color:#35425f}
.shop-page[data-theme=dark] .sp-card-foot a{border-color:#eef2f8}
.shop-page[data-theme=dark] .sp-card-foot a:hover{background:#eef2f8;color:#14213d}
.shop-page[data-theme=dark] .sp-about{background:#151d2e}
.shop-page[data-theme=dark] .sp-about-icon{background:#26324d;color:#fff}
.shop-page[data-theme=dark] .sp-contact{background:#070a12}
.shop-page[data-theme=dark] .sp-footer-wave{fill:#070a12}
.shop-page[data-theme=dark] .sp-footer{background:#1a2338;color:#fff}
.shop-page[data-theme=dark] .sp-mobile-bar{background:#1a2338;border-top-color:#2b3753}
.shop-page[data-theme=dark] .sp-mobile-bar .sp-btn-call{background:var(--sp-accent);color:var(--sp-on)}
`;
