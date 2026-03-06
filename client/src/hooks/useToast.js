import { useState, useCallback } from 'react';

export function useToast() {
    const [toast, setToast] = useState({ visible: false, message: '', isError: false });

    const showToast = useCallback((message, isError = false) => {
        setToast({ visible: true, message, isError });
        setTimeout(() => setToast(t => ({ ...t, visible: false })), 3000);
    }, []);

    return { toast, showToast };
}
