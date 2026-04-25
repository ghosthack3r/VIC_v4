import { useEffect, useState } from 'react';

export function useTacClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return now;
}

export function useTacBins(active: boolean, bins = 48) {
  const [data, setData] = useState(() => new Array<number>(bins).fill(0.08));

  useEffect(() => {
    const id = window.setInterval(() => {
      setData((previous) =>
        previous.map((_, index) => {
          if (!active) {
            return 0.06 + 0.05 * Math.abs(Math.sin(Date.now() / 800 + index / 2.4));
          }

          const base = 0.22 + 0.5 * Math.abs(Math.sin(Date.now() / 180 + index / 3));
          return Math.min(1, base + 0.22 * Math.random());
        }),
      );
    }, 70);

    return () => window.clearInterval(id);
  }, [active, bins]);

  return data;
}

export function useTickingValue(start: number, rate = 0.2, range = 0.06) {
  const [value, setValue] = useState(start);

  useEffect(() => {
    const id = window.setInterval(() => {
      setValue((current) => {
        const delta = (Math.random() - 0.5) * range * rate * 4;
        return Math.max(0, current + delta);
      });
    }, 900);

    return () => window.clearInterval(id);
  }, [rate, range, start]);

  return value;
}
