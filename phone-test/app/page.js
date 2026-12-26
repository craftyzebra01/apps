"use client";

import { useState } from "react";

export default function Home() {
  const [taps, setTaps] = useState(0);

  return (
    <main className="page">
      <section className="counter" aria-labelledby="heading">
        <p className="eyebrow">A tiny phone test</p>
        <h1 id="heading">Count your taps</h1>
        <p className="count" aria-live="polite">
          {taps}
        </p>
        <button className="tap-button" onClick={() => setTaps((count) => count + 1)}>
          Tap me
        </button>
      </section>
    </main>
  );
}
