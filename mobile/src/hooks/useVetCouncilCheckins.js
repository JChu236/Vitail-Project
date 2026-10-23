import { useCallback, useEffect } from 'react';
import useCloudLedger from './useCloudLedger';
import { useStableActions } from './useStableValue';
import {
  CHECKIN_TYPES,
  checkinAwardId,
  checkinBlockReason,
  makeCheckinId,
  nextCheckinDate,
  normalizeReference,
  validReference,
} from '../services/vetCouncilCheckins';
import { CODE_TAKEN } from '../services/referenceCodes';

const sortCheckins = (list) => [...list].sort((x, y) => y.submittedAt - x.submittedAt);

// Vet check-ups and council registrations (users/{uid}/checkins), sent for the
// team to review. Part of the walk store (WalkContext), which gives it:
//  ready          whether the points have loaded
//  pointRecords   every award, for the yearly limits
//  commitReward   adds an award (a stable function from WalkContext)
// Once the team approves a check-in its points are added automatically, once.
export default function useVetCouncilCheckins({ storageId, ready, pointRecords, commitReward }) {
  const checkinList = useCloudLedger({ storageId, kind: 'checkins', enabled: true, sort: sortCheckins });
  const checkins = checkinList.items;

  // Once the team approves a check-in, add its points (once; the rules check the
  // check-in really is approved). Yearly limits still apply via awardPoints.
  useEffect(() => {
    if (!ready || !checkinList.ready) return;
    for (const checkin of checkins) {
      if (checkin.status !== 'approved' || !CHECKIN_TYPES[checkin.type]) continue;
      commitReward({
        type: checkin.type,
        id: checkinAwardId(checkin.id),
        checkinId: checkin.id,
        verified: true,
        ...(checkin.type === 'council_registration' ? { cycleId: checkin.reference } : {}),
      });
    }
  }, [ready, checkinList.ready, checkins, commitReward]);

  // Sends a vet check-up or council registration reference number for review.
  async function submitCheckin(type, reference) {
    if (!ready || !checkinList.ready) throw new Error('Still loading. Try again in a moment.');
    const blocked = checkinBlockReason(type, checkins, pointRecords);
    if (blocked) throw new Error(blocked);
    if (!validReference(reference))
      throw new Error('Enter the reference number: 3 to 40 letters, numbers, spaces, / or -.');
    // Each check-in gets its own code (VC… / CR…); if it's somehow taken, make another.
    const used = checkins.map((c) => c.id);
    for (let attempt = 0; ; attempt += 1) {
      const checkin = { id: makeCheckinId(type, used), type, reference: normalizeReference(reference) };
      try {
        await checkinList.submit(checkin);
        return { ...checkin, code: checkin.id };
      } catch (err) {
        if (err?.code !== CODE_TAKEN || attempt >= 4) throw err;
        used.push(checkin.id);
      }
    }
  }

  // Why a new check-in of this type can't be sent yet, and when it can be.
  const blockReasonFor = useCallback(
    (type) => checkinBlockReason(type, checkins, pointRecords),
    [checkins, pointRecords],
  );
  const nextDateFor = useCallback((type) => nextCheckinDate(type, checkins, pointRecords), [checkins, pointRecords]);
  const actions = useStableActions({ submitCheckin });

  return {
    checkins,
    checkinsReady: checkinList.ready,
    checkinsError: checkinList.error,
    submitCheckin: actions.submitCheckin,
    checkinBlockReason: blockReasonFor,
    nextCheckinDate: nextDateFor,
  };
}
