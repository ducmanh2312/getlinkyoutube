import { getPage } from '../../../lib/youtube.mjs';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const body=await request.text();
    if(body.length>30000)return Response.json({error:'Yêu cầu quá lớn.'},{status:400});
    return Response.json(await getPage(JSON.parse(body)),{headers:{'Cache-Control':'no-store'}});
  } catch(e) {return Response.json({error:e instanceof Error?e.message:'Không đọc được kênh.'},{status:400});}
}
