import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useAppState } from '@/lib/appState';

/** Existing members open the invited band's roster. New members choose their instrument. */
export function JoinInvitePage() {
  const { code = '' } = useParams();
  const { bands, setCurrentBand } = useAppState();
  const invitedBand = bands.find(band => band.inviteCode === code.toUpperCase());
  useEffect(() => {
    if (invitedBand) setCurrentBand(invitedBand.id);
  }, [invitedBand, setCurrentBand]);
  return <Navigate to={invitedBand ? '/bands' : '/bands?new=1&code=' + encodeURIComponent(code)} replace />;
}
