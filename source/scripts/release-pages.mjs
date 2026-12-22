import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const source = fileURLToPath(new URL('../',import.meta.url));
const root = path.dirname(path.resolve(source));
const published = 'https://soulbackpacker.github.io/shijian-ai/';
const digest = b => createHash('sha256').update(b).digest('hex');
const run = (cmd,args) => execFileSync(cmd,args,{cwd:source,stdio:'inherit'});
const safe = (file,bytes) => {
  const text=bytes.toString('utf8');
  if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:github_pat_|gh[pousr]_|sk-)[a-zA-Z0-9_-]{20,}|\bAKIA[A-Z0-9]{16}\b|Bearer\s+[A-Za-z0-9._-]{20,}|https?:\/\/[^\s/]+:[^\s/]+@|\/Users\/[a-z0-9._-]+\/|(?:https?:\/\/|[\x22\x27])10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/i.test(text))
    throw Error('Review possible private material in '+file);
};
function checkRows(bytes){
  const allowed=['creatorSlug','id','platform','publishedAt','rawExcerpt','sourceType','title','url'];
  const rows=JSON.parse(bytes);
  assert(rows.length>0);
  const ids=new Set();
  for(const row of rows){
    assert.deepEqual(Object.keys(row).sort(),allowed,'Unexpected fields in dispatches');
    const u=new URL(row.url);
    assert(['rss','github_releases','github_atom','youtube_rss'].includes(row.sourceType));
    assert(u.protocol==='https:'&&!u.password&&!u.username&&!u.hash&&(!u.search||(u.hostname==='www.youtube.com'&&/^\?v=[\w-]{11}$/.test(u.search))));
    assert(row.rawExcerpt.length<=110 && row.title.length<=220 && !ids.has(row.id));
    ids.add(row.id);
  }
}
function inspect(){
  const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  for(const file of files){
    const full=path.join(root,file);
    if(!fs.existsSync(full))continue;
    assert(/^(?:README\.md|\.gitignore|\.nojekyll|index\.html|dispatches\.json|release\.json|assets\/[\w.-]+\.(?:js|css)|source\/(?:index\.html|package(?:-lock)?\.json|tsconfig\.json|vite\.config\.ts|public\/dispatches\.json|server\/(?:[\w-]+\.mjs|guides\.json|library\.json)|scripts\/[\w-]+\.(?:mjs|py)|src\/(?:[\w-]+\/)*[\w.-]+\.(?:css|tsx?|js)))$/.test(file),'Review unexpected file '+file);
    assert(fs.lstatSync(full).isFile(),'Unexpected link '+file);
    safe(file,fs.readFileSync(full));
  }
  checkRows(fs.readFileSync(path.join(source,'public/dispatches.json')));
}
function plan(dir){
  const files=['index.html','dispatches.json',...fs.readdirSync(path.join(dir,'assets')).sort().map(f=>'assets/'+f)];
  const checksums={};
  for(const f of files){
    assert(!f.startsWith('assets/')||/^assets\/[\w.-]+\.(js|css)$/.test(f),'Review asset '+f);
    const full=path.join(dir,f);
    assert(fs.lstatSync(full).isFile());
    const bytes=fs.readFileSync(full);
    safe(f,bytes);checksums[f]=digest(bytes);
  }
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  for(const [,name] of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g))assert(checksums[name]);
  return {version:digest(JSON.stringify(checksums)).slice(0,16),checksums};
}
async function verify(){
  const local=plan(root);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'release.json'))),local);
  await Promise.all([...Object.entries(local.checksums),['release.json',digest(fs.readFileSync(path.join(root,'release.json')))]].map(async ([f,expected])=>{
    const url=new URL(f==='index.html'?'':f,published);
    const content=execFileSync('curl',['-fsSL','--max-time','35','--retry','2',url.href],{maxBuffer:8*1024*1024});
    assert.equal(digest(content),expected,'Pages has not served this version of '+f);
  }));
  console.log('PAGES_VERIFIED',local.version);
}
const action=process.argv[2]||'build';
if(action==='verify')await verify();
else if(action==='check')inspect();
else {
  assert.equal(action,'build');
  inspect();
  for(const args of [['scripts/reader-index.mjs','.reader-cache'],['scripts/setup.mjs'],['scripts/test-research.mjs']]){
    fs.mkdirSync(path.join(source,'.reader-cache'),{recursive:true});
    run(process.execPath,args);
  }
  for(const task of ['typecheck','build','pages'])run('npm',['run',task]);
  const out=path.join(source,'.pages');
  const release=plan(out);
  const previous=fs.existsSync(path.join(root,'release.json'))?JSON.parse(fs.readFileSync(path.join(root,'release.json'))).checksums:plan(root).checksums;
  for(const file of Object.keys(previous)){
    if(!/^assets\/[\w.-]+\.(css|js)$/.test(file)||release.checksums[file])continue;
    const old=path.join(root,file);
    if(fs.existsSync(old)){
      assert.equal(digest(fs.readFileSync(old)),previous[file],'Edited asset '+file);
      fs.unlinkSync(old);
    }
  }
  for(const file of Object.keys(release.checksums))fs.copyFileSync(path.join(out,file),path.join(root,file));
  fs.writeFileSync(path.join(root,'release.json'),JSON.stringify(release,null,2)+'\n');
  inspect();
  assert.deepEqual(plan(root),release);
  console.log('PAGES_READY',release.version);
}
