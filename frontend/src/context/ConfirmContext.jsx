import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';

const ConfirmContext = createContext(null);

/**
 * const confirm = useConfirm();
 * if (await confirm({ title: 'Delete job?', message: '...', danger: true })) { ... }
 * With `input: { label, required }` it resolves to the typed text (or false when cancelled).
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const [text, setText] = useState('');
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setText('');
    setState(opts);
  }), []);

  const close = (result) => {
    resolver.current?.(result);
    setState(null);
  };
  const onConfirm = () => close(state?.input ? text.trim() : true);
  const blocked = state?.input?.required && !text.trim();

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(state)}
        onClose={() => close(false)}
        title={state?.title || 'Are you sure?'}
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
            <Button variant={state?.danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={blocked}>{state?.confirmLabel || 'Confirm'}</Button>
          </>
        )}
      >
        {state?.message && <p className="text-sm text-slate-600">{state.message}</p>}
        {state?.input && (
          <div className="mt-3">
            <label className="label">{state.input.label}</label>
            <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={state.input.placeholder} />
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
