import { getSessionUser } from '@/lib/session';
import { aiConfigured } from '@/lib/ai';
import { json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  return json({ user: await getSessionUser(), aiEnabled: aiConfigured() });
}
