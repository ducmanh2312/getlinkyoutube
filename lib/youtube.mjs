const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
export function normalize(raw) {
  const text = String(raw || '').trim();
  const u = new URL(text.includes('://') ? text : 'https://' + text);
  if (!HOSTS.has(u.hostname)) throw new Error('Hãy nhập URL kênh YouTube hợp lệ.');
  const p = u.pathname.split('/').filter(Boolean);
  const n = p[0]?.startsWith('@') && p[0].length > 1 ? 1 : ['channel','c','user'].includes(p[0]) && p[1] ? 2 : 0;
  if (!n) throw new Error('Cần URL kênh, không phải URL video hay playlist.');
  return 'https://www.youtube.com/' + p.slice(0,n).join('/');
}

function jsonAfter(html, marker) {
  let start = html.indexOf(marker);
  if (start < 0) return null;
  while (start >= 0) {
    const valueStart = start + marker.length;
    const next = html.slice(valueStart).search(/\S/);
    if(next >= 0 && html[valueStart + next] === '{') {start=valueStart+next;break;}
    start=html.indexOf(marker,valueStart);
  }
  if(start<0)return null;
  let depth=0, quote=false, escape=false;
  for(let i=start;i<html.length;i++) {
    const c=html[i];
    if(quote) {if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quote=false;}
    else if(c==='"')quote=true;
    else if(c==='{')depth++;
    else if(c==='}' && --depth===0)return JSON.parse(html.slice(start,i+1));
  }
  return null;
}
function text(value) { return value?.simpleText || value?.runs?.map(x=>x.text).join('') || ''; }
export function parseItems(root) {
  const videos=new Map();let token=null;
  function walk(n) {
    if (!n || typeof n!=='object')return;
    const v=n.videoRenderer || n.gridVideoRenderer || n.reelItemRenderer;
    if(v?.videoId) videos.set(v.videoId,{id:v.videoId,title:text(v.title)||text(v.headline)||v.videoId,url:'https://www.youtube.com/watch?v='+v.videoId});
    const lock=n.lockupViewModel;
    if(lock?.contentType==='LOCKUP_CONTENT_TYPE_VIDEO' && /^[\w-]{11}$/.test(lock.contentId)) {
      const id=lock.contentId;
      videos.set(id,{id,title:lock.metadata?.lockupMetadataViewModel?.title?.content || id,url:'https://www.youtube.com/watch?v='+id});
    }
    const s=n.shortsLockupViewModel;
    if(s) {const id=s.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || s.inlinePlayerData?.onVisible?.innertubeCommand?.watchEndpoint?.videoId; if(id)videos.set(id,{id,title:s.overlayMetadata?.primaryText?.content||id,url:'https://www.youtube.com/watch?v='+id});}
    const c=n.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if(c)token=c;
    for(const child of Object.values(n))if(typeof child==='object')walk(child);
  }
  walk(root);return {videos:[...videos.values()],token};
}
async function get(url, options={}) {
  const r=await fetch(url,{...options,headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'en-US,en;q=0.9',...options.headers},signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw new Error('YouTube trả về lỗi '+r.status+'. Hãy thử lại sau.');
  return r;
}
export async function getPage(input) {
  const url=normalize(input.url), tab=input.tab || 'videos';
  if(!['videos','shorts','streams'].includes(tab))throw new Error('Mục kênh không hợp lệ.');
  if(input.cursor) {
    const {token,clientVersion}=input.cursor;
    if(typeof token!=='string' || token.length>20000 || typeof clientVersion!=='string' || !/^[\w.\-]{1,100}$/.test(clientVersion))throw new Error('Trang tiếp theo không hợp lệ.');
    const r=await get('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false',{method:'POST',headers:{'Content-Type':'application/json','X-Youtube-Client-Name':'1','X-Youtube-Client-Version':clientVersion},body:JSON.stringify({context:{client:{clientName:'WEB',clientVersion,hl:'en',gl:'US'}},continuation:token})});
    const data=await r.json();
    if(data.error)throw new Error(data.error.message||'YouTube không trả về trang tiếp theo.');
    const actions=data.onResponseReceivedActions || data.onResponseReceivedEndpoints;
    if(!actions)throw new Error('Không đọc được trang tiếp theo. Chưa lưu kết quả thiếu.');
    const found=parseItems(actions);
    return {url,...found,cursor:found.token?{token:found.token,clientVersion}:null};
  }
  const r=await get(url+'/'+tab+'?hl=en');const html=await r.text();
  const data=jsonAfter(html,'var ytInitialData =') || jsonAfter(html,'window["ytInitialData"] =');
  if(!data)throw new Error('YouTube chưa cho phép đọc danh sách từ máy chủ này. Hãy thử lại sau.');
  const tabs=data.contents?.twoColumnBrowseResultsRenderer?.tabs;
  if(!tabs)throw new Error('Không tìm thấy kênh hoặc danh sách video công khai.');
  const selected=tabs.map(t=>t.tabRenderer).find(t=>t?.selected);
  const selectedPath=selected?.endpoint?.commandMetadata?.webCommandMetadata?.url || '';
  const title=selected?.title?.toLowerCase();
  const matches=selectedPath.split('?')[0].endsWith('/'+tab) || ({videos:'videos',shorts:'shorts',streams:'live'}[tab]===title);
  const meta=data.metadata?.channelMetadataRenderer || {};
  const found=matches?parseItems(selected.content):{videos:[],token:null};
  const cfg=jsonAfter(html,'ytcfg.set(') || {};
  const clientVersion=cfg.INNERTUBE_CLIENT_VERSION || cfg.INNERTUBE_CONTEXT?.client?.clientVersion;
  if(found.token && !clientVersion)throw new Error('Không tìm được thông tin tải trang tiếp theo.');
  return {id:meta.externalId||url,name:meta.title||url,url,videos:found.videos,cursor:found.token?{token:found.token,clientVersion}:null};
}
