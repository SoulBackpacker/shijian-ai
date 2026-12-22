import fs from 'node:fs';
import {SEED_CREATORS} from '../server/seed-creators.mjs';
const data=JSON.parse(fs.readFileSync(process.argv[2]||'data/updates.json','utf8'));
const rows=[];
for(const item of data){
 const {id,creatorSlug,sourceType,platform,publishedAt}=item;
 if(!['youtube_rss','github_atom','github_releases','rss'].includes(sourceType))continue;
 const creator=SEED_CREATORS.find(c=>c.slug===creatorSlug&&c.platform===platform);
 if(!creator)continue;
 const u=new URL(item.url);
 if(u.protocol!=='https:'||u.username||u.password||u.port||!(/^[a-f0-9]{14}$/.test(id)))throw Error('Check source '+id);
 const v=u.searchParams.get('v');
 u.hash='';u.search='';
 if(v&&u.hostname==='www.youtube.com'&&/^[\w-]{11}$/.test(v))u.searchParams.set('v',v);
 const title=(item.analysis?.displayTitle||item.title).slice(0,220);
 let snippet=(item.analysis?.cleanExcerpt||'').replace(/https?:\S+|\S+@\S+/g,'').trim().split(/\s+/).slice(0,19).join(' ').slice(0,110);
 if(/localhost|127[.]0[.]0[.]1|10[.]116[.]/i.test(snippet)||title.includes(snippet))snippet='';
 rows.push({id,creatorSlug,sourceType,platform,publishedAt,url:u.href,title,rawExcerpt:snippet});
}
const out=JSON.stringify(rows.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)));
if(/127\.0\.0\.1|localhost|\/Users\/|\b10\.116\.|\bsk-[a-z0-9_-]{15}|[A-Za-z0-9._-]+@[a-z0-9.-]+\.(com|net|org)\b/i.test(out))throw Error('Check public content before export');
fs.writeFileSync('public/dispatches.json',out+'\n');
console.log(rows.length);
