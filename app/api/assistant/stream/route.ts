import { authEnabled, readSession } from '@/core/platform/auth/session';
import { chatInThread, GLOBAL_CONTEXT, type ChatStep } from '@/core/ats/application/chat';

export const runtime = 'nodejs';

export async function POST(req: Request) {
      if (authEnabled() && !readSession(req.headers.get('cookie')))
            return Response.json({ error: 'لطفاً وارد شوید' }, { status: 401 });
      const body = await req.json().catch(() => ({}));
      const src = String(body.src ?? '');
      const jobId = String(body.jobId ?? '');
      const message = String(body.message ?? '').trim();
      if (!message || !src || !jobId || (src === GLOBAL_CONTEXT) !== (jobId === GLOBAL_CONTEXT))
            return Response.json({ error: 'درخواست گفتگو معتبر نیست' }, { status: 400 });

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
            async start(controller) {
                  const emit = (event: unknown) =>
                        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
                  try {
                        emit({ type: 'step', step: 'request' });
                        const thread = await chatInThread(
                              src,
                              jobId,
                              typeof body.threadId === 'string' ? body.threadId : null,
                              message,
                              Array.isArray(body.focusIds)
                                    ? body.focusIds.filter(
                                            (id: unknown): id is string => typeof id === 'string',
                                      )
                                    : [],
                              (step: ChatStep) => emit({ type: 'step', step }),
                        );
                        emit({ type: 'thread', thread });
                  } catch (error) {
                        emit({
                              type: 'error',
                              error: error instanceof Error ? error.message : 'خطای گفتگو',
                        });
                  } finally {
                        controller.close();
                  }
            },
      });
      return new Response(stream, {
            headers: {
                  'content-type': 'application/x-ndjson; charset=utf-8',
                  'cache-control': 'no-store',
                  'x-accel-buffering': 'no',
            },
      });
}
