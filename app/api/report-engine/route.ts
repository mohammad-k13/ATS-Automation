import { NextRequest } from 'next/server';
import { authEnabled, readSession } from '@/core/platform/auth/session';
import { generateReport, interpretReportPrompt } from '@/core/ats/application/report-engine';
import { sources } from '@/core/ats/application/state';

export async function POST(req: NextRequest) {
      if (authEnabled() && !readSession(req.headers.get('cookie')))
            return Response.json({ error: 'لطفاً وارد شوید' }, { status: 401 });
      try {
            const body = await req.json();
            const request = body.prompt
                  ? interpretReportPrompt(
                          String(body.prompt),
                          sources().map((source) => source.name),
                    )
                  : body.request;
            return Response.json(generateReport(request));
      } catch (error) {
            return Response.json(
                  { error: error instanceof Error ? error.message : 'خطای گزارش' },
                  { status: 400 },
            );
      }
}
