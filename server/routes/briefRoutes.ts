import { Router } from 'express';
import { AiServiceError, analyzeClientRequest } from '../ai.ts';
import { requireAuth, type AuthenticatedRequest } from '../auth.ts';
import {
  createBrief,
  deleteBriefForUser,
  getBriefByIdForUser,
  listBriefsByUser,
  updateBriefForUser,
} from '../db.ts';
import type {
  AnalysisStageEvent,
  DeliverableItem,
  ProjectBriefContent,
  QuestionItem,
  RequirementItem,
} from '../../src/types/brief.ts';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthenticatedRequest, res) => {
  const briefs = listBriefsByUser(req.user!.id);
  res.json({ briefs });
});

router.get('/:id', (req: AuthenticatedRequest, res) => {
  const briefId = String(req.params.id || '');
  const brief = getBriefByIdForUser(briefId, req.user!.id);
  if (!brief) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }
  res.json({ brief });
});

router.post('/analyze', async (req: AuthenticatedRequest, res) => {
  const { rawRequest, stream } = (req.body ?? {}) as {
    rawRequest?: unknown;
    stream?: unknown;
  };

  if (typeof rawRequest !== 'string' || rawRequest.trim().length < 30) {
    res.status(400).json({
      error: 'Please paste at least 30 characters of a client email, message, or project description.',
    });
    return;
  }

  const trimmedRequest = rawRequest.trim();
  const wantsStream = stream === true;

  const sendEvent = (event: AnalysisStageEvent) => {
    if (wantsStream) {
      res.write(`${JSON.stringify(event)}\n`);
    }
  };

  if (wantsStream) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
  }

  try {
    sendEvent({
      type: 'stage',
      stage: 'validating',
      label: 'Validating client message and preparing extraction schema…',
      progress: 18,
    });

    sendEvent({
      type: 'stage',
      stage: 'extracting',
      label: 'Analyzing requirements and quoting verbatim client evidence…',
      progress: 46,
    });

    const analyzed = await analyzeClientRequest(trimmedRequest);

    sendEvent({
      type: 'stage',
      stage: 'structuring',
      label: 'Verifying quotes, filtering confirmed deliverables, and prioritizing questions…',
      progress: 82,
    });

    const saved = createBrief({
      userId: req.user!.id,
      projectName: analyzed.projectName,
      rawRequest: trimmedRequest,
      requirements: analyzed.requirements,
      projectBrief: analyzed.projectBrief,
      deliverables: analyzed.deliverables,
      questions: analyzed.questions,
    });

    sendEvent({
      type: 'stage',
      stage: 'persisting',
      label: 'Saving verified brief to your workspace…',
      progress: 100,
    });

    if (wantsStream) {
      sendEvent({ type: 'complete', brief: saved });
      res.end();
    } else {
      res.status(201).json({ brief: saved });
    }
  } catch (err) {
    const status = err instanceof AiServiceError ? err.statusCode : 500;
    const code = err instanceof AiServiceError ? err.code : 'ANALYSIS_FAILED';
    const message =
      err instanceof Error ? err.message : 'Unable to analyze client request right now.';

    if (wantsStream) {
      sendEvent({ type: 'error', error: message, code });
      res.end();
    } else {
      res.status(status).json({ error: message, code });
    }
  }
});

router.put('/:id', (req: AuthenticatedRequest, res) => {
  const briefId = String(req.params.id || '');
  const { projectName, requirements, projectBrief, deliverables, questions } = (req.body ?? {}) as {
    projectName?: string;
    requirements?: RequirementItem[];
    projectBrief?: ProjectBriefContent;
    deliverables?: DeliverableItem[];
    questions?: QuestionItem[];
  };

  if (projectName !== undefined && (typeof projectName !== 'string' || projectName.trim().length < 2)) {
    res.status(400).json({ error: 'Project name must be at least 2 characters.' });
    return;
  }

  const updated = updateBriefForUser(briefId, req.user!.id, {
    projectName,
    requirements,
    projectBrief,
    deliverables,
    questions,
  });

  if (!updated) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }

  res.json({ brief: updated });
});

router.delete('/:id', (req: AuthenticatedRequest, res) => {
  const briefId = String(req.params.id || '');
  const deleted = deleteBriefForUser(briefId, req.user!.id);
  if (!deleted) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }
  res.json({ deleted: true });
});

export default router;
