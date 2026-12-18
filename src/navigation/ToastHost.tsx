import { useEffect } from 'react';
import { Toast } from '../components/Toast';
import { useCallStore } from '../store/callStore';
import { TOAST_DURATION_MS } from '../utils/constants';

/** Shows the "Call ended / declined / dropped" message for a few seconds. */
export function ToastHost() {
  const notice = useCallStore(s => s.notice);
  const clearNotice = useCallStore(s => s.clearNotice);

  useEffect(() => {
    if (!notice) return undefined;
    const id = setTimeout(clearNotice, TOAST_DURATION_MS);
    return () => clearTimeout(id);
  }, [notice, clearNotice]);

  return <Toast notice={notice} />;
}
