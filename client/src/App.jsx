import { motion, useReducedMotion } from 'framer-motion';
import { Accessibility } from 'lucide-react';
import MapPreview from './components/MapPreview.jsx';

export default function App() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4 sm:px-10">
          <span className="grid size-10 place-items-center rounded-xl bg-teal-800 text-white">
            <Accessibility aria-hidden="true" className="size-6" />
          </span>
          <span className="text-lg font-bold tracking-tight">AccessAble</span>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-12 sm:px-10 sm:py-20 lg:grid-cols-[1fr_1.45fr]">
        <div>
          <h1 className="max-w-md text-5xl leading-[1.05] font-bold tracking-tight sm:text-6xl">
            Find places that work for you.
          </h1>
          <p className="mt-5 max-w-sm text-lg leading-relaxed text-stone-700">
            AccessAble is a community map for sharing information about
            step-free entrances, accessible restrooms, and other features that
            matter when planning a visit.
          </p>
        </div>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.25 }}
        >
          <MapPreview />
        </motion.div>
      </main>
    </div>
  );
}
