import { ERROR_CODES, EVENTS } from '../../lib/constants.js';
import { config } from '../../server/config.js';
import { guarded } from '../guard.js';
import { sanitizeReport } from '../../utils/validators.js';
import { getSession } from '../../services/sessionManager.js';
import { recordReport } from '../../services/reportService.js';
import { getGroupMessageAuthor, isGroupParticipant } from '../../services/groupChatService.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

/** Report the current stranger, or the one from the last few minutes. No chat content is attached. */
export function registerReportHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.REPORT, bucket: 'report' }, async (session, payload, ack) => {
    const parsed = sanitizeReport(payload);
    if (!parsed.ok) return ack({ ok: false, error: ERROR_CODES.INVALID_REPORT });

    const messageId = payload && typeof payload === 'object'
      ? (payload as { messageId?: unknown }).messageId
      : undefined;
    let targetId = null;
    let targetKeys: string[] | null = null;
    if (messageId !== undefined) {
      if (typeof messageId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(messageId) || !isGroupParticipant(session.id)) {
        return ack({ ok: false, error: ERROR_CODES.INVALID_REPORT });
      }
      const author = getGroupMessageAuthor(messageId);
      if (!author) return ack({ ok: false, error: ERROR_CODES.NOTHING_TO_REPORT });
      targetId = author.senderSocketId;
      targetKeys = author.identityKeys;
      if (targetKeys[0] === session.identityKeys[0]) {
        return ack({ ok: false, error: ERROR_CODES.INVALID_REPORT });
      }
    } else if (session.state === 'chatting' && session.partnerId) {
      const partner = getSession(session.partnerId);
      if (partner) {
        targetId = partner.id;
        targetKeys = partner.identityKeys;
      }
    }
    if (!targetId && session.lastPartner && Date.now() - session.lastPartner.at <= config.abuse.reportableWindowMs) {
      targetId = session.lastPartner.id;
      targetKeys = session.lastPartner.identityKeys;
    }
    if (!targetId || !targetKeys) return ack({ ok: false, error: ERROR_CODES.NOTHING_TO_REPORT });
    if (session.reportedIds.has(targetId)) return ack({ ok: false, error: ERROR_CODES.ALREADY_REPORTED });
    session.reportedIds.add(targetId);

    await recordReport({
      reporterKey: session.identityKeys[0],
      reported: { identityKeys: targetKeys },
      reason: parsed.reason,
      detail: parsed.detail,
    });
    ack({ ok: true });
  });
}
