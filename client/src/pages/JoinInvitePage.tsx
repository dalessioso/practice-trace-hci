import { Navigate, useParams } from 'react-router-dom';

/** /join/:code — invite links land here and prefill the join form. */
export function JoinInvitePage() {
  const { code } = useParams();
  return <Navigate to={`/bands?new=1&code=${encodeURIComponent(code ?? '')}`} replace />;
}
