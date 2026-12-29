import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { interests, profile, projects, studies, technologies } from '../src/content.mjs';
import { markers } from '../src/markers.mjs';

import { siteBase as base } from '../site-base.mjs';
const art = name => '/art/' + name;
const work = id => base + 'work/' + id + '/';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const logo = (className = '') => `<img class="${className}" src="${art('geist-r.svg')}" width="88" height="128" alt="">`;
const poster = (project, loading = 'lazy') => `<img class="poster" src="${art(project.id + '.webp')}" width="1280" height="720" loading="${loading}" decoding="async" alt="${escape(project.art)}">`;
const artwork = (file, attributes) => `<img src="${art(file)}" ${attributes}>`;
const posterAttributes = project =>
  `class="poster" width="1280" height="720" loading="lazy" decoding="async" alt="${escape(project.art)}"`;
const names = [['about', 'About'], ['work', 'Work'], ['skills', 'Skills'], ['contact', 'Contact']];
const roll = label => `<span class="link-roll"><span>${label}</span><span aria-hidden="true">${label}</span></span>`;
const motionMenu = `<details class="motion-menu" hidden><summary>Motion</summary><div><label for="quality">Graphics quality</label><select id="quality"><option>Auto</option><option>Full</option><option>Balanced</option><option>Light</option><option>Static</option></select><span id="motion-status"></span><button id="replay" type="button">Replay opening</button></div></details>`;
const header = isCase => `<header class="header"><a class="home-mark" href="${isCase ? base : ''}#top" aria-label="Rishik Raj P, back to top">${logo()}</a><nav aria-label="Chapters">${names.map(([id,label])=>`<a href="${isCase?base:''}#${id}">${roll(label)}</a>`).join('')}</nav>${isCase?'':motionMenu}</header>`;
const head = (title, description, entry = '', dark = false) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="description" content="${escape(description)}"><meta name="theme-color" content="${dark?'#0C0C0C':'#F7F7F3'}"><title>${escape(title)}</title><link rel="icon" href="${art('geist-r.svg')}" type="image/svg+xml"><link rel="preload" href="/type/BigShouldersDisplay-Black.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/type/FamiljenGrotesk-Latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/app/style.css">${entry}</head>`;
const projectIndex = projects.map((p,i)=>`<li id="work-${p.id}" class="project-entry">
  <a id="open-${p.id}" data-case href="${work(p.id)}"${i===0?' aria-current="true"':''}>
    <span class="project-index-number" aria-hidden="true">0${i+1}</span>
    <span class="project-title"><span>${p.title.toUpperCase()}</span><b aria-hidden="true">${p.title.toUpperCase()}</b></span>
    <span class="project-arrow" aria-hidden="true">↗</span>
  </a>
</li>`).join('');
const projectDescriptions = projects.map((p,i)=>`<p${i===0?'':' hidden'}>${escape(p.summary)}</p>`).join('');
const projectArtDescriptions = [
  'A dotted phone surrounded by elliptical signal rings.',
  'A monochrome vinyl record with concentric dotted grooves.',
  'A retro computer displaying a terminal prompt.',
  'Dotted typography above the Western Ghats.',
];
const projectPosters = projects.map((p,i)=>artwork(p.id+(i===0?'':'-index')+'.webp',
  posterAttributes({art:projectArtDescriptions[i]})+(i===0?'':' hidden'))).join('');
const skillPrints = ['sorting', 'interface', 'memory', 'clusters', 'clusters-study', 'interface-study'];
const skillWords = [...technologies,...interests].flatMap((words,print)=>words.map(word=>({word,print})));
const skillOrder = [0, 5, 7, 13, 10, 17, 2, 11, 3, 9, 16, 4, 20, 12, 6, 23, 8, 18, 24, 14, 25, 15, 26, 1, 21, 19, 22, 27];
const skillItems = skillOrder.map(i=>skillWords[i]).map(({word,print})=>`<li class="skill-word"><button type="button" data-tech="${word}" data-print="${print}" aria-pressed="false"${print>=technologies.length?' aria-describedby="skill-learning"':''}><span>${word}</span><b aria-hidden="true" data-word="${word}"><i>${word}</i></b></button></li>`).join('');
const skillIllustrations = skillPrints.map((id,i)=>artwork(id+'.webp',`class="skill-print" data-skill-print="${i}" width="1080" height="800" loading="lazy" decoding="async" alt=""`)).join('');
const locationMarkers = markers.filter(marker => marker.label === 'Amritapuri').map(({ label, x, y, shape }) => `<li class="place ${shape}" data-x="${x/100}" data-y="${y/100}" style="--x:${x}%;--y:${y}%"><i aria-hidden="true"></i><span>${label}</span></li>`).join('');

const caseFeature = ({title,label,steps}) => `<section class="case-feature" aria-label="${escape(label)}">
<h2>${escape(title)}</h2>
<ol>${steps.map(({title,description})=>`<li><strong>${escape(title)}</strong><p>${escape(description)}</p></li>`).join('')}</ol>
</section>`;

const insertStudy = id => id === 'portfolio' ? `
<section class="print-proof" aria-labelledby="proof-title">
  <h2 id="proof-title">Make a halftone</h2>
  <div class="proof-media"><img src="${art('mountain.webp')}" width="1280" height="720" alt="The Western Ghats in grayscale" loading="lazy"><canvas aria-hidden="true" hidden></canvas></div>
  <div class="proof-controls" hidden>
    <label>Grayscale to dots <input type="range" data-proof="split" min="0" max="100" value="50"></label>
    <label>Dot spacing <input type="range" data-proof="pitch" min="3" max="10" value="5.4" step=".2"></label>
    <label>Contrast <input type="range" data-proof="contrast" min=".65" max="1.65" value="1" step=".05"></label>
  </div>
</section>` : id === 'unix-shell' ? `
<section class="shell-study" aria-labelledby="shell-title" hidden>
  <h2 id="shell-title">Shell walkthrough</h2>
  <p>Browser simulation with a sample directory.</p>
  <output aria-live="polite">guest:~$</output>
  <div><button type="button" data-command="ls">ls</button> <button type="button" data-command="pwd">pwd</button> <button type="button" data-command="cd work">cd work</button> <button type="button" data-command="cd ..">cd ..</button></div>
</section>` : '';

const home = `${head(profile.name + ' — Portfolio', profile.about)}
<body><script>if ((!location.hash || location.hash === '#top')
  && performance.getEntriesByType('navigation')[0]?.type === 'navigate'
  && matchMedia('(min-width: 320px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)').matches)
  document.body.classList.add('opening-pending')</script>
<a class="skip" href="#about">Skip introduction</a>${header(false)}
<main class="sequence"><div class="stage">
<div class="stage-window">
<div class="ground" aria-hidden="true"></div><canvas class="field" aria-hidden="true" hidden></canvas>
<section class="chapter opening" id="top" aria-labelledby="name">
  <div class="viewport">
    <picture class="mountain"><img src="${art('mountain.webp')}" width="1280" height="720" alt=""></picture>
    <p class="greeting">Hi, I'm</p>
    <h1 id="name" class="name"><span class="sr">${profile.name}</span><picture><source media="(max-width: 960px)" srcset="${art('intro-name-stack.svg')}" width="81" height="45"><img src="${art('intro-name.svg')}" width="162" height="21" alt="" fetchpriority="high"></picture></h1>
    <p class="hero-descriptor">${escape(profile.descriptor)}</p>
    <div class="intro"><p class="text-mask"><span>${escape(profile.intro)}</span></p></div>
    <span class="sun" aria-hidden="true"></span>
    <div class="story observation">
      ${artwork('observation.webp', 'width="1080" height="800" alt="" loading="lazy"')}
      <h2><span class="text-mask"><span>FROM</span></span> <span class="text-mask"><span>THOUGHT</span></span></h2>
    </div>
    <div class="story creation">
      ${artwork('black-hole.svg', 'width="1080" height="800" alt="" loading="lazy"')}
      <div><h2><span class="text-mask"><span>INTO</span></span> <span class="text-mask"><span>FORM</span></span></h2></div>
    </div>
  </div>
</section>
<section class="chapter about dark" id="about" aria-labelledby="about-title">
  <div class="viewport split">
    <figure class="map">${artwork('kerala.webp', 'width="800" height="900" loading="lazy" alt=""')}<ul aria-label="Campus location">${locationMarkers}</ul></figure>
    <div class="about-copy"><h2 id="about-title">ABOUT ME</h2><p>${profile.about}</p><p class="education"><strong>${profile.degree}</strong><br>${profile.university}<br>${profile.campus}</p></div>
  </div>
</section>
<section class="chapter work dark" id="work" aria-labelledby="work-title">
  <div class="viewport"><div class="gallery"><h2 id="work-title">SELECTED WORK</h2>
    <div class="project-index">
      <ul aria-label="Projects">${projectIndex}</ul>
      <div class="project-descriptions">${projectDescriptions}</div>
    </div>
    <figure class="project-art">${projectPosters}</figure>
  </div></div>
</section>
<section class="chapter skills dark" id="skills" aria-labelledby="skills-title">
  <div class="viewport skills-layout">
    ${studies.map(s=>`<span id="skill-${s.id}" data-study aria-hidden="true"></span>`).join('')}
    <div class="skills-view">
      <div class="skills-reel skills-type">
        <h2 id="skills-title"><span>SKILLS</span></h2>
        <span class="sr" id="skill-learning">Currently exploring</span>
        <div class="skill-illustrations" aria-hidden="true">${skillIllustrations}</div>
        <ul class="skill-track" aria-label="Technologies">${skillItems}</ul>
      </div>
    </div>
  </div>
</section>
<section class="chapter contact dark" id="contact" aria-labelledby="contact-title">
  <div class="viewport closing-layout">
    <div class="contact-copy"><h2 id="contact-title">LET'S TALK</h2>
      <a class="contact-email" href="mailto:${profile.email}">${roll(profile.email)}</a>
      <ul><li><a href="${profile.github}">${roll('GitHub')} <span class="contact-arrow" aria-hidden="true">↗</span></a></li>
      <li><a href="${profile.linkedin}">${roll('LinkedIn')} <span class="contact-arrow" aria-hidden="true">↗</span></a></li></ul>
      <div class="copy-line"><button type="button" data-email="${profile.email}" hidden>Copy email</button><span role="status"></span></div>
    </div>
    <img class="closing-mark" src="${art('geist-name.svg')}" width="1000" height="121" alt="Rishik Raj P">
    <a class="to-top" href="#top">Back to top ↑</a>
  </div>
</section>
</div></div></main>${logo('travel-mark')}
<footer class="hud" hidden><div><a id="next-chapter" href="#about" aria-label="Skip to About"><span aria-hidden="true">↓</span></a></div></footer>
<script type="module" src="/app/main.ts"></script>
</body></html>`;

async function page(path, html) {
  const file = '.site/' + path;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

await page('index.html', home);
for (const [index,p] of projects.entries()) {
  const next = projects[(index+1)%projects.length];
  await page(`work/${p.id}/index.html`, `${head(p.title + ' — ' + profile.name, p.summary, '', true)}
<body class="case case-${p.id} dark">${header(true)}<main class="case-main">
<a class="case-back" data-back href="${base}#work-${p.id}">← Selected work</a>
<h1>${p.title}</h1><p class="case-lead">${p.summary}</p>
${p.media?.length ? `<div class="case-media">${poster(p, 'eager')}
  ${p.media.map(({file,alt,caption,width,height})=>`<figure class="case-interface"><img src="${art(file)}" alt="${escape(alt)}" width="${width}" height="${height}" loading="lazy" decoding="async"><figcaption>${escape(caption)}</figcaption></figure>`).join('')}
</div>` : poster(p, 'eager')}
${caseFeature(p.feature)}
${insertStudy(p.id)}
<div class="case-copy">${Object.entries(p.sections).map(([title,text])=>`<section><h2>${escape(title)}</h2><p>${escape(text)}</p></section>`).join('')}
<section><h2>Technologies</h2><p>${p.technologies.map(escape).join(' · ')}</p></section>
${p.links||p.demo?`<section><h2>Source and demo</h2><ul>${[...(p.links??[]),...(p.demo?[p.demo]:[])].map(([label,url])=>`<li><a href="${escape(url)}">${escape(label)} <span aria-hidden="true">${url.startsWith('#')?'↓':'↗'}</span></a></li>`).join('')}</ul></section>`:''}
</div><nav class="case-next" aria-label="Next project"><a href="${work(next.id)}"><small>Next project</small><span>${next.title} ↗</span></a></nav></main><script type="module" src="/app/case.ts"></script></body></html>`);
}
for (const [file, target] of [['about', 'about'], ['projects', 'work'], ['contact', 'contact']]) {
  const url = base + '#' + target;
  await page(file + '.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>${profile.name}</title><link rel="icon" href="${art('geist-r.svg')}" type="image/svg+xml"><meta http-equiv="refresh" content="0;url=${url}"><link rel="canonical" href="https://rishik-0.github.io${url}"><p><a href="${url}">Continue to ${target}</a></p></html>`);
}
