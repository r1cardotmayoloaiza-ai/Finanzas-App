import {sendDailyReminder} from '../../../../../lib/daily-push-server';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:Request){return sendDailyReminder(request,'lateafternoon')}
