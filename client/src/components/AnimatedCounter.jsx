import { useEffect, useRef, useState } from 'react';

export default function AnimatedCounter({ value, duration = 1200, prefix = '', suffix = '' }) {
    const [display, setDisplay] = useState(0);
    const startRef = useRef(null);
    const frameRef = useRef(null);
    const prevValue = useRef(0);

    useEffect(() => {
        if (value === null || value === undefined) return;
        const numValue = parseFloat(String(value).replace('%', ''));
        if (isNaN(numValue)) { setDisplay(value); return; }

        const startVal = prevValue.current;
        prevValue.current = numValue;
        startRef.current = null;

        cancelAnimationFrame(frameRef.current);

        function easeOut(t) {
            return 1 - Math.pow(1 - t, 3);
        }

        function animate(ts) {
            if (!startRef.current) startRef.current = ts;
            const elapsed = ts - startRef.current;
            const progress = Math.min(elapsed / duration, 1);
            const eased = easeOut(progress);
            const current = startVal + (numValue - startVal) * eased;

            setDisplay(Number.isInteger(numValue) ? Math.round(current) : current.toFixed(2));

            if (progress < 1) {
                frameRef.current = requestAnimationFrame(animate);
            }
        }

        frameRef.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(frameRef.current);
    }, [value, duration]);

    if (value === null || value === undefined) return <span>—</span>;
    const numValue = parseFloat(String(value).replace('%', ''));
    if (isNaN(numValue)) return <span>{value}</span>;

    return <span>{prefix}{display}{suffix}</span>;
}
