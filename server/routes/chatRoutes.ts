import { Router } from 'express';
import { AiServiceError, rewordClientQuestion, runAssistantChat } from '../ai.ts';
import { requireAuth, type AuthenticatedRequest } from '../auth.ts';
import {
  addChatMessage,
  clearChatMessages,
  getBriefByIdForUser,
  listChatMessages,
} from '../db.ts';

const router = Router();
router.use(requireAuth);

router.get('/:briefId', (req: AuthenticatedRequest, res) => {
  const briefId = String(req.params.briefId || '');
  const brief = getBriefByIdForUser(briefId, req.user!.id);
  if (!brief) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }
  const messages = listChatMessages(briefId, req.user!.id);
  res.json({ messages });
});

router.post('/', async (req: AuthenticatedRequest, res) => {
  const { briefId, message } = (req.body ?? {}) as {
    briefId?: unknown;
    message?: unknown;
  };

  if (typeof briefId !== 'string' || !briefId.trim()) {
    res.status(400).json({ error: 'Please select a project brief for context.' });
    return;
  }
  if (typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'Please enter a message for BriefReady Assistant.' });
    return;
  }

  const brief = getBriefByIdForUser(briefId, req.user!.id);
  if (!brief) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }

  const history = listChatMessages(brief.id, req.user!.id);
  const userMessageText = message.trim();

  try {
    const reply = await runAssistantChat({
      brief,
      history,
      userMessage: userMessageText,
    });

    const userMsg = addChatMessage({
      briefId: brief.id,
      userId: req.user!.id,
      role: 'user',
      content: userMessageText,
    });

    const assistantMsg = addChatMessage({
      briefId: brief.id,
      userId: req.user!.id,
      role: 'assistant',
      content: reply,
    });

    res.json({ userMessage: userMsg, assistantMessage: assistantMsg });
  } catch (err) {
    const status = err instanceof AiServiceError ? err.statusCode : 500;
    const code = err instanceof AiServiceError ? err.code : 'CHAT_FAILED';
    const errMessage =
      err instanceof Error ? err.message : 'Unable to generate assistant response.';
    res.status(status).json({ error: errMessage, code });
  }
});

router.post('/reword', async (req: AuthenticatedRequest, res) => {
  const { briefId, question, reason } = (req.body ?? {}) as {
    briefId?: unknown;
    question?: unknown;
    reason?: unknown;
  };

  if (typeof briefId !== 'string' || typeof question !== 'string' || !question.trim()) {
    res.status(400).json({ error: 'Brief ID and question text are required.' });
    return;
  }

  const brief = getBriefByIdForUser(briefId, req.user!.id);
  if (!brief) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }

  try {
    const reworded = await rewordClientQuestion({
      question: question.trim(),
      reason: typeof reason === 'string' ? reason : '',
      projectName: brief.projectName,
    });
    res.json({ reworded });
  } catch (err) {
    const status = err instanceof AiServiceError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Could not reword question.';
    res.status(status).json({ error: message });
  }
});

router.delete('/:briefId', (req: AuthenticatedRequest, res) => {
  const briefId = String(req.params.briefId || '');
  const brief = getBriefByIdForUser(briefId, req.user!.id);
  if (!brief) {
    res.status(404).json({ error: 'Project brief not found.' });
    return;
  }
  clearChatMessages(brief.id, req.user!.id);
  res.json({ cleared: true });
});

export default router;
