import { NextRequest } from 'next/server';
import { authEnabled, readSession } from '@/core/platform/auth/session';
import {
      inspectReportSheet,
      previewReportSheet,
      sendReportSheet,
} from '@/core/ats/application/report-sheet';

function authorized(req: NextRequest) {
      return !authEnabled() || !!readSession(req.headers.get('cookie'));
}

export async function GET(req: NextRequest) {
      if (!authorized(req)) return Response.json({ error: 'لطفاً وارد شوید' }, { status: 401 });
      try {
            const info = await inspectReportSheet(
                  req.nextUrl.searchParams.get('sheet') || undefined,
            );
            return Response.json(info);
      } catch (error) {
            return Response.json(
                  { error: error instanceof Error ? error.message : 'خطای اتصال به شیت' },
                  { status: 502 },
            );
      }
}

export async function POST(req: NextRequest) {
      if (!authorized(req)) return Response.json({ error: 'لطفاً وارد شوید' }, { status: 401 });
      try {
            const body = await req.json();
            return Response.json(
                  body.token
                        ? await sendReportSheet(body.token)
                        : await previewReportSheet(
                                body.request,
                                body.sheet,
                                body.mapping,
                                body.valueMaps,
                          ),
            );
      } catch (error) {
            return Response.json(
                  { error: error instanceof Error ? error.message : 'خطای شیت' },
                  { status: 400 },
            );
      }
}
