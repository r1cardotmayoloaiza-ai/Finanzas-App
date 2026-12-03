export const dynamic='force-dynamic';
export function GET(){const key=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;const configured=Boolean(key&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT&&process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.CRON_SECRET);return Response.json({publicKey:configured?key:null},{headers:{'Cache-Control':'no-store'}});}
