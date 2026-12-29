import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { interests, projects, profile, studies, technologies } from '../src/content.mjs';
import { markers } from '../src/markers.mjs';
import { siteBase } from '../site-base.mjs';

const read = file => readFile(new URL('../dist/' + file, import.meta.url),'utf8');

test('built HTML exposes five chapters and a single accessible H1', async () => {
  const home=await read('index.html');
  for (const id of ['top','about','work','skills','contact']) assert.match(home,new RegExp(`id="${id}"`));
  assert.equal(home.match(/<h1\b/g)?.length,1);
  assert.match(home,/class="story creation"[^]*?\/art\/black-hole\.svg[^]*?>INTO<[^]*?>FORM</);
  assert.ok(home.includes(profile.name));
  assert.ok(home.includes('mailto:'+profile.email));
  for (const study of studies) assert.ok(home.includes('id="skill-'+study.id+'"'));
  assert.equal(home.match(/class="skill-word"/g)?.length,[...technologies,...interests].flat().length);
  for (const tool of [...technologies,...interests].flat()) assert.ok(home.includes('data-tech="'+tool+'"'));
  assert.match(home,/>Currently exploring</);
  assert.ok(home.includes(profile.descriptor));
  assert.deepEqual(markers.map(m=>m.shape),['square','diamond']);
  assert.ok(markers[0].y<markers[1].y);
});

test('all projects have shareable case pages, evidence sections and real asset paths', async () => {
  const home=await read('index.html');
  const assets=await readdir(new URL('../dist/art/',import.meta.url));
  for (const project of projects) {
    assert.ok(home.includes(`${siteBase}work/${project.id}/`));
    assert.ok(home.includes(`id="work-${project.id}"`));
    assert.ok(home.includes(`id="open-${project.id}" data-case href="${siteBase}work/${project.id}/"`));
    const page=await read(`work/${project.id}/index.html`);
    assert.ok(page.includes(project.title));
    for(const title of ['Problem','Product','Engineering approach','Challenges and decisions','Validation','Limitations','Technologies']){
      assert.ok(page.includes(`<h2>${title}</h2>`));
    }
    for(const step of project.feature.steps){
      assert.ok(page.includes(`<strong>${step.title}</strong>`));
      assert.ok(page.includes(step.description));
    }
    assert.ok(assets.includes(project.id+'.webp'));
    assert.ok(assets.includes(project.id+'.bin.gz'));
  }
  const files=await readdir(new URL('../dist/',import.meta.url));
  assert.equal(files.includes('Portfolio-Codex'),false);
});

test('legacy entries preserve their chapter through the Pages base',async () => {
  for (const [file,id] of [['about','about'],['projects','work'],['contact','contact']]) {
    const page=await read(file+'.html');
    assert.ok(page.includes(`url=${siteBase}#${id}`));
    assert.ok(page.includes(`href="${siteBase}#${id}"`));
  }
});
